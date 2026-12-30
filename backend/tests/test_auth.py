def test_health_check(client):
    res = client.get("/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"
    assert data["app"] == "AI-Powered Multi-Branch Pharmacy Management System"


def test_login_success(client):
    res = client.post("/api/v1/auth/login", json={
        "username": "owner",
        "password": "Owner@123"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["username"] == "owner"
    assert data["user"]["role"]["name"] == "owner"


def test_login_invalid_password(client):
    res = client.post("/api/v1/auth/login", json={
        "username": "owner",
        "password": "WrongPassword!99"
    })
    assert res.status_code == 401
    data = res.get_json()
    assert data["error"]["code"] == "UNAUTHORIZED"


def test_current_user_me(client, owner_token):
    res = client.get("/api/v1/auth/me", headers={
        "Authorization": f"Bearer {owner_token}"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert data["user"]["username"] == "owner"
    assert len(data["user"]["permissions"]) > 0


def test_unauthorized_without_token(client):
    res = client.get("/api/v1/auth/me")
    assert res.status_code in [401, 422]

