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

    command.downgrade(alembic_cfg, "base")
    inspector_after = inspect(engine)
    tables_after = set(inspector_after.get_table_names())
    assert "users" not in tables_after
    assert "user_profiles" not in tables_after
    assert "refresh_sessions" not in tables_after
    assert "oauth_states" not in tables_after
    assert "audit_logs" not in tables_after
    engine.dispose()
