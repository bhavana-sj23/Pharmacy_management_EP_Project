def test_cashier_cannot_access_user_management(client, cashier_token):
    res = client.get("/api/v1/users", headers={
        "Authorization": f"Bearer {cashier_token}"
    })
    assert res.status_code == 403
    data = res.get_json()
    assert data["error"]["code"] == "FORBIDDEN"


def test_owner_can_access_user_management(client, owner_token):
    res = client.get("/api/v1/users", headers={
        "Authorization": f"Bearer {owner_token}"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert "items" in data
    assert data["total"] >= 7


def test_cashier_cannot_update_store_settings(client, cashier_token):
    res = client.post("/api/v1/organization/settings", headers={
        "Authorization": f"Bearer {cashier_token}"
    }, json={"invoice_prefix": "HACKED"})
    assert res.status_code == 403

