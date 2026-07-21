import asyncio
from app.database import engine, Base


async def drop():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        print("All tables dropped successfully")


asyncio.run(drop())
