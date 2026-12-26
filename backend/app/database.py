import json
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

from app.config import settings

engine = create_async_engine(settings.DATABASE_URL, echo=False, pool_size=5, max_overflow=10, pool_pre_ping=True, pool_recycle=300)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


_TYPE_MAP = {
    "INTEGER": "INTEGER",
    "INT": "INTEGER",
    "VARCHAR": "VARCHAR",
    "TEXT": "TEXT",
    "BOOLEAN": "BOOLEAN",
    "DATETIME": "TIMESTAMP",
    "DATE": "DATE",
    "FLOAT": "FLOAT",
    "UUID": "UUID",
    "GEOMETRY": "GEOMETRY",
}


def _col_type(col):
    coltype = col.type
    name = type(coltype).__name__.upper()
    if name == "ENUM":
        return "VARCHAR(50)"
    if name == "UUID":
        return "UUID"
    if name == "STRING":
        return f"VARCHAR({coltype.length or 255})"
    if name == "VARCHAR":
        return f"VARCHAR({coltype.length})" if coltype.length else "VARCHAR(255)"
    if name == "GEOMETRY":
        gt = getattr(coltype, "geometry_type", "GEOMETRY")
        srid = getattr(coltype, "srid", 4326)
        return f"geometry({gt},{srid})"
    sql = _TYPE_MAP.get(name)
    if sql:
        return sql
    if hasattr(coltype, "impl"):
        return _col_type(col.__class__(coltype.impl))
    return "VARCHAR(255)"


def _col_options(col):
    parts = []
    if not col.nullable and col.default is None and not col.primary_key:
        parts.append("NOT NULL")
    if col.default is not None:
        raw = col.default.arg
        if callable(raw):
            parts.append("DEFAULT NULL")
        elif isinstance(raw, bool):
            parts.append(f"DEFAULT {str(raw).upper()}")
        elif isinstance(raw, (int, float)):
            parts.append(f"DEFAULT {raw}")
        else:
            parts.append("DEFAULT NULL")
    elif col.nullable:
        parts.append("DEFAULT NULL")
    return " ".join(parts)


async def init_db():
    async with engine.begin() as conn:
        await conn.execute(sa_text("CREATE EXTENSION IF NOT EXISTS postgis"))

        from app.models.user import User
        from app.models.zone import Zone
        from app.models.pickup_schedule import PickupSchedule
        from app.models.pickup_log import PickupLog
        from app.models.reminder import Reminder
        from app.models.service_request import ServiceRequest
        from app.models.subscription import SubscriptionPlan, UserSubscription
        from app.models.dispatch import PickupBatch, PickupBatchRequest, BatchOffer, RequestStatusHistory
        await conn.run_sync(Base.metadata.create_all)

        existing = {}
        for table_name in Base.metadata.tables:
            rows = (await conn.execute(
                sa_text(
                    f"SELECT column_name, data_type, is_nullable "
                    f"FROM information_schema.columns "
                    f"WHERE table_name = '{table_name}'"
                )
            )).fetchall()
            existing[table_name] = {r[0] for r in rows}

        for table_name, table in Base.metadata.tables.items():
            model_cols = {c.name: c for c in table.columns}
            missing = [c for c in model_cols if c not in existing.get(table_name, set())]
            for col_name in missing:
                col = model_cols[col_name]
                ctype = _col_type(col)
                copts = _col_options(col)
                stmt = f"ALTER TABLE {table_name} ADD COLUMN {col_name} {ctype} {copts}"
                try:
                    await conn.execute(sa_text(stmt))
                except Exception as exc:
                    if "already exists" not in str(exc).lower():
                        raise

        has_old = "latitude" in existing.get("zones", set())
        has_new = "center_lat" in existing.get("zones", set())
        if has_old and not has_new:
            rows = (await conn.execute(
                sa_text("SELECT id, latitude, longitude, radius_km FROM zones WHERE latitude IS NOT NULL AND longitude IS NOT NULL")
            )).fetchall()
            for row in rows:
                zid, lat, lng, rkm = row
                coords = []
                import math
                for i in range(33):
                    angle = 2 * math.pi * i / 32
                    dx = rkm / 111.32 * math.cos(angle)
                    dy = rkm / (111.32 * math.cos(math.radians(lat))) * math.sin(angle)
                    coords.append([lng + dy, lat + dx])
                geojson = json.dumps({"type": "Polygon", "coordinates": [coords]})
                await conn.execute(
                    sa_text(
                        "UPDATE zones SET center_lat = :lat, center_lng = :lng, "
                        "boundary = ST_GeomFromGeoJSON(:geojson) WHERE id = :id"
                    ).bindparams(lat=lat, lng=lng, geojson=geojson, id=zid)
                )
