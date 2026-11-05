def test_list_branches(client, owner_token):
    res = client.get("/api/v1/organization/branches", headers={
        "Authorization": f"Bearer {owner_token}"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["branches"]) >= 3
    codes = [b["code"] for b in data["branches"]]
    assert "MAIN" in codes
    assert "WEST" in codes
    assert "NORTH" in codes


def test_audit_log_records_activity(client, owner_token):
    # Retrieve audit logs
    res = client.get("/api/v1/audit-logs", headers={
        "Authorization": f"Bearer {owner_token}"
    })
    assert res.status_code == 200
    data = res.get_json()
    assert "items" in data
    assert data["total"] > 0
    actions = [log["action"] for log in data["items"]]
    assert any("auth:login" in a for a in actions)

