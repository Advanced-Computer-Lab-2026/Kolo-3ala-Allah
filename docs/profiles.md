# Profiles (requirement 4)

`GET /api/accounts/profile` returns the active session's own identity and
role-specific student details. It accepts no target user ID and provides no
profile-editing endpoint. `/profile` and the authenticated home page use the same
generated contract. Staff see full name, GUC email and role; both student types
also see their academic fields, assigned Advisor where applicable, and schedule
status.

Better Auth owns `user`, credentials and sessions. `AccountIdentity` is a
read-only Mongoose view of `user`; `StudentProfile` holds academic information
with unique `userId` and `studentId` indexes. Student type comes from the account's
role, and account activity remains separate from enrollment status. Advisor
references use the Better Auth user ID. Future advisor-assignment operations must
preserve their assignment history separately when changing this reference.

`ScheduleWorkflow` stores ordered actions per student and academic term. Profile
status is derived from its last committed action, using the student's
`currentAcademicTermId`, rather than an editable status field. Future scheduling
operations must append these actions in the same transaction as the schedule or
request changes. This model represents workflow history, not timetable slots,
course enrollment, or the full schedule activity audit required later.

Existing accounts without provisioned academic data remain usable: unavailable
fields are returned as null and shown as “Not recorded” or “Not declared.” A
workflow with no actions is “Not Started” for advising students and “Not Assigned”
for normal students. No sample prototype values are inserted into real profiles.

Profile tests cover all five roles, own-account access, inactive sessions,
academic field validation, current-term lookup, and workflow-derived status.

Current timetable assignments now live in `StudentSchedule`, alongside term,
course and offering models. See [weekly schedules](schedules.md) for visibility
rules and demo states. `ScheduleWorkflow` remains the profile-status authority.
