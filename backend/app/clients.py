import json
from datetime import timedelta

import redis.asyncio as redis
from motor.motor_asyncio import AsyncIOMotorClient

from app.config import settings

_redis: redis.Redis | None = None
_mongo_client: AsyncIOMotorClient | None = None
_mongo_db = None
_redis_connecting = False
_mongo_connecting = False

# ---------------------------------------------------------------------------
# Redis – session & cache helpers
# ---------------------------------------------------------------------------

TOKEN_BLACKLIST_PREFIX = "bl:"   # bl:<token_jti> -> "1" (TTL = token expiry)
SESSION_PREFIX = "sess:"          # sess:<user_id> -> json with session metadata
CACHE_PREFIX = "cache:"           # cache:<key> -> json (generic cache)


async def get_redis() -> redis.Redis | None:
    global _redis, _redis_connecting
    if _redis is not None:
        return _redis
    if not settings.REDIS_HOST or _redis_connecting:
        return None
    _redis_connecting = True
    try:
        client = redis.Redis(
            host=settings.REDIS_HOST,
            port=settings.REDIS_PORT,
            username=settings.REDIS_USER or None,
            password=settings.REDIS_PASSWORD or None,
            ssl=True,
            decode_responses=True,
        )
        await client.ping()
        _redis = client
        print("[redis] Connected (lazy)")
    except Exception as e:
        print(f"[redis] Connection failed: {e}")
    finally:
        _redis_connecting = False
    return _redis


async def blacklist_token(jti: str, ttl_seconds: int) -> None:
    r = await get_redis()
    if r:
        await r.setex(f"{TOKEN_BLACKLIST_PREFIX}{jti}", timedelta(seconds=ttl_seconds), "1")


async def is_token_blacklisted(jti: str) -> bool:
    r = await get_redis()
    if r:
        return bool(await r.exists(f"{TOKEN_BLACKLIST_PREFIX}{jti}"))
    return False


async def set_user_session(user_id: str, data: dict, ttl_seconds: int = 86400) -> None:
    r = await get_redis()
    if r:
        await r.setex(f"{SESSION_PREFIX}{user_id}", timedelta(seconds=ttl_seconds), json.dumps(data))


async def get_user_session(user_id: str) -> dict | None:
    r = await get_redis()
    if r:
        raw = await r.get(f"{SESSION_PREFIX}{user_id}")
        return json.loads(raw) if raw else None
    return None


async def delete_user_session(user_id: str) -> None:
    r = await get_redis()
    if r:
        await r.delete(f"{SESSION_PREFIX}{user_id}")


async def cache_set(key: str, value: dict, ttl_seconds: int = 300) -> None:
    r = await get_redis()
    if r:
        await r.setex(f"{CACHE_PREFIX}{key}", timedelta(seconds=ttl_seconds), json.dumps(value))


async def cache_get(key: str) -> dict | None:
    r = await get_redis()
    if r:
        raw = await r.get(f"{CACHE_PREFIX}{key}")
        return json.loads(raw) if raw else None
    return None


# ---------------------------------------------------------------------------
# MongoDB – document store helpers
# ---------------------------------------------------------------------------

COLLECTION_REMINDER_LOGS = "reminder_logs"
COLLECTION_ANALYTICS = "analytics_snapshots"
COLLECTION_AUDIT_LOG = "audit_log"


async def get_mongo_db():
    global _mongo_client, _mongo_db, _mongo_connecting
    if _mongo_db is not None:
        return _mongo_db
    if not settings.MONGODB_URL or _mongo_connecting:
        return None
    _mongo_connecting = True
    try:
        client = AsyncIOMotorClient(settings.MONGODB_URL)
        await client.admin.command("ping")
        _mongo_client = client
        _mongo_db = client.get_default_database()
        print("[mongo] Connected (lazy)")
    except Exception as e:
        print(f"[mongo] Connection failed: {e}")
    finally:
        _mongo_connecting = False
    return _mongo_db


async def insert_one(collection: str, doc: dict) -> str | None:
    db = await get_mongo_db()
    if db is None:
        return None
    result = await db[collection].insert_one(doc)
    return str(result.inserted_id)


async def find_many(collection: str, filter_query: dict, sort: list | None = None, limit: int = 50) -> list:
    db = await get_mongo_db()
    if db is None:
        return []
    cursor = db[collection].find(filter_query)
    if sort:
        cursor = cursor.sort(sort)
    cursor = cursor.limit(limit)
    return await cursor.to_list(length=limit)


# ---------------------------------------------------------------------------
# Shutdown
# ---------------------------------------------------------------------------

async def close_redis():
    global _redis
    if _redis:
        await _redis.close()
        _redis = None


async def close_mongo():
    global _mongo_client, _mongo_db
    if _mongo_client:
        _mongo_client.close()
        _mongo_client = None
        _mongo_db = None
