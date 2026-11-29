from app.models.inventory import Product
from app.models.purchase import Supplier


def test_analytics_requires_auth(client):
    res = client.get("/api/v1/analytics/demand-forecast")
    assert res.status_code == 401


def test_demand_forecast_endpoint(client, owner_token):
    res = client.get(
        "/api/v1/analytics/demand-forecast?runout_days=90",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert "alerts" in data
    assert "count" in data
    assert isinstance(data["alerts"], list)
    assert data["count"] == len(data["alerts"])


def test_expiry_risk_endpoint(client, owner_token):
    res = client.get(
        "/api/v1/analytics/expiry-risk?warning_days=365",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert "risks" in data
    assert "count" in data
    assert isinstance(data["risks"], list)
    assert data["count"] == len(data["risks"])
    if data["risks"]:
        first = data["risks"][0]
        assert "batch_id" in first
        assert "projected_unsold_units" in first
        assert "estimated_loss_amount" in first


def test_auto_generate_po_endpoint(client, owner_token):
    # Validation: missing product_id
    bad_res = client.post(
        "/api/v1/analytics/auto-generate-po",
        json={"qty": 10},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert bad_res.status_code == 400

    # Valid auto-PO creation using seeded product and supplier
    product = Product.query.first()
    supplier = Supplier.query.first()
    assert product is not None
    assert supplier is not None

    res = client.post(
        "/api/v1/analytics/auto-generate-po",
        json={
            "product_id": str(product.id),
            "supplier_id": str(supplier.id),
            "qty": 25,
        },
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res.status_code == 201
    data = res.get_json()
    assert "purchase_order" in data
    po = data["purchase_order"]
    assert po["status"] == "draft"
    assert "AI_GENERATED" in (po.get("notes") or "")
    assert len(po["items"]) == 1
    assert po["items"][0]["quantity_ordered"] == 25


def test_seasonal_surge_endpoint(client, owner_token):
    for season in ("monsoon", "winter"):
        res = client.get(
            f"/api/v1/analytics/seasonal-surge?season={season}&limit=5",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        assert res.status_code == 200
        data = res.get_json()
        assert data["season"] == season
        assert "items" in data
        assert isinstance(data["items"], list)
        assert data["count"] == len(data["items"])
        if data["items"]:
            item = data["items"][0]
            assert "baseline_velocity" in item
            assert "seasonal_velocity" in item
            assert "surge_pct" in item


def test_rebalance_and_auto_transfer_endpoints(client, owner_token):
    res = client.get(
        "/api/v1/analytics/rebalance-recommendations?warning_days=180",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert "recommendations" in data
    assert isinstance(data["recommendations"], list)
    assert data["count"] == len(data["recommendations"])

    # Validation check on auto-transfer
    bad = client.post(
        "/api/v1/analytics/auto-transfer",
        json={"quantity": 0},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert bad.status_code == 400
