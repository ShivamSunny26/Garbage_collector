# Batch dispatch data model

The batch schema is an additive layer over the existing `service_requests` table.

## Dispatch invariants

- A generated batch contains at most 5 requests.
- Every request in a batch must be within 2 km of every other request (maximum pairwise straight-line distance, not centroid distance).
- The batch has one shared `pickup_at`; the dispatch service must set it no later than 30 minutes after batch creation.
- A collector must explicitly accept an offer before becoming the batch owner.
- Only one pending offer per batch is permitted by a partial unique database index.
- A request may belong to only one active batch; removing a membership sets `removed_at`, allowing later re-batching.
- Request membership has its own status so requests in the same batch can complete independently.
- Rejected and expired offers remain in `batch_offers` as history. The dispatcher can create a new offer for another eligible collector.
- Collector-to-zone assignments are many-to-many. The legacy `users.zone_id` field remains for compatibility during migration.

## Tables

| Table | Purpose |
|---|---|
| `collector_zone_assignments` | Multiple collectors assigned to each zone. |
| `pickup_batches` | Shared pickup time, zone, dispatch status, and batch limits. |
| `pickup_batch_requests` | Membership and independent completion state for each request. |
| `batch_offers` | Collector offer/accept/reject/expiry history. |
| `request_status_history` | Append-only status transition history for citizen tracking and audits. |

The schema defines persistence and key uniqueness/limit constraints. The automatic grouping algorithm, collector ranking, offer expiry/reassignment worker, and atomic batch acceptance endpoints are subsequent implementation work; these models do not claim those workflows are live yet.
