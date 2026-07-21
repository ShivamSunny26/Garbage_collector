from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.config import settings
from app.database import init_db
from app.clients import close_redis, close_mongo
from app.routers import auth, admin, citizen, collector, service_requests, subscriptions, ws, location
from app.jobs.log_generator import nightly_job
from app.jobs.reminder_dispatcher import reminder_job

scheduler = AsyncIOScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    scheduler.add_job(nightly_job, "cron", hour=0, minute=5, id="nightly_log_generation")
    scheduler.add_job(reminder_job, "interval", hours=1, id="reminder_dispatch")
    scheduler.start()
    yield
    scheduler.shutdown()
    await close_redis()
    await close_mongo()


app = FastAPI(title="EcoCollect - Garbage Collection Platform", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(citizen.router)
app.include_router(collector.router)
app.include_router(service_requests.router)
app.include_router(subscriptions.router)
app.include_router(ws.router)
app.include_router(location.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
