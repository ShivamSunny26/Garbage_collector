# Garbage Collection Platform

A full-stack waste management platform for metro cities, connecting citizens, collection staff, and city administrators around pickup scheduling, service requests, subscriptions, and tracking.

## Overview

Three user roles from a single backend:

- **Citizens** — view pickup schedules, receive reminders, request on-demand pickups, manage subscriptions
- **Collectors** — see daily routes/stops, mark pickups complete, accept service requests
- **Admins** — configure zones and schedules, manage users and plans, monitor completion rates

## Tech Stack

- **Backend:** FastAPI (Python)
- **Frontend:** React + Vite
- **Primary DB:** PostgreSQL (SQLAlchemy async + asyncpg)
- **Cache/Session:** Redis (Upstash)
- **Document Store:** MongoDB (Atlas)
- **Auth:** JWT with HTTP-only cookies
- **Background jobs:** APScheduler (log generation, reminder dispatch)
- **Real-time:** WebSockets + Redis

## Core Entities

| Entity | Purpose |
|---|---|
| `User` | Citizen, collector, or admin account with role-based access |
| `Zone` | A city neighborhood/ward that schedules and users are tied to |
| `PickupSchedule` | Recurring rule defining pickup day/time/waste type per zone |
| `PickupLog` | A concrete, dated pickup instance generated from a schedule |
| `Reminder` | A notification tied to a specific pickup log |
| `ServiceRequest` | On-demand pickup request from citizen, fulfilled by collector |
| `SubscriptionPlan` | A paid plan defining service tiers |
| `UserSubscription` | Links a user to an active subscription plan |

## Project Structure

```
backend/
  app/
    auth/           # JWT, password hashing, role guards
    models/         # SQLAlchemy models (User, Zone, Schedule, Log, etc.)
    schemas/        # Pydantic request/response schemas
    routers/        # auth, admin, citizen, collector, service_requests, subscriptions, ws
    services/       # reminder and schedule logic
    jobs/           # APScheduler jobs (log generation, reminders)
    clients.py      # Redis + MongoDB client singletons
    config.py       # Settings from .env
    database.py     # Async engine, session, auto-migration
    main.py         # FastAPI app with lifespan

frontend/
  src/
    api/            # API client layer
    components/     # Layout, Sidebar, ProtectedRoute, LoadingSpinner
    context/        # Auth context
    pages/
      auth/         # Login, Register
      admin/        # Dashboard, Users, Zones, Schedules, Plans, Requests, Analytics
      citizen/      # Dashboard, Request pickup, Subscription
      collector/    # Dashboard, Service Requests
```

## Getting Started

### Backend

```bash
cd backend
python -m venv venv
.\venv\Scripts\activate    # Windows
pip install -r requirements.txt
fastapi dev app/main.py
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Environment

Copy `.env` into `backend/` with:

```
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/db
SECRET_KEY=your-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
MONGODB_URL=mongodb+srv://user:pass@cluster.mongodb.net/db
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password
```

## Status

Active development.
