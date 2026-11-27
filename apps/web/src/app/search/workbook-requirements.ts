// Generated from .agent/requirements/requirements.md (the course workbook).
// Every functional requirement, so search can find any number even when the
// signed-in role cannot open it. Regenerate if the workbook changes.
export type WorkbookRequirement = { id: number; who: string; action: string };

export const workbookRequirements: readonly WorkbookRequirement[] = [
  {
    id: 1,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action: "Log in using my GUC email and password",
  },
  {
    id: 2,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action: "Reset my password using a one-time password sent to my GUC email",
  },
  {
    id: 3,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action: "Log out from the system",
  },
  {
    id: 4,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action: "View my profile information applicable to my role",
  },
  {
    id: 5,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action: "View my in-app notifications and mark them as read",
  },
  {
    id: 6,
    who: "Coordinator / Administrator",
    action: "View a list of all GUC students and their current scheduling workflow status",
  },
  {
    id: 7,
    who: "Coordinator / Administrator",
    action: "Search for a GUC student using the student ID, full name or GUC email",
  },
  {
    id: 8,
    who: "Coordinator / Administrator",
    action:
      "Filter GUC students by student type, assigned Advisor, major, current semester, academic standing, workflow status, blocking step and account status",
  },
  {
    id: 9,
    who: "Coordinator / Administrator",
    action:
      "View and select a GUC student from the displayed search or filter results to open the student's details",
  },
  { id: 10, who: "Administrator", action: "Activate or deactivate a user account" },
  { id: 11, who: "Coordinator", action: "Add an advisor using the advisor's GUC email" },
  {
    id: 12,
    who: "Coordinator",
    action: "Remove an advisor from the advising system using the advisor's GUC email",
  },
  {
    id: 13,
    who: "Advisor",
    action: "Receive an email when I am added to or removed from the advising system",
  },
  { id: 14, who: "Coordinator", action: "Assign or reassign an advisor to an advising student" },
  { id: 15, who: "Advising Student", action: "View the name and GUC email of my assigned advisor" },
  {
    id: 16,
    who: "Administrator",
    action: "Create an academic term and define its registration and advising-season dates",
  },
  {
    id: 17,
    who: "Administrator",
    action: "Update an academic term and its registration and advising-season dates",
  },
  { id: 18, who: "Administrator", action: "Create a course in the course catalogue" },
  {
    id: 19,
    who: "Administrator",
    action: "View the course catalogue and the details of each course",
  },
  { id: 20, who: "Administrator", action: "Update a course in the course catalogue" },
  { id: 21, who: "Administrator", action: "Delete a course from the course catalogue" },
  {
    id: 22,
    who: "Administrator",
    action: "Create a course offering and its lecture, tutorial and lab slots",
  },
  {
    id: 23,
    who: "Administrator",
    action:
      "View course offerings for an academic term and select an offering to view all of its details and slots",
  },
  {
    id: 24,
    who: "Administrator",
    action:
      "Duplicate course offerings from a selected previous Winter, Spring or Summer term into a target academic term",
  },
  {
    id: 25,
    who: "Administrator",
    action: "Update a course offering or one of its lecture, tutorial or lab slots",
  },
  {
    id: 26,
    who: "Administrator",
    action: "Delete a course offering or one of its lecture, tutorial or lab slots",
  },
  { id: 27, who: "Administrator", action: "Publish or unpublish course offerings for a term" },
  {
    id: 28,
    who: "Coordinator",
    action:
      "Create a standard schedule template for normal students by major, semester and study group",
  },
  {
    id: 29,
    who: "Coordinator",
    action:
      "Update a standard schedule template for normal students by major, semester and study group",
  },
  {
    id: 30,
    who: "Coordinator",
    action: "Assign or reassign normal students to a standard schedule group",
  },
  {
    id: 31,
    who: "Normal Student / Advising Student / Advisor / Coordinator / Administrator",
    action:
      "View a student's current weekly schedule including course code, course name, lecture, tutorial and lab times and locations",
  },
  {
    id: 32,
    who: "Normal Student / Advising Student",
    action:
      "View my registered courses, the credit hours of each course and my total registered credit hours",
  },
  {
    id: 33,
    who: "Normal Student / Advising Student",
    action: "Select a registered course and view its assigned lecture, tutorial and lab details",
  },
  {
    id: 34,
    who: "Normal Student",
    action:
      "View eligible destination group numbers and their complete weekly schedules for a whole-schedule swap",
  },
  {
    id: 35,
    who: "Normal Student",
    action:
      "Submit a whole-schedule swap request by selecting one or more desired group numbers before the deadline",
  },
  {
    id: 36,
    who: "Normal Student",
    action: "View open whole-schedule swap requests that I am eligible to complete",
  },
  {
    id: 37,
    who: "Normal Student",
    action:
      "Complete an eligible open whole-schedule swap request and move into the requester's current group",
  },
  {
    id: 38,
    who: "Normal Student",
    action:
      "View my submitted or completed whole-schedule swap requests, their group details and statuses",
  },
  { id: 39, who: "Normal Student", action: "Withdraw my own open whole-schedule swap request" },
  {
    id: 40,
    who: "Advising Student",
    action:
      "Request a change to one assigned lecture, tutorial or lab slot in my completed schedule before it is processed and include an optional preference note",
  },
  {
    id: 41,
    who: "Advising Student",
    action: "View my slot-change requests, their statuses and the Advisor or Coordinator response",
  },
  { id: 42, who: "Advising Student", action: "Withdraw my pending slot-change request" },
  {
    id: 43,
    who: "Advisor / Coordinator",
    action: "View a list of advising-student slot-change requests",
  },
  {
    id: 44,
    who: "Advisor / Coordinator",
    action:
      "Search advising-student slot-change requests using a student ID, student name or course code",
  },
  {
    id: 45,
    who: "Advisor / Coordinator",
    action:
      "Filter advising-student slot-change requests by request status, Advisor, course and submission date",
  },
  {
    id: 46,
    who: "Advisor / Coordinator",
    action:
      "View and select an advising-student slot-change request from the displayed search or filter results to open its details",
  },
  {
    id: 47,
    who: "Advisor / Coordinator",
    action:
      "Compare the student's current slot with available alternatives, remaining seats and timetable clashes",
  },
  {
    id: 48,
    who: "Advisor / Coordinator",
    action:
      "Approve or reject an advising-student slot-change request and provide an optional response note",
  },
  {
    id: 49,
    who: "Normal Student / Advising Student",
    action: "Download or print my processed schedule",
  },
  { id: 50, who: "Advisor", action: "View a list of advising students" },
  {
    id: 51,
    who: "Advisor",
    action: "Search for an advising student using the student ID, full name or GUC email",
  },
  {
    id: 52,
    who: "Advisor",
    action:
      "Filter advising students by Advisor, major, advising reason, schedule status and pending-request type",
  },
  {
    id: 53,
    who: "Advisor",
    action:
      "View and select an advising student from the displayed search or filter results to open the student's advising details",
  },
  {
    id: 54,
    who: "Advising Student / Advisor / Coordinator",
    action:
      "View a student's academic history organized into completed courses with grades, current courses and remaining courses",
  },
  {
    id: 55,
    who: "Advising Student / Advisor / Coordinator",
    action: "Select an attended academic year and view the corresponding transcript",
  },
  {
    id: 56,
    who: "Advising Student / Advisor / Coordinator",
    action: "Download the displayed transcript as a PDF",
  },
  {
    id: 57,
    who: "Advising Student",
    action: "Submit or update my scheduling preferences before the advising deadline",
  },
  {
    id: 58,
    who: "Advisor / Coordinator",
    action:
      "View an advising student's submitted scheduling preferences while creating or updating the draft schedule",
  },
  {
    id: 59,
    who: "Advisor / Coordinator / Administrator",
    action:
      "View an advising student's advising reason, system-calculated credit-hour allowance, schedule status and bachelor-project eligibility",
  },
  {
    id: 60,
    who: "Advisor / Coordinator",
    action:
      "Add the bachelor project to an eligible student's schedule and select whether it will be taken in Winter or Spring",
  },
  {
    id: 61,
    who: "Advisor / Coordinator",
    action:
      "View an advising student's failed and unattended courses as mandatory-course candidates",
  },
  {
    id: 62,
    who: "Advisor / Coordinator",
    action: "Create an open draft schedule for an advising student",
  },
  {
    id: 63,
    who: "Advisor / Coordinator",
    action: "Select the mandatory courses to include in an advising student's schedule",
  },
  {
    id: 64,
    who: "Advisor",
    action: "Request the removal of a mandatory course and provide the reason",
  },
  { id: 65, who: "Coordinator", action: "View a list of mandatory-course removal requests" },
  {
    id: 66,
    who: "Coordinator",
    action:
      "Search mandatory-course removal requests using a student ID, course code or Advisor's name or GUC email",
  },
  {
    id: 67,
    who: "Coordinator",
    action:
      "Filter mandatory-course removal requests by Advisor, request status and submission date",
  },
  {
    id: 68,
    who: "Coordinator",
    action:
      "View and select a mandatory-course removal request from the displayed search or filter results to open its details",
  },
  {
    id: 69,
    who: "Coordinator",
    action: "Approve or reject a mandatory-course removal request and provide a response note",
  },
  {
    id: 70,
    who: "Advisor / Coordinator",
    action: "View the other courses an advising student is eligible to take in the selected term",
  },
  {
    id: 71,
    who: "Advisor / Coordinator",
    action: "Add an eligible non-mandatory course to an advising student's draft schedule",
  },
  {
    id: 72,
    who: "Advisor / Coordinator",
    action: "Remove a non-mandatory course from an advising student's draft schedule",
  },
  {
    id: 73,
    who: "Advisor / Coordinator",
    action:
      "View the selected, allowed, extra and remaining credit hours while building an advising student's schedule",
  },
  {
    id: 74,
    who: "Advisor / Coordinator",
    action:
      "Save an advising student's incomplete schedule as a draft and continue editing it later",
  },
  {
    id: 75,
    who: "Advisor / Coordinator",
    action:
      "Select a chosen course and view its available lecture, tutorial and lab slots with remaining capacities",
  },
  {
    id: 76,
    who: "Advisor / Coordinator",
    action: "Assign a student's lecture, tutorial and lab slots for a selected course",
  },
  {
    id: 77,
    who: "Advisor / Coordinator",
    action: "Change a student's assigned lecture, tutorial or lab slot",
  },
  {
    id: 78,
    who: "Advisor / Coordinator",
    action: "Remove a student's assigned lecture, tutorial or lab slot",
  },
  {
    id: 79,
    who: "Advisor / Coordinator",
    action: "View all validation issues in a draft schedule before processing it",
  },
  {
    id: 80,
    who: "Advisor / Coordinator",
    action: "Mark a completed and valid advising schedule as Ready for Student Review",
  },
  { id: 81, who: "Advisor / Coordinator", action: "Process a valid advising schedule" },
  {
    id: 82,
    who: "Advisor / Coordinator",
    action: "Reopen a processed advising schedule and provide a reason",
  },
  {
    id: 83,
    who: "Advisor",
    action:
      "Request extra credit hours for an advising student and specify the courses and requested hours",
  },
  { id: 84, who: "Coordinator", action: "View all extra-hours requests and their details" },
  { id: 85, who: "Coordinator", action: "Search extra-hours requests using a student ID" },
  {
    id: 86,
    who: "Coordinator",
    action:
      "Filter extra-hours requests by requesting Advisor, Coordinator decision, settlement option and settlement status",
  },
  {
    id: 87,
    who: "Coordinator",
    action: "Approve or reject an extra-hours request and provide a response note",
  },
  {
    id: 88,
    who: "Advising Student",
    action:
      "View a Coordinator-approved extra-hours request with its courses, credit hours, price per hour, subtotals and total cost",
  },
  {
    id: 89,
    who: "Advising Student",
    action: "View my wallet balance and wallet transaction history",
  },
  {
    id: 90,
    who: "Advising Student",
    action:
      "Choose to pay an approved extra-hours request now or add its amount to my next university installment",
  },
  {
    id: 91,
    who: "Advising Student",
    action:
      "Choose my wallet or a third-party payment gateway and pay the approved extra-hours amount now",
  },
  {
    id: 92,
    who: "Advising Student",
    action:
      "Confirm that the approved extra-hours amount will be added to my next university installment",
  },
  {
    id: 93,
    who: "Advising Student",
    action: "Retry a failed or cancelled third-party gateway payment",
  },
  {
    id: 94,
    who: "Advising Student",
    action: "View and download a payment receipt or deferred-payment confirmation",
  },
  {
    id: 95,
    who: "Advising Student / Advisor / Coordinator",
    action: "View the status and decision history of an extra-hours request",
  },
  { id: 96, who: "Advisor", action: "Withdraw an extra-hours request before Coordinator approval" },
  {
    id: 97,
    who: "Advising Student",
    action:
      "View my extra-hours payment and deferred-charge history including each record's settlement option and status",
  },
  {
    id: 98,
    who: "Coordinator / Administrator",
    action: "View a list of extra-hours financial records",
  },
  {
    id: 99,
    who: "Coordinator / Administrator",
    action:
      "Search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference",
  },
  {
    id: 100,
    who: "Coordinator / Administrator",
    action: "Filter extra-hours financial records by date, settlement option and status",
  },
  {
    id: 101,
    who: "Coordinator / Administrator",
    action:
      "View and select an extra-hours financial record from the displayed search or filter results to open its details",
  },
  {
    id: 102,
    who: "Coordinator / Administrator",
    action:
      "Refund a paid extra-hours charge or cancel an unpaid deferred charge for an eligible cancelled request",
  },
  {
    id: 103,
    who: "Advisor",
    action:
      "Create a graduation plan and assign every remaining course to the next Winter, Spring or Summer term",
  },
  {
    id: 104,
    who: "Advisor",
    action: "Update a graduation plan that I created while it is still a draft",
  },
  {
    id: 105,
    who: "Advisor",
    action: "Delete a graduation plan that I created while it is still a draft",
  },
  { id: 106, who: "Advisor", action: "Save an unfinished graduation plan as a private draft" },
  { id: 107, who: "Advisor", action: "Submit a finalized graduation plan" },
  {
    id: 108,
    who: "Advisor",
    action:
      "Request an exit exam for an advising student who has exactly one remaining failed course that cannot be repeated before graduation",
  },
  {
    id: 109,
    who: "Coordinator",
    action: "Approve or reject an exit-exam request and provide a response note",
  },
  {
    id: 110,
    who: "Advisor / Coordinator",
    action: "View submitted graduation plans and their statuses",
  },
  {
    id: 111,
    who: "Coordinator",
    action: "Filter submitted graduation plans by status, Advisor and submission date",
  },
  {
    id: 112,
    who: "Coordinator",
    action: "Search submitted graduation plans using a student ID or Advisor's name or GUC email",
  },
  {
    id: 113,
    who: "Coordinator",
    action: "Accept or reject a submitted graduation plan and provide a response note",
  },
  { id: 114, who: "Advising Student", action: "View my accepted graduation plan" },
  {
    id: 115,
    who: "Advising Student",
    action: "View the status and Coordinator response for an exit-exam request submitted for me",
  },
  {
    id: 116,
    who: "Normal Student / Advising Student",
    action:
      "Connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule",
  },
  {
    id: 117,
    who: "Normal Student / Advising Student",
    action:
      "Receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions and exit-exam decisions",
  },
  {
    id: 118,
    who: "Advising Student",
    action: "Receive a warning email after remaining on probation for two consecutive semesters",
  },
  {
    id: 119,
    who: "Advisor",
    action:
      "Receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request",
  },
  {
    id: 120,
    who: "Coordinator",
    action:
      "Receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours or financial-reversal request requires action",
  },
  {
    id: 121,
    who: "Advisor / Coordinator",
    action:
      "Receive reminders before the advising deadline for assigned schedules that remain open",
  },
  {
    id: 122,
    who: "Coordinator",
    action:
      "View a pending-work dashboard showing every student's workflow status, blocking step and requests awaiting action, grouped by student type, request type and Advisor",
  },
  {
    id: 123,
    who: "Coordinator / Administrator",
    action: "View the automatically recorded history of schedule processing and reopening actions",
  },
  {
    id: 124,
    who: "Coordinator / Administrator",
    action: "Filter the schedule activity history by action type and date range",
  },
  {
    id: 125,
    who: "Coordinator / Administrator",
    action:
      "Search the schedule activity history using a student ID or staff member's name or GUC email",
  },
  {
    id: 126,
    who: "Coordinator / Administrator",
    action: "Export the displayed schedule activity history",
  },
  {
    id: 127,
    who: "Coordinator / Administrator",
    action: "Export filtered extra-hours financial records",
  },
  {
    id: 128,
    who: "Administrator",
    action: "Import multiple course records into the course catalogue from a CSV file",
  },
];
