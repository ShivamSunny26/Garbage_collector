# Garbage Collection Platform

A full-stack waste management platform for metro cities, connecting citizens, collection staff, and city administrators around pickup scheduling, tracking, and reporting.

## Overview

This platform serves three user roles from a single backend:

- **Citizens** — view pickup schedules, receive reminders, report missed pickups
- **Collectors** — see daily routes/stops, mark pickups as complete
- **Admins** — configure zones and schedules, monitor completion rates across the city

The initial release focuses on **Pickup Schedule & Reminders**, with route tracking, complaint reporting, and analytics planned as follow-on modules.

## Tech Stack

- **Backend:** FastAPI (Python)
- **Frontend:** React
- **Database:** MongoDB / PostgreSQL (TBD)
- **Auth:** JWT with HTTP-only cookies
- **Background jobs:** APScheduler (log generation, reminder dispatch)
- **Real-time:** WebSockets + Redis (presence, live notifications)

## Core Concepts

| Entity | Purpose |
|---|---|
| `User` | Citizen, collector, or admin account with role-based access |
| `Zone` | A city neighborhood/ward that schedules and users are tied to |
| `PickupSchedule` | Recurring rule defining pickup day/time/waste type per zone |
| `PickupLog` | A concrete, dated pickup instance generated from a schedule |
| `Reminder` | A notification tied to a specific pickup log |

`PickupSchedule` defines the recurring rule; `PickupLog` is the actual dated instance collectors complete and citizens get reminded about — keeping schedule edits separate from pickup history.

## Feature Roadmap

1. Auth + role-based access control
2. Zone & Schedule management (admin)
3. Nightly job to generate upcoming pickup logs
4. Citizen schedule view
5. Reminder dispatch (email first, push later)
6. Collector pickup-completion flow
7. Admin dashboard & analytics
8. Complaint/missed-pickup reporting
9. Live collector tracking & route optimization

## Project Structure

```
backend/
  app/
    models/       # Pydantic + DB models (User, Zone, Schedule, Log, Reminder)
    routers/       # citizen/, collector/, admin/ route groups
    services/      # scheduling logic, notification dispatch
    jobs/          # APScheduler jobs (log generation, reminders)
    auth/          # JWT + cookie handling, role guards
  main.py

frontend/
  src/
    routes/
      citizen/     # schedule view, reminder settings
      collector/   # today's pickups, complete-pickup flow
      admin/        # zone/schedule CRUD, analytics
    context/        # auth context
    api/            # fetch layer

README.md
```

## Getting Started

```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```

## Status

🚧 In active development — starting with the pickup schedule & reminders module.
