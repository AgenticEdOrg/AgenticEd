"""Regression checks for the Studio account deletion migration.

These tests verify the migration contract.
Live PostgreSQL lifecycle verification is performed separately.
"""

import re
from pathlib import Path

import pytest


ROOT = Path(__file__).resolve().parents[4]
MIGRATIONS = ROOT / "supabase" / "migrations"


@pytest.fixture
def migration_sql():
    matches = list(
        MIGRATIONS.glob("*_studio_account_deletion_guard.sql")
    )

    assert len(matches) == 1

    source = matches[0].read_text(encoding="utf-8")

    source = re.sub(r"--[^\n]*", "", source)

    return re.sub(r"\s+", " ", source).strip().lower()


def test_migration_exists(migration_sql):
    assert migration_sql


def test_targets_studio_workspaces(migration_sql):
    assert "alter table studio.workspaces" in migration_sql


def test_replaces_existing_owner_constraint(migration_sql):
    assert (
        "drop constraint workspaces_owner_id_fkey"
        in migration_sql
    )


def test_preserves_owner_foreign_key(migration_sql):
    assert re.search(
        r"add constraint workspaces_owner_id_fkey\s+"
        r"foreign key\s*\(owner_id\)\s+"
        r"references auth\.users\s*\(id\)",
        migration_sql,
    )


def test_account_deletion_is_restricted(migration_sql):
    assert re.search(
        r"references auth\.users\s*\(id\)\s+"
        r"on delete restrict",
        migration_sql,
    )


def test_no_cascade_deletion(migration_sql):
    assert "on delete cascade" not in migration_sql


def test_no_constraint_validation_bypass(migration_sql):
    assert "not valid" not in migration_sql


@pytest.mark.parametrize(
    "pattern",
    [
        r"\bdelete\s+from\b",
        r"\btruncate\b",
        r"\bdrop\s+table\b",
        r"\bdrop\s+schema\b",
        r"\bdisable\s+trigger\b",
        r"\bdisable\s+row\s+level\s+security\b",
        r"\bgrant\b",
    ],
)
def test_no_destructive_or_privilege_changes(
    migration_sql, pattern
):
    assert not re.search(pattern, migration_sql)


def test_documents_deletion_order(migration_sql):
    assert (
        "requires workspace removal before hard auth account deletion"
        in migration_sql
    )
