"""Tests for user health profile CRUD, schema validation, and ownership enforcement."""

from datetime import UTC, datetime
from uuid import uuid4

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_user


def test_get_and_update_profile_success(client: TestClient) -> None:
    tokens = register_user(client, email="prof@example.com")
    headers = auth_headers(tokens["access_token"])

    initial = client.get("/api/v1/profiles/me", headers=headers)
    assert initial.status_code == 200
    body = initial.json()
    assert body["gender"] is None
    assert body["preferred_weight_unit"] == "kg"
    assert body["preferred_hydration_unit"] == "ml"
    assert body["period_tracking_enabled"] is False

    patched = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={
            "display_name": "Alex",
            "birth_year": 1995,
            "gender": "non_binary",
            "height_cm": 170.5,
            "preferred_weight_unit": "lb",
            "preferred_hydration_unit": "oz",
            "activity_level": "moderate",
            "daily_water_goal_ml": 2500,
            "daily_step_goal": 9000,
            "daily_calorie_goal": 2100,
            "period_tracking_enabled": True,
        },
    )
    assert patched.status_code == 200
    updated = patched.json()
    assert updated["display_name"] == "Alex"
    assert updated["gender"] == "non_binary"
    assert updated["preferred_weight_unit"] == "lb"
    assert updated["daily_step_goal"] == 9000
    assert updated["period_tracking_enabled"] is True

    cleared_gender = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"gender": None},
    )
    assert cleared_gender.status_code == 200
    assert cleared_gender.json()["gender"] is None


def test_profile_rejects_client_supplied_user_id_and_invalid_bounds(client: TestClient) -> None:
    tokens = register_user(client, email="prof-val@example.com")
    headers = auth_headers(tokens["access_token"])

    spoofed = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"user_id": str(uuid4()), "display_name": "Hacker"},
    )
    assert spoofed.status_code == 422

    bad_year = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"birth_year": datetime.now(UTC).year + 1},
    )
    assert bad_year.status_code == 422

    bad_height = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"height_cm": -10},
    )
    assert bad_height.status_code == 422

    bad_unit = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"preferred_weight_unit": "stones"},
    )
    assert bad_unit.status_code == 422

    blank_name = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"display_name": "   "},
    )
    assert blank_name.status_code == 422

    bad_gender = client.patch(
        "/api/v1/profiles/me",
        headers=headers,
        json={"gender": "invalid_option"},
    )
    assert bad_gender.status_code == 422
