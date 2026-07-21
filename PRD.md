# Product Requirements Document: Garbage Collection Platform

**Status:** v1

## 1. Overview

A full-stack waste management platform for metro cities that connects three user groups — citizens, collection staff, and city administrators — around a shared system for pickup scheduling, service requests, subscriptions, and reporting.

## 2. Problem Statement

Residents in metro cities often don't know exactly when garbage will be collected in their area, leading to missed pickups, garbage left out too early/late, and repeated complaints to municipal offices. Collection staff lack a digital system for daily routes and service requests, and city administrators have no visibility into which zones are being serviced reliably.

## 3. Goals

- Give citizens a reliable, always-current view of their zone's pickup schedule
- Reduce missed pickups through timely reminders
- Allow citizens to request on-demand pickups
- Give collectors a simple daily checklist tied to their assigned zone
- Give collectors the ability to accept and complete service requests
- Give admins the ability to configure zones/schedules, manage users, and see completion rates
- Provide subscription plans for premium services

### Non-Goals (v1)
- Live GPS tracking of collection vehicles
- Route optimization algorithms
- Payment/billing integration for subscriptions

## 4. User Roles

| Role | Description |
|---|---|
| Citizen | Resident of a zone; views schedules, receives reminders, requests pickups, manages subscription |
| Collector | Municipal staff assigned to a zone; completes pickups and service requests |
| Admin | City-level staff; configures zones, schedules, manages users/plans, monitors performance |

## 5. User Stories

**Citizen**
- As a citizen, I want to see my zone's upcoming pickup days and times, so I can plan when to put out my garbage.
- As a citizen, I want to receive a reminder before pickup time, so I don't miss it.
- As a citizen, I want to know what type of waste (wet/dry/recyclable) is being collected on a given day.
- As a citizen, I want to request an on-demand pickup for bulk or special waste.
- As a citizen, I want to subscribe to a plan for premium pickup services.

**Collector**
- As a collector, I want to see today's assigned pickups in one place, so I know my workload for the day.
- As a collector, I want to mark a pickup as complete, so the system reflects real-time status.
- As a collector, I want to see and accept nearby service requests.

**Admin**
- As an admin, I want to define recurring pickup schedules per zone, so citizens and collectors always have current info.
- As an admin, I want to see completion rates per zone, so I can identify service gaps.
- As an admin, I want to manage users (activate/deactivate, change roles).
- As an admin, I want to manage subscription plans.

## 6. Functional Requirements

### 6.1 Authentication & Roles
- Users register/log in via email + password
- JWT stored in HTTP-only cookies, also returned in response body
- Each user has exactly one role: `citizen`, `collector`, or `admin`
- Route-level access control enforced per role
- Unique constraint on both email and username

### 6.2 Zone & Schedule Management (Admin)
- Admin can create/edit/delete zones (name, city, coordinates, radius)
- Admin can define recurring pickup schedules per zone: day of week, time window, waste type
- Zones have an active/inactive toggle

### 6.3 Pickup Log Generation
- A nightly background job generates concrete `PickupLog` entries for the next day, based on active schedules
- Each log has a status: `scheduled`, `completed`, or `missed`

### 6.4 Citizen Schedule View
- Citizen sees upcoming pickups for their assigned zone (date, time window, waste type)

### 6.5 Reminders
- A background job checks for pickups due within the next 1–2 hours and dispatches reminders
- v1 channel: email
- Reminder status (sent/failed) is logged

### 6.6 Collector Pickup Flow
- Collector sees a list of today's pickups for their assigned zone
- Collector can mark a pickup as `completed`, which timestamps and attributes it to their account
- Pickups not marked complete by end of day are flagged `missed`

### 6.7 Service Requests
- Citizens can request on-demand pickups (waste type, address, coordinates, notes)
- Collectors can browse and accept pending requests in their zone
- Requests go through statuses: pending → accepted → in_progress → completed/cancelled
- SLA tracking (configurable minutes per request)

### 6.8 Subscription Plans
- Admins can create subscription plans (name, price, duration, requests per month)
- Citizens can subscribe to a plan
- Active subscription required for premium features

### 6.9 Admin Dashboard
- Table/summary view of completion rate by zone over a selected date range
- Ability to see which specific pickups were missed
- User management (list, activate/deactivate, change role)
- Subscription plan management

### 6.10 WebSocket
- Real-time notifications for service request updates

## 7. Data Model (Summary)

- **User** — id, username, email, hashed_password, role, phone, zone_id, is_active, latitude, longitude, photo_url, created_at
- **Zone** — id, name, city, is_active, latitude, longitude, radius_km, created_at
- **PickupSchedule** — id, zone_id, waste_type, day_of_week, time_window_start, time_window_end, created_at
- **PickupLog** — id, zone_id, date, waste_type, time_window_start, time_window_end, status, completed_by, completed_at, created_at
- **Reminder** — id, user_id, pickup_log_id, channel, sent_at, status, created_at
- **ServiceRequest** — id, customer_id, accepted_by, zone_id, status, latitude, longitude, address, waste_type, notes, sla_minutes, accepted_at, completed_at, expires_at, created_at
- **SubscriptionPlan** — id, name, description, price, duration_days, requests_per_month, is_active, created_at
- **UserSubscription** — id, user_id, plan_id, start_date, end_date, is_active, created_at

## 8. Technical Approach

- **Backend:** FastAPI (Python), JWT auth with HTTP-only cookies
- **Frontend:** React (Vite), role-gated routes
- **Primary Database:** PostgreSQL (via SQLAlchemy async + asyncpg)
- **Cache/Sessions:** Redis (Upstash)
- **Document Storage:** MongoDB (Atlas) — for future extensibility
- **Background jobs:** APScheduler for nightly log generation and reminder dispatch
- **Real-time:** WebSockets + Redis for live notifications

## 9. Success Metrics

- % of scheduled pickups marked `completed` vs `missed` per zone
- Average time from service request creation to acceptance
- Reminder delivery success rate
- Subscription adoption rate among citizens

## 10. Future Scope (Post-v1)

- Live collector location tracking on a map
- Route optimization for collection vehicles
- Push notifications (mobile) in addition to email
- Multi-city support with city-level admin roles
- Payment/billing integration for subscriptions
