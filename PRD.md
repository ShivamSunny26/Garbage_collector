# Product Requirements Document: Garbage Collection Platform

**Status:** Draft — v1 (Pickup Schedule & Reminders module)

## 1. Overview

A full-stack waste management platform for metro cities that connects three user groups — citizens, collection staff, and city administrators — around a shared system for pickup scheduling, tracking, and reporting.

This PRD covers the **v1 scope**: Pickup Schedule & Reminders. Later modules (complaint reporting, live tracking, route optimization) are listed under Future Scope but not specified in detail here.

## 2. Problem Statement

Residents in metro cities often don't know exactly when garbage will be collected in their area, leading to missed pickups, garbage left out too early/late, and repeated complaints to municipal offices. Collection staff lack a digital system for daily routes, and city administrators have no visibility into which zones are being serviced reliably.

## 3. Goals

- Give citizens a reliable, always-current view of their zone's pickup schedule
- Reduce missed pickups through timely reminders
- Give collectors a simple daily checklist tied to their assigned zone
- Give admins the ability to configure zones/schedules and see completion rates

### Non-Goals (v1)
- Live GPS tracking of collection vehicles
- Route optimization algorithms
- Payment/billing for waste services
- Complaint/dispute resolution workflows

## 4. User Roles

| Role | Description |
|---|---|
| Citizen | Resident of a zone; consumes schedule info and reminders |
| Collector | Municipal staff assigned to a zone; completes pickups |
| Admin | City-level staff; configures zones, schedules, and monitors performance |

## 5. User Stories

**Citizen**
- As a citizen, I want to see my zone's upcoming pickup days and times, so I can plan when to put out my garbage.
- As a citizen, I want to receive a reminder before pickup time, so I don't miss it.
- As a citizen, I want to know what type of waste (wet/dry/recyclable) is being collected on a given day.

**Collector**
- As a collector, I want to see today's assigned pickups in one place, so I know my workload for the day.
- As a collector, I want to mark a pickup as complete, so the system reflects real-time status.

**Admin**
- As an admin, I want to define recurring pickup schedules per zone, so citizens and collectors always have current info.
- As an admin, I want to see completion rates per zone, so I can identify service gaps.

## 6. Functional Requirements

### 6.1 Authentication & Roles
- Users register/log in via email + password
- JWT stored in HTTP-only cookies
- Each user has exactly one role: `citizen`, `collector`, or `admin`
- Route-level access control enforced per role

### 6.2 Zone & Schedule Management (Admin)
- Admin can create/edit/delete zones (name, city)
- Admin can define recurring pickup schedules per zone: day of week, time window, waste type
- Admin can assign collectors to a zone

### 6.3 Pickup Log Generation
- A nightly background job generates concrete `PickupLog` entries for the next day, based on active schedules
- Each log has a status: `scheduled`, `completed`, or `missed`

### 6.4 Citizen Schedule View
- Citizen sees upcoming pickups for their assigned zone (date, time window, waste type)
- Citizen can opt in/out of reminders per channel (email at launch)

### 6.5 Reminders
- A background job checks for pickups due within the next 1–2 hours and dispatches reminders
- v1 channel: email
- Reminder status (sent/failed) is logged

### 6.6 Collector Pickup Flow
- Collector sees a list of today's pickups for their assigned zone
- Collector can mark a pickup as `completed`, which timestamps and attributes it to their account
- Pickups not marked complete by end of day are flagged `missed`

### 6.7 Admin Dashboard
- Table/summary view of completion rate by zone over a selected date range
- Ability to see which specific pickups were missed

## 7. Data Model (Summary)

- **User** — id, email, hashed_password, role, phone, zone_id
- **Zone** — id, name, city
- **PickupSchedule** — id, zone_id, waste_type, day_of_week, time_window
- **PickupLog** — id, zone_id, date, waste_type, status, completed_by, completed_at
- **Reminder** — id, user_id, pickup_log_id, channel, sent_at, status

## 8. Technical Approach

- **Backend:** FastAPI, JWT auth with HTTP-only cookies
- **Frontend:** React, role-gated routes
- **Background jobs:** APScheduler for nightly log generation and reminder dispatch
- **Real-time (future):** WebSockets + Redis for live in-app notifications, reusing existing presence patterns from prior projects

## 9. Success Metrics

- % of scheduled pickups marked `completed` vs `missed` per zone
- % of citizens with reminders enabled
- Reminder delivery success rate
- Time-to-configure a new zone's schedule (admin efficiency)

## 10. Future Scope (Post-v1)

- Complaint/missed-pickup reporting with photo + geolocation
- Live collector location tracking on a map
- Route optimization for collection vehicles
- Push notifications (mobile) in addition to email
- Multi-city support with city-level admin roles

## 11. Open Questions

- Database choice: MongoDB vs PostgreSQL — not yet decided
- Should zone assignment for citizens be self-service (enter address/pincode) or admin-assigned at launch?
- SMS as a reminder channel — in scope for v1 or deferred?
