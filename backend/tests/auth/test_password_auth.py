"""Tests for email/password registration and login."""

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_user


def test_register_and_login_success(client: TestClient) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "  Alice@Example.com ", "password": "StrongPass123!"},
    )
    assert reg.status_code == 201
    reg_body = reg.json()
    assert reg_body["token_type"] == "bearer"
    assert reg_body["access_token"]
    assert reg_body["refresh_token"]

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass123!"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]


def test_duplicate_email_rejected_409(client: TestClient) -> None:
    register_user(client, email="dup@example.com")
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "DUP@example.com", "password": "AnotherStrongPass123!"},
    )
    assert res.status_code == 409


def test_invalid_credentials_rejected_401(client: TestClient) -> None:
    register_user(client, email="bob@example.com", password="CorrectPassword123!")
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword!"},
    )
    assert bad_pw.status_code == 401

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "unknown@example.com", "password": "SomePassword123!"},
    )
    assert unknown.status_code == 401


def test_soft_deleted_account_cannot_login_403(client: TestClient) -> None:
    tokens = register_user(client, email="del-login@example.com", password="StrongPass123!")
    assert client.delete("/api/v1/users/me", headers=auth_headers(tokens["access_token"])).status_code == 200

    res = client.post(
        "/api/v1/auth/login",
        json={"email": "del-login@example.com", "password": "StrongPass123!"},
    )
    assert res.status_code == 403
