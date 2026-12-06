"""Tests verifying Alembic initial migration upgrade and downgrade."""

from pathlib import Path

from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command


def test_alembic_upgrade_and_downgrade(tmp_path: Path) -> None:
    db_path = tmp_path / "migrations_test.db"
    alembic_cfg = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    alembic_cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_path}")

    command.upgrade(alembic_cfg, "head")

    engine = create_engine(f"sqlite:///{db_path}")
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    assert {
        "users",
        "user_identities",
        "refresh_sessions",
        "oauth_states",
        "audit_logs",
        "user_profiles",
        "alembic_version",
    }.issubset(tables)

    user_cols = {c["name"] for c in inspector.get_columns("users")}
    profile_cols = {c["name"] for c in inspector.get_columns("user_profiles")}
    assert {"created_at", "updated_at", "deleted_at", "is_deleted"}.issubset(user_cols)
    assert {"created_at", "updated_at", "deleted_at", "is_deleted", "gender"}.issubset(
        profile_cols
    )
    profile_checks = {c["name"] for c in inspector.get_check_constraints("user_profiles")}
    assert "ck_profile_gender" in profile_checks

    command.downgrade(alembic_cfg, "-1")
    inspector_rolled_back = inspect(engine)
    assert "user_profiles" in inspector_rolled_back.get_table_names()
    cols_after_step_down = {c["name"] for c in inspector_rolled_back.get_columns("user_profiles")}
    checks_after_step_down = {
        c["name"] for c in inspector_rolled_back.get_check_constraints("user_profiles")
    }
    assert "gender" not in cols_after_step_down
    assert "ck_profile_gender" not in checks_after_step_down

    command.upgrade(alembic_cfg, "head")
    inspector_reupgraded = inspect(engine)
    assert "gender" in {c["name"] for c in inspector_reupgraded.get_columns("user_profiles")}

    command.downgrade(alembic_cfg, "base")
    inspector_after = inspect(engine)
    tables_after = set(inspector_after.get_table_names())
    assert "users" not in tables_after
    assert "user_profiles" not in tables_after
    assert "refresh_sessions" not in tables_after
    assert "oauth_states" not in tables_after
    assert "audit_logs" not in tables_after
    engine.dispose()
