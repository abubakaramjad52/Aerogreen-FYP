"""App-level checks with dependencies overridden. No accounts or database writes."""
from types import SimpleNamespace as Obj
from fastapi.testclient import TestClient
import pytest
from pydantic import ValidationError
from app.main import app
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.schemas.auth import RegisterRequest

def test_signup_contract():
    payload = dict(full_name="Demo Account",password="ExampleTest123",confirm_password="ExampleTest123",
                   email="test@example.com",phone="+923001234567", province="Punjab",district="Rawalpindi",
                   accept_terms=True,accept_privacy=True,accept_account_processing=True)
    assert RegisterRequest(**payload).account_type == 'farmer'
    for name in ('home_gardener','agri_buyer'):
        assert RegisterRequest(**payload,account_type=name).account_type == name
    for extra in (dict(account_type='admin'), dict(roles=['admin']),dict(role='admin')):
        with pytest.raises(ValidationError):
            RegisterRequest(**payload,**extra)

def test_restricted_endpoints():
    saved = app.dependency_overrides.copy()
    try:
        app.dependency_overrides[get_db] = lambda: None
        client = TestClient(app)
        for name, path in [('agri_buyer','fields'),('agri_buyer','crop-seasons'),
                           ('home_gardener','scenarios'),('farmer','admin/summary')]:
            user=Obj(user_roles=[Obj(role=Obj(name=name))])
            app.dependency_overrides[get_current_user] = lambda: user
            assert client.get('/api/v1/'+path).status_code==403
        client.close()
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(saved)
