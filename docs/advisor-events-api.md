# Advisor events API

Advisors open the Events drawer from any Room booking tab. They can start a hall
request from an event or attach an eligible event while submitting a hall request.
Staff approval confirms the booking. Approved requests link to the exact
owner-scoped reservation in My reservations.

Active advisors can create an event with `POST /api/events`, list their events
with `GET /api/events`, and read or edit an owned event with
`GET /api/events/{eventId}` or `PATCH /api/events/{eventId}`. Creation returns
`201`. Reads and edits return `200`. Responses include the event ID, title,
description, owner user ID, creation and update timestamps, and a `booking`
object. The list wraps the same event shape in `{ items: [...] }` and sorts
newest first. Ownership comes from the session. Mutations require a trusted
origin. An unknown or unowned event returns `404`.

Submit a hall request using `POST /api/rooms/hall-requests` with the usual hall
request fields and an optional `eventId`. A new request returns `201`. An
identical retry returns `200` and the existing request. Reusing a request key
with different details or submitting a new key while the event already has an
active request or reservation returns `409`. Staff queue and advisor history
results include `eventId` and the current `eventTitle` for linked requests. The title is
`null` if the event record is missing. Use the existing requests list, decision,
withdrawal and reservation cancellation endpoints for those workflows.

The `booking` object contains `status`, `request`, `reservation`,
`actions`, and `timezone`. The current pending request or confirmed reservation
takes precedence over historical records. Otherwise the newest request by
creation time and ID supplies the summary. `request` uses the existing hall
request shape, including its ID, revision, hall code, booking times and reason.
`reservation` uses the existing reservation shape, including its ID, hall code
and building, booking times and cancellation reason. Each object is nullable.
Timestamps are UTC instants and the timezone is `Africa/Cairo`.

The status is `not-requested`, `pending`, `confirmed`, `rejected`,
`withdrawn`, `cancelled`, `expired`, or `completed`. Pending requests
expire at the requested start time. A confirmed reservation completes at its end
time. Completion describes the reservation, so the event can be used to request
another slot after completion. If an approved request has lost its reservation,
the summary returns `cancelled` with a null reservation and retains the
original reservation reference on the request.

`actions.canRequestHall` is true when the event has no active request or
reservation. Normal hall availability, booking policy and
approval checks still apply. `actions.canWithdrawRequest` is true for a
future pending request. `actions.canCancelReservation` is true for a future
confirmed reservation. An in-progress reservation remains active through its
end time. Use the existing hall request list for request history.
