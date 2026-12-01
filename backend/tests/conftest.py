import sys
from pathlib import Path
import pytest

# Ensure backend root is in sys.path
backend_path = Path(__file__).resolve().parent.parent
if str(backend_path) not in sys.path:
    sys.path.insert(0, str(backend_path))

from app import create_app
from app.models.base import db
from seeds.seed_data import seed_database
from seeds.seed_inventory import seed_inventory_data
from seeds.seed_unseen_data import seed_unseen_data

@pytest.fixture(scope="session")
def app():
    test_app = create_app("testing")
    with test_app.app_context():
        db.create_all()
        seed_database(test_app)
        seed_inventory_data(test_app)
        seed_unseen_data(test_app)   # NEW: unseen products to verify model generalisation
        yield test_app
        db.drop_all()

@pytest.fixture(scope="function")
def client(app):
    return app.test_client()

@pytest.fixture(scope="function")
def owner_token(client):
    res = client.post("/api/v1/auth/login", json={
        "username": "owner",
        "password": "Owner@123"
    })
    return res.get_json()["access_token"]

@pytest.fixture(scope="function")
def cashier_token(client):
    res = client.post("/api/v1/auth/login", json={
        "username": "cashier",
        "password": "Cashier@123"
    })
    return res.get_json()["access_token"]
