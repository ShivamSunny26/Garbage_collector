# Local PostgreSQL test database (no Docker)

This setup uses the PostgreSQL server already installed on your Windows machine. It creates a separate database named `ecocollect_test`; it does not use or modify your development/production database.

## 1. Confirm PostgreSQL is running

Open pgAdmin and connect to your local PostgreSQL server. You can also check the Windows Services application for a service such as `postgresql-x64-16` (the version number may differ).

Use the PostgreSQL server's existing port (normally `5432`).

## 2. Create a dedicated test database

In pgAdmin:

1. Expand **Servers → your local server → Databases**.
2. Right-click **Databases → Create → Database**.
3. Set the database name to `ecocollect_test`.
4. Set the owner to your local PostgreSQL superuser (commonly `postgres`).
5. Save.

Do not point the test configuration at your existing development database.

## 3. Enable PostGIS in the test database

Select `ecocollect_test` in pgAdmin, open **Tools → Query Tool**, and run:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Full_Version();
```

The second statement should return the installed PostGIS version.

If PostgreSQL reports that the `postgis` extension is not available, install the PostGIS package matching your installed PostgreSQL major version (for Windows, use Stack Builder if it is available from your PostgreSQL installation), restart/reconnect to PostgreSQL, and run the SQL again. PostGIS must be installed on the PostgreSQL server; installing a Python package is not sufficient.

## 4. Configure the backend in PowerShell

Open PowerShell in the `backend` directory and activate your project's virtual environment. Set the connection string for this terminal session:

```powershell
$env:DATABASE_URL = "postgresql+asyncpg://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/ecocollect_test"
$env:SECRET_KEY = "local-test-secret-key-change-this-before-any-shared-use"
```

Replace `YOUR_POSTGRES_PASSWORD` with the password for the PostgreSQL role you selected. If you use a different role, replace `postgres` too.

Keep these variables set in the same PowerShell window while running migrations, seeding, and tests. They override the values in `backend/.env` for this terminal session. Never commit your real database password or production secret.

## 5. Create the schema

From the `backend` directory:

```powershell
alembic upgrade head
```

The current adoption migration creates missing model tables but intentionally does not alter existing legacy tables. Run it only with the test database URL configured above.

## 6. Insert synthetic test data

```powershell
python scripts/seed_test_data.py
```

The seed script verifies that the connected database is exactly `ecocollect_test` before inserting anything. It creates:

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

## 7. Run the current unit tests

```powershell
python -m unittest discover -s tests -v
```

The dispatch unit tests cover the pure grouping rules. The seed script exercises batch generation against your local PostgreSQL/PostGIS server.

## 8. Reset the fake database

If you need a clean seed, close any app sessions connected to `ecocollect_test`, then in pgAdmin right-click that database and choose **Delete/Drop**. Recreate it using Step 2, enable PostGIS using Step 3, then repeat Steps 4–6.

**Warning:** Drop only the database named `ecocollect_test`. Never drop your normal development or production database.

## Notes

- No Docker or Docker Compose is required.
- PostgreSQL and PostGIS run on your own machine; the test database is isolated by using its own database name.
- The application loads `backend/.env`; PowerShell environment variables override it for the current terminal.
- The seed script refuses to duplicate its sample users. Reset the test database before reseeding.
