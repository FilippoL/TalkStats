from datetime import datetime

import pytest

from app.models.message import Message
from app.parsers.whatsapp import WhatsAppParser
from app.services.firestore_client import firestore_client
from app.services.insights import InsightsGenerator


def parse(text):
    return WhatsAppParser().parse(text)


@pytest.mark.parametrize("path", ["/etc/passwd", "../secret.txt", "a/../../secret.txt", "link"])
def test_static_files_outside_the_site_are_refused(tmp_path, path):
    from app.main import safe_static_file
    site = tmp_path / "dist"
    site.mkdir()
    (tmp_path / "secret.txt").write_text("x")
    (site / "link").symlink_to(tmp_path / "secret.txt")
    assert safe_static_file(str(site), path) is None


def test_static_file_inside_the_site_is_served(tmp_path):
    from app.main import safe_static_file
    (tmp_path / "logo.png").write_text("x")
    assert safe_static_file(str(tmp_path), "logo.png") == str((tmp_path / "logo.png").resolve())


class FakeCollection:
    def __init__(self):
        self.docs = {}

    def document(self, doc_id):
        return self.docs.setdefault(doc_id, FakeDoc(doc_id))

    def stream(self):
        return list(self.docs.values())

    def order_by(self, _):
        self.docs = dict(sorted(self.docs.items()))
        return self


class FakeDoc:
    def __init__(self, doc_id):
        self.id, self.data, self.subs = doc_id, None, {}
        self.reference = self

    def collection(self, name):
        return self.subs.setdefault(name, FakeCollection())

    def set(self, data):
        self.data = dict(data)

    def get(self):
        return self

    @property
    def exists(self):
        return self.data is not None

    def to_dict(self):
        return dict(self.data)


class FakeBatch:
    def set(self, ref, data):
        ref.set(data)

    def delete(self, ref):
        ref.data = None

    def commit(self):
        pass


@pytest.fixture
def store(monkeypatch):
    sessions = FakeCollection()
    monkeypatch.setattr(firestore_client, "sessions_collection", sessions)
    monkeypatch.setattr(firestore_client.db, "batch", FakeBatch)
    return sessions


def test_messages_keep_their_order_past_ten_chunks(store):
    assert firestore_client.set("session:a", {"messages": list(range(1250))}, 60)
    assert firestore_client.get("session:a")["messages"] == list(range(1250))


def test_every_document_carries_a_timestamp_for_the_ttl_rule(store):
    firestore_client.set("session:a", {"messages": [1]}, 60)
    doc = store.document("a")
    for data in [doc.data] + [c.data for c in doc.collection("messages").stream()]:
        assert isinstance(data["expires_at"], datetime) and data["expires_at"].tzinfo


def test_expired_session_is_not_returned(store):
    firestore_client.set("session:a", {"messages": [1]}, -60)
    assert firestore_client.get("session:a") is None


def trend(timestamps):
    messages = [Message(timestamp=t, author="Ann", content="x") for t in timestamps]
    return next(i.value for i in InsightsGenerator(messages).generate_insights().insights
                if i.title == "Activity Trend")


def test_trend_compares_time_halves_not_message_halves():
    busy_start = [datetime(2024, 1, d) for d in range(1, 10)] + [datetime(2024, 6, 20)]
    busy_end = [datetime(2024, 1, 1)] + [datetime(2024, 6, d) for d in range(1, 10)]
    assert trend(busy_start) == "decreasing"
    assert trend(busy_end) == "increasing"
    assert trend([datetime(2024, 1, 1)] * 3) == "stable"


@pytest.mark.parametrize("line", [
    "3/25/24, 9:15 PM - Ann: hello",
    "[25/03/24, 9:15:02\u202fPM] Ann: hello",
    "25/03/24, 21:15 - Ann: hello",
])
def test_reads_12_and_24_hour_clocks_from_the_first_line(line):
    [message] = parse(line)
    assert (message.timestamp.hour, message.content) == (21, "hello")


def test_midnight_and_noon_in_12_hour_clock():
    hours = [m.timestamp.hour for m in parse("3/25/24, 12:00 AM - A: x\n3/25/24, 12:00 PM - A: y")]
    assert hours == [0, 12]


def test_one_date_order_for_the_whole_file():
    us = parse("3/4/24, 10:00 - Ann: a\n3/25/24, 10:00 - Ann: b")
    assert [m.timestamp.month for m in us] == [3, 3]
    assert parse("3/4/24, 10:00 - Ann: a")[0].timestamp.month == 4


def test_impossible_date_is_text_not_a_message_dated_today():
    [message] = parse("25/03/24, 10:00 - Ann: a\n99/99/24, 10:00 - Ann: b")
    assert message.content == "a\n99/99/24, 10:00 - Ann: b"


@pytest.mark.parametrize("text,media", [
    ("\u200eimage omitted", True),
    ("<Media omitted>", True),
    ("<Media omessi>", True),
    ("immagine omessa", True),
    ("report.pdf \u2022 2 pages \u200edocument omitted", True),
    ("we lost the social media omitted stuff", False),
])
def test_media_marker(text, media):
    assert parse(f"[25/03/24, 10:00:00] Ann: {text}")[0].is_media is media


def test_encryption_notice_does_not_make_the_group_an_author():
    messages = parse("[25/03/24, 10:00:00] My Group: \u200eMessages and calls are end-to-end encrypted.")
    assert [(m.author, m.is_system) for m in messages] == [("System", True)]
