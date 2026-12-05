from app import create_app
from app.models.base import db


def test_login_rate_limit_enforced_when_enabled():
    """Verify Flask-Limiter returns structured 429 JSON after 10 login attempts/min."""
    app = create_app("testing")
    app.config["RATELIMIT_ENABLED"] = True

    with app.app_context():
        db.create_all()

    client = app.test_client()
    statuses = []
    for _ in range(11):
        resp = client.post(
            "/api/v1/auth/login",
            json={"username": "nonexistent", "password": "wrong"},
        )
        statuses.append(resp.status_code)

    assert 429 in statuses
    last_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "nonexistent", "password": "wrong"},
    )
    assert last_resp.status_code == 429
    body = last_resp.get_json()
    assert body["error"]["code"] == "RATE_LIMIT_EXCEEDED"
