# Local fake test database

This setup creates an isolated PostgreSQL 16 + PostGIS database for EcoCollect development and integration testing. It does not connect to or modify the development or production database.

## 1. Start the test database

Run from the `backend` directory:

```powershell
docker compose -f docker-compose.test.yml up -d
docker compose -f docker-compose.test.yml ps
```

The test database listens on `localhost:5433`, deliberately avoiding the usual local PostgreSQL port `5432`.

## 2. Point the backend at the test database

In the same PowerShell terminal, from `backend`:

```powershell
$env:DATABASE_URL = "postgresql+asyncpg://ecocollect_test:test_only_password@localhost:5433/ecocollect_test"
$env:SECRET_KEY = "local-test-secret-key-change-this-before-any-shared-use"
```

Environment variables override values in `.env`. Keep this terminal open while running migrations, seeding and tests. Do not put production credentials in this test setup.

## 3. Create the schema

```powershell
alembic upgrade head
```

The migration uses the project's current initial/adoption migration. Run this only against the test database URL above.

## 4. Insert synthetic test data

```powershell
python scripts/seed_test_data.py
```

The seed script creates:
- One synthetic service zone with a PostGIS polygon.
- Two collectors assigned to the same zone.
- Seven citizen accounts.
- Seven nearby pending pickup requests.
- Automatically generated batches (expected: one batch of five and one batch of two).

All seeded accounts use the password `TestPass123!`. Example emails:
- `collector01@ecocollect.test`
- `collector02@ecocollect.test`
- `citizen01@ecocollect.test` through `citizen07@ecocollect.test`

These are fake accounts and must never be used in production.

## 5. Run the current unit tests

```powershell
python -m unittest discover -s tests -v
```

The current dispatch tests cover the pure grouping rules. The seed script separately exercises batch generation against PostgreSQL/PostGIS.

## 6. Reset only the fake database

To stop the test database but preserve its data:

```powershell
docker compose -f docker-compose.test.yml down
```

To permanently delete the test database data and start fresh:

```powershell
docker compose -f docker-compose.test.yml down -v
docker compose -f docker-compose.test.yml up -d
```

Then repeat the schema and seed steps. The `-v` command deletes the named **test-only** volume. Do not use it with any other Compose project or production database.

## Notes

- This setup uses PostgreSQL/PostGIS, not SQLite, so it can exercise PostGIS and PostgreSQL-specific batch locking/index behavior.
- The application currently loads `backend/.env`; setting `$env:DATABASE_URL` in PowerShell overrides that value for the current terminal session.
- The seed script refuses to duplicate its sample users. Reset the test database volume before reseeding.
