from datetime import datetime

import pytest

from app.services.firestore_client import firestore_client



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
