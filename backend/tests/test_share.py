import pytest
from fastapi.testclient import TestClient

from app.api import routes
from app.main import app

client = TestClient(app)
SNAPSHOT = {'stats': {'grouped_data': {'heatmap': [[1, 2], [3, 4]]}}, 'language': 'it'}


@pytest.fixture
def store(monkeypatch):
    saved = {}
    monkeypatch.setattr(routes.firestore_client, 'set', lambda k, v, ttl: saved.__setitem__(k, v) or True)
    monkeypatch.setattr(routes.firestore_client, 'get', saved.get)
    return saved


def test_share_round_trip(store):
    share_id = client.post('/api/share', json=SNAPSHOT).json()['share_id']
    assert client.get(f'/api/share/{share_id}').json() == SNAPSHOT
    # Firestore rejects nested arrays, so the snapshot is stored as text.
    assert isinstance(store[f'share:{share_id}']['json'], str)


@pytest.mark.parametrize('body', [b'not json', b'[1]', b'{"language": "it"}'])
def test_share_rejects_what_is_not_a_report(store, body):
    assert client.post('/api/share', content=body).status_code == 400
    assert not store


def test_share_rejects_oversized_reports(store):
    big = {'stats': {'blob': 'x' * routes.MAX_SHARE_BYTES}}
    assert client.post('/api/share', json=big).status_code == 413


def test_chats_can_no_longer_be_uploaded():
    assert client.post('/api/upload', files={'file': ('a.txt', b'x')}).status_code in (404, 405)


def test_unknown_share(store):
    assert client.get('/api/share/nope').status_code == 404
