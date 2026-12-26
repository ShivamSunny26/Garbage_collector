# Backend database migrations

Alembic is the migration entry point for new schema changes. Run commands from the `backend` directory with the same environment variables used by the FastAPI application.

```bash
pip install -r requirements.txt
alembic upgrade head
```

## Initial adoption revision

Revision `0001_batch_dispatch` is an adoption revision for this existing prototype, not a destructive rewrite of its legacy schema. It creates missing tables from the registered SQLAlchemy metadata and leaves tables that already exist untouched. This adds the batch-dispatch tables while retaining the current request, user, and zone records.

The current application still contains its legacy startup schema bootstrap for backwards compatibility with existing installations. Do not remove that bootstrap until each deployed database has been checked against the legacy model schema and the migration process has been verified in that environment.

## Future changes

For every subsequent model/schema change, create a new revision and review its generated operations before applying it:

```bash
alembic revision --autogenerate -m "describe schema change"
alembic upgrade head
```

Do not edit an already-applied migration. Do not use `alembic stamp head` as a substitute for running the migration.
