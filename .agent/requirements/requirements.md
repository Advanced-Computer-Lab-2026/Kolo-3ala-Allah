# Chronos course requirements

Source: [GUC_316_70_71577_2026-09-27T06_59_26.xlsx](GUC_316_70_71577_2026-09-27T06_59_26.xlsx)

SHA-256: `fa0e2193bb64ab4c94850849d3edae9292e57cd72cdb4f04ae9040dab59045d3`

Transcription of all populated cells in the four workbook sheets. The workbook remains authoritative. This is product reference material, not agent operating instructions. Do not infer requirements from prototype examples.

Empty rows and cells are omitted; integral numbers omit decimal suffixes. Source coordinates preserve traceability. Formulas include stored results, not recalculated values. Ambiguous source characters such as `�` are retained without guessing.

## Functional Requirements

### Source row 1

**Req. No. (A1)**

Req. No.

**Depends on (B1)**

Depends on

**As a<br> [stakeholder] (C1)**

As a<br> [stakeholder]

**I should be able to<br> [action] (D1)**

I should be able to<br> [action]

**Extra comments / Advising rules you MUST follow (E1)**

Extra comments / Advising rules you MUST follow

**Sprint (F1)**

Sprint

**Marks (G1)**

Marks

### Requirement 1

**Req. No. (A2)**

1

**Depends on (B2)**

—

**As a<br> [stakeholder] (C2)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D2)**

log in using my GUC email and password

**Extra comments / Advising rules you MUST follow (E2)**

There is no sign-up. Credentials already exist in the database. Advisor, Coordinator and Administrator emails end in @guc.edu.eg. Student emails end in @student.guc.edu.eg. Only active accounts may log in.

**Sprint (F2)**

1

**Marks (G2)**

5

### Requirement 2

**Req. No. (A3)**

2

**Depends on (B3)**

1

**As a<br> [stakeholder] (C3)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D3)**

reset my password using a one-time password sent to my GUC email

**Sprint (F3)**

1

**Marks (G3)**

5

### Requirement 3

**Req. No. (A4)**

3

**Depends on (B4)**

1

**As a<br> [stakeholder] (C4)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D4)**

log out from the system

**Sprint (F4)**

1

**Marks (G4)**

5

### Requirement 4

**Req. No. (A5)**

4

**Depends on (B5)**

1

**As a<br> [stakeholder] (C5)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D5)**

view my profile information applicable to my role

**Extra comments / Advising rules you MUST follow (E5)**

Every user sees their full name, GUC email and role. Student profiles also show student ID, student type, major, current semester, academic standing, assigned Advisor when applicable and schedule status. Each user may view only their own profile.

**Sprint (F5)**

1

**Marks (G5)**

5

### Requirement 5

**Req. No. (A6)**

5

**Depends on (B6)**

1

**As a<br> [stakeholder] (C6)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D6)**

view my in-app notifications and mark them as read

**Sprint (F6)**

1

**Marks (G6)**

5

### Requirement 6

**Req. No. (A7)**

6

**Depends on (B7)**

1

**As a<br> [stakeholder] (C7)**

Coordinator / Administrator

**I should be able to<br> [action] (D7)**

view a list of all GUC students and their current scheduling workflow status

**Extra comments / Advising rules you MUST follow (E7)**

The list includes Normal Students and Advising Students and shows full name, GUC email, student ID, student type, major, current semester, assigned Advisor when applicable, workflow status, blocking step and last update time. The status is calculated from completed workflow actions; Advisors do not manually overwrite it. Normal-student statuses include Schedule Assigned, Swap Request Open, Swap Completed, Swap Withdrawn and Swap Expired. Advising-student statuses include Not Started, Draft, Ready for Student Review, Change Request Pending, Pending Approval, Awaiting Payment Choice, Deferred to Next Installment, Ready to Process, Processed and Reopened.

**Sprint (F7)**

1

**Marks (G7)**

4

### Requirement 7

**Req. No. (A8)**

7

**Depends on (B8)**

6

**As a<br> [stakeholder] (C8)**

Coordinator / Administrator

**I should be able to<br> [action] (D8)**

search for a GUC student using the student ID, full name or GUC email

**Sprint (F8)**

1

**Marks (G8)**

4

### Requirement 8

**Req. No. (A9)**

8

**Depends on (B9)**

6

**As a<br> [stakeholder] (C9)**

Coordinator / Administrator

**I should be able to<br> [action] (D9)**

filter GUC students by student type, assigned Advisor, major, current semester, academic standing, workflow status, blocking step and account status

**Sprint (F9)**

1

**Marks (G9)**

4

### Requirement 9

**Req. No. (A10)**

9

**Depends on (B10)**

6,7

**As a<br> [stakeholder] (C10)**

Coordinator / Administrator

**I should be able to<br> [action] (D10)**

view and select a GUC student from the displayed search or filter results to open the student's details

**Sprint (F10)**

1

**Marks (G10)**

4

### Requirement 10

**Req. No. (A11)**

10

**Depends on (B11)**

9

**As a<br> [stakeholder] (C11)**

Administrator

**I should be able to<br> [action] (D11)**

activate or deactivate a user account

**Extra comments / Advising rules you MUST follow (E11)**

Deactivation prevents login without deleting the user's academic, scheduling or audit history.

**Sprint (F11)**

1

**Marks (G11)**

2

### Requirement 11

**Req. No. (A12)**

11

**Depends on (B12)**

1

**As a<br> [stakeholder] (C12)**

Coordinator

**I should be able to<br> [action] (D12)**

add an advisor using the advisor's GUC email

**Extra comments / Advising rules you MUST follow (E12)**

When a valid email is entered, the advisor's full name is displayed.

**Sprint (F12)**

1

**Marks (G12)**

2

### Requirement 12

**Req. No. (A13)**

12

**Depends on (B13)**

1

**As a<br> [stakeholder] (C13)**

Coordinator

**I should be able to<br> [action] (D13)**

remove an advisor from the advising system using the advisor's GUC email

**Extra comments / Advising rules you MUST follow (E13)**

Removing an advisor does not delete the advisor's previous actions from the schedule activity history.

**Sprint (F13)**

1

**Marks (G13)**

2

### Requirement 13

**Req. No. (A14)**

13

**Depends on (B14)**

2026-11-12 00:00:00

**As a<br> [stakeholder] (C14)**

Advisor

**I should be able to<br> [action] (D14)**

receive an email when I am added to or removed from the advising system

**Sprint (F14)**

1

**Marks (G14)**

2

### Requirement 14

**Req. No. (A15)**

14

**Depends on (B15)**

11

**As a<br> [stakeholder] (C15)**

Coordinator

**I should be able to<br> [action] (D15)**

assign or reassign an advisor to an advising student

**Extra comments / Advising rules you MUST follow (E15)**

Reassignment preserves the student's schedule, requests, plans and advisor history.

**Sprint (F15)**

1

**Marks (G15)**

2

### Requirement 15

**Req. No. (A16)**

15

**Depends on (B16)**

14

**As a<br> [stakeholder] (C16)**

Advising Student

**I should be able to<br> [action] (D16)**

view the name and GUC email of my assigned advisor

**Sprint (F16)**

1

**Marks (G16)**

2

### Requirement 16

**Req. No. (A17)**

16

**Depends on (B17)**

1

**As a<br> [stakeholder] (C17)**

Administrator

**I should be able to<br> [action] (D17)**

create an academic term and define its registration and advising-season dates

**Extra comments / Advising rules you MUST follow (E17)**

The dates include the term start and end, teaching start and end, advising deadline and normal-student whole-schedule-swap deadline. Affected actions are blocked after their applicable deadline.

**Sprint (F17)**

1

**Marks (G17)**

2

### Requirement 17

**Req. No. (A18)**

17

**Depends on (B18)**

16

**As a<br> [stakeholder] (C18)**

Administrator

**I should be able to<br> [action] (D18)**

update an academic term and its registration and advising-season dates

**Extra comments / Advising rules you MUST follow (E18)**

The dates include the term start and end, teaching start and end, advising deadline and normal-student whole-schedule-swap deadline. Affected actions are blocked after their applicable deadline.

**Sprint (F18)**

1

**Marks (G18)**

2

### Requirement 18

**Req. No. (A19)**

18

**Depends on (B19)**

1

**As a<br> [stakeholder] (C19)**

Administrator

**I should be able to<br> [action] (D19)**

create a course in the course catalogue

**Extra comments / Advising rules you MUST follow (E19)**

Each course includes its code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. Refer to the MET and DMET Curriculum sheet.

**Sprint (F19)**

1

**Marks (G19)**

2

### Requirement 19

**Req. No. (A20)**

19

**Depends on (B20)**

1

**As a<br> [stakeholder] (C20)**

Administrator

**I should be able to<br> [action] (D20)**

view the course catalogue and the details of each course

**Extra comments / Advising rules you MUST follow (E20)**

Each course includes its code, name, credit hours, course type (core, elective, huma),faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. Refer to the MET and DMET Curriculum sheet.

**Sprint (F20)**

1

**Marks (G20)**

2

### Requirement 20

**Req. No. (A21)**

20

**Depends on (B21)**

19

**As a<br> [stakeholder] (C21)**

Administrator

**I should be able to<br> [action] (D21)**

update a course in the course catalogue

**Extra comments / Advising rules you MUST follow (E21)**

Each course includes its code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. Refer to the MET and DMET Curriculum sheet.

**Sprint (F21)**

1

**Marks (G21)**

2

### Requirement 21

**Req. No. (A22)**

21

**Depends on (B22)**

19

**As a<br> [stakeholder] (C22)**

Administrator

**I should be able to<br> [action] (D22)**

delete a course from the course catalogue

**Sprint (F22)**

1

**Marks (G22)**

2

### Requirement 22

**Req. No. (A23)**

22

**Depends on (B23)**

16, 18

**As a<br> [stakeholder] (C23)**

Administrator

**I should be able to<br> [action] (D23)**

create a course offering and its lecture, tutorial and lab slots

**Extra comments / Advising rules you MUST follow (E23)**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. Refer to the MET and DMET Curriculum sheet.

**Sprint (F23)**

1

**Marks (G23)**

2

### Requirement 23

**Req. No. (A24)**

23

**Depends on (B24)**

1

**As a<br> [stakeholder] (C24)**

Administrator

**I should be able to<br> [action] (D24)**

view course offerings for an academic term and select an offering to view all of its details and slots

**Extra comments / Advising rules you MUST follow (E24)**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. Refer to the MET and DMET Curriculum sheet.

**Sprint (F24)**

1

**Marks (G24)**

2

### Requirement 24

**Req. No. (A25)**

24

**Depends on (B25)**

16, 23

**As a<br> [stakeholder] (C25)**

Administrator

**I should be able to<br> [action] (D25)**

duplicate course offerings from a selected previous Winter, Spring or Summer term into a target academic term

**Extra comments / Advising rules you MUST follow (E25)**

The Administrator selects the source academic year and season and an existing target term. The system copies the offered courses, assigned instructors, eligible major and semester groups, and lecture, tutorial and lab group structures including their days, times, rooms and maximum capacities. Every copy is created as an unpublished draft in the target term. Do not copy enrolled students, assigned-student counts, remaining-capacity values, schedule assignments, swap or change requests, publication status or activity history. Recalculate remaining capacity from the copied maximum capacity, flag room or instructor conflicts, and skip rather than overwrite any course offering that already exists in the target term. The Administrator must review and publish the copied offerings before scheduling uses them.

**Sprint (F25)**

2

**Marks (G25)**

2

### Requirement 25

**Req. No. (A26)**

25

**Depends on (B26)**

23

**As a<br> [stakeholder] (C26)**

Administrator

**I should be able to<br> [action] (D26)**

update a course offering or one of its lecture, tutorial or lab slots

**Extra comments / Advising rules you MUST follow (E26)**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. Updating a slot must not create a timetable conflict or reduce capacity below its assigned-student count. Refer to the MET and DMET Curriculum sheet.

**Sprint (F26)**

1

**Marks (G26)**

2

### Requirement 26

**Req. No. (A27)**

26

**Depends on (B27)**

23

**As a<br> [stakeholder] (C27)**

Administrator

**I should be able to<br> [action] (D27)**

delete a course offering or one of its lecture, tutorial or lab slots

**Extra comments / Advising rules you MUST follow (E27)**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. An offering or slot with assigned students cannot be deleted until those assignments are moved or removed. Refer to the MET and DMET Curriculum sheet.

**Sprint (F27)**

1

**Marks (G27)**

2

### Requirement 27

**Req. No. (A28)**

27

**Depends on (B28)**

16,26

**As a<br> [stakeholder] (C28)**

Administrator

**I should be able to<br> [action] (D28)**

publish or unpublish course offerings for a term

**Extra comments / Advising rules you MUST follow (E28)**

Only published offerings appear during schedule creation, graduation planning or slot-change requests. Unpublishing is blocked when it would invalidate an active or processed schedule.

**Sprint (F28)**

1

**Marks (G28)**

2

### Requirement 28

**Req. No. (A29)**

28

**Depends on (B29)**

26

**As a<br> [stakeholder] (C29)**

Coordinator

**I should be able to<br> [action] (D29)**

create a standard schedule template for normal students by major, semester and study group

**Sprint (F29)**

1

**Marks (G29)**

2

### Requirement 29

**Req. No. (A30)**

29

**Depends on (B30)**

27

**As a<br> [stakeholder] (C30)**

Coordinator

**I should be able to<br> [action] (D30)**

update a standard schedule template for normal students by major, semester and study group

**Sprint (F30)**

1

**Marks (G30)**

2

### Requirement 30

**Req. No. (A31)**

30

**Depends on (B31)**

27

**As a<br> [stakeholder] (C31)**

Coordinator

**I should be able to<br> [action] (D31)**

assign or reassign normal students to a standard schedule group

**Extra comments / Advising rules you MUST follow (E31)**

A student's processed schedule is created from the assigned group's published template.

**Sprint (F31)**

1

**Marks (G31)**

2

### Requirement 31

**Req. No. (A32)**

31

**Depends on (B32)**

1

**As a<br> [stakeholder] (C32)**

Normal Student / Advising Student / Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D32)**

view a student's current weekly schedule including course code, course name, lecture, tutorial and lab times and locations

**Extra comments / Advising rules you MUST follow (E32)**

A Normal Student may view only their own processed standard schedule. An Advising Student may view their own completed draft after an Advisor or Coordinator marks it Ready for Student Review, and may continue to view the final processed schedule. A completed draft has every required course and lecture, tutorial and lab slot assigned, has no blocking validation issue, and is not yet final. Incomplete drafts remain hidden from the student. Advisors and Coordinators may view an advising student's draft, review-ready or processed schedule, and Administrators have read-only access. The schedule is displayed as a weekly calendar and shows days off.

**Sprint (F32)**

1

**Marks (G32)**

5

### Requirement 32

**Req. No. (A33)**

32

**Depends on (B33)**

30

**As a<br> [stakeholder] (C33)**

Normal Student / Advising Student

**I should be able to<br> [action] (D33)**

view my registered courses, the credit hours of each course and my total registered credit hours

**Sprint (F33)**

1

**Marks (G33)**

2

### Requirement 33

**Req. No. (A34)**

33

**Depends on (B34)**

30

**As a<br> [stakeholder] (C34)**

Normal Student / Advising Student

**I should be able to<br> [action] (D34)**

select a registered course and view its assigned lecture, tutorial and lab details

**Sprint (F34)**

1

**Marks (G34)**

2

### Requirement 34

**Req. No. (A35)**

34

**Depends on (B35)**

30, 31

**As a<br> [stakeholder] (C35)**

Normal Student

**I should be able to<br> [action] (D35)**

view eligible destination group numbers and their complete weekly schedules for a whole-schedule swap

**Extra comments / Advising rules you MUST follow (E35)**

Show only standard schedule groups for the same term whose registered course-code set exactly matches the student's subjects, with no additional or missing subject. Display each group number and its complete lecture, tutorial and lab schedule.

**Sprint (F35)**

1

**Marks (G35)**

2

### Requirement 35

**Req. No. (A36)**

35

**Depends on (B36)**

31,34

**As a<br> [stakeholder] (C36)**

Normal Student

**I should be able to<br> [action] (D36)**

submit a whole-schedule swap request by selecting one or more desired group numbers before the deadline

**Extra comments / Advising rules you MUST follow (E36)**

The system auto-populates the student's current group number and complete current schedule from the processed record; the student cannot edit them. The student selects one or more eligible desired groups and may have only one active swap request.

**Sprint (F36)**

2

**Marks (G36)**

2

### Requirement 36

**Req. No. (A37)**

36

**Depends on (B37)**

30, 31

**As a<br> [stakeholder] (C37)**

Normal Student

**I should be able to<br> [action] (D37)**

view open whole-schedule swap requests that I am eligible to complete

**Extra comments / Advising rules you MUST follow (E37)**

A request is visible only when the viewer's current group is one of the requester's desired groups, both students have the exact same registered course-code set and term, and both schedules are processed. Show the requester's current group, complete schedule and desired group options, but do not reveal the requester's identity.

**Sprint (F37)**

2

**Marks (G37)**

2

### Requirement 37

**Req. No. (A38)**

37

**Depends on (B38)**

35

**As a<br> [stakeholder] (C38)**

Normal Student

**I should be able to<br> [action] (D38)**

complete an eligible open whole-schedule swap request and move into the requester's current group

**Extra comments / Advising rules you MUST follow (E38)**

Immediately before completion, revalidate the deadline, request status, desired-group membership, exact subject match, term and both processed schedules. Then atomically exchange the two students' group assignments and every lecture, tutorial and lab slot. Do not apply a partial swap or change either student's registered subjects. Only the first valid completion may succeed.

**Sprint (F38)**

2

**Marks (G38)**

2

### Requirement 38

**Req. No. (A39)**

38

**Depends on (B39)**

34

**As a<br> [stakeholder] (C39)**

Normal Student

**I should be able to<br> [action] (D39)**

view my submitted or completed whole-schedule swap requests, their group details and statuses

**Extra comments / Advising rules you MUST follow (E39)**

Statuses are Open, Completed, Withdrawn and Expired.

**Sprint (F39)**

2

**Marks (G39)**

2

### Requirement 39

**Req. No. (A40)**

39

**Depends on (B40)**

16, 32, 79

**As a<br> [stakeholder] (C40)**

Normal Student

**I should be able to<br> [action] (D40)**

withdraw my own open whole-schedule swap request

**Extra comments / Advising rules you MUST follow (E40)**

A completed, withdrawn or expired request cannot be withdrawn.

**Sprint (F40)**

2

**Marks (G40)**

2

### Requirement 40

**Req. No. (A41)**

40

**Depends on (B41)**

30, 32

**As a<br> [stakeholder] (C41)**

Advising Student

**I should be able to<br> [action] (D41)**

request a change to one assigned lecture, tutorial or lab slot in my completed schedule before it is processed and include an optional preference note

**Extra comments / Advising rules you MUST follow (E41)**

This action is available only while the completed schedule is Ready for Student Review and before the advising deadline. The request identifies the course, component type and current slot. The preference note may mention a preferred group or day. The student cannot directly change the slot.

**Sprint (F41)**

2

**Marks (G41)**

2

### Requirement 41

**Req. No. (A42)**

41

**Depends on (B42)**

39

**As a<br> [stakeholder] (C42)**

Advising Student

**I should be able to<br> [action] (D42)**

view my slot-change requests, their statuses and the Advisor or Coordinator response

**Extra comments / Advising rules you MUST follow (E42)**

Statuses are Pending, Approved, Rejected and Withdrawn. The response identifies any approved replacement slot.

**Sprint (F42)**

2

**Marks (G42)**

2

### Requirement 42

**Req. No. (A43)**

42

**Depends on (B43)**

39

**As a<br> [stakeholder] (C43)**

Advising Student

**I should be able to<br> [action] (D43)**

withdraw my pending slot-change request

**Extra comments / Advising rules you MUST follow (E43)**

Only a Pending request may be withdrawn. A request that has already been approved, rejected or withdrawn cannot be withdrawn again.

**Sprint (F43)**

2

**Marks (G43)**

2

### Requirement 43

**Req. No. (A44)**

43

**Depends on (B44)**

39

**As a<br> [stakeholder] (C44)**

Advisor / Coordinator

**I should be able to<br> [action] (D44)**

view a list of advising-student slot-change requests

**Extra comments / Advising rules you MUST follow (E44)**

An Advisor sees requests from assigned advising students. A Coordinator may see all advising-student requests.

**Sprint (F44)**

2

**Marks (G44)**

2

### Requirement 44

**Req. No. (A45)**

44

**Depends on (B45)**

42

**As a<br> [stakeholder] (C45)**

Advisor / Coordinator

**I should be able to<br> [action] (D45)**

search advising-student slot-change requests using a student ID, student name or course code

**Sprint (F45)**

2

**Marks (G45)**

4

### Requirement 45

**Req. No. (A46)**

45

**Depends on (B46)**

42

**As a<br> [stakeholder] (C46)**

Advisor / Coordinator

**I should be able to<br> [action] (D46)**

filter advising-student slot-change requests by request status, Advisor, course and submission date

**Sprint (F46)**

2

**Marks (G46)**

4

### Requirement 46

**Req. No. (A47)**

46

**Depends on (B47)**

42, 43, 44

**As a<br> [stakeholder] (C47)**

Advisor / Coordinator

**I should be able to<br> [action] (D47)**

view and select an advising-student slot-change request from the displayed search or filter results to open its details

**Sprint (F47)**

2

**Marks (G47)**

2

### Requirement 47

**Req. No. (A48)**

47

**Depends on (B48)**

45

**As a<br> [stakeholder] (C48)**

Advisor / Coordinator

**I should be able to<br> [action] (D48)**

compare the student's current slot with available alternatives, remaining seats and timetable clashes

**Sprint (F48)**

2

**Marks (G48)**

4

### Requirement 48

**Req. No. (A49)**

48

**Depends on (B49)**

46

**As a<br> [stakeholder] (C49)**

Advisor / Coordinator

**I should be able to<br> [action] (D49)**

approve or reject an advising-student slot-change request and provide an optional response note

**Extra comments / Advising rules you MUST follow (E49)**

Approval selects the exact replacement slot. Revalidate capacity and timetable clashes, then update the completed schedule and both slot capacities atomically so the same final seat cannot be assigned twice. The schedule remains Ready for Student Review until all pending requests are resolved and it is processed.

**Sprint (F49)**

2

**Marks (G49)**

4

### Requirement 49

**Req. No. (A50)**

49

**Depends on (B50)**

30

**As a<br> [stakeholder] (C50)**

Normal Student / Advising Student

**I should be able to<br> [action] (D50)**

download or print my processed schedule

**Sprint (F50)**

1

**Marks (G50)**

2

### Requirement 50

**Req. No. (A51)**

50

**Depends on (B51)**

1

**As a<br> [stakeholder] (C51)**

Advisor

**I should be able to<br> [action] (D51)**

view a list of advising students

**Extra comments / Advising rules you MUST follow (E51)**

Advisors can view all advising students, including students assigned to other Advisors. Show each student's assigned Advisor, workflow status, blocking step and last update time. Student IDs use the XX-XXXX format, for example 64-12345.

**Sprint (F51)**

1

**Marks (G51)**

2

### Requirement 51

**Req. No. (A52)**

51

**Depends on (B52)**

49

**As a<br> [stakeholder] (C52)**

Advisor

**I should be able to<br> [action] (D52)**

search for an advising student using the student ID, full name or GUC email

**Extra comments / Advising rules you MUST follow (E52)**

Search covers all advising students. Student IDs use the XX-XXXX format, for example 64-12345.

**Sprint (F52)**

1

**Marks (G52)**

2

### Requirement 52

**Req. No. (A53)**

52

**Depends on (B53)**

49

**As a<br> [stakeholder] (C53)**

Advisor

**I should be able to<br> [action] (D53)**

filter advising students by Advisor, major, advising reason, schedule status and pending-request type

**Extra comments / Advising rules you MUST follow (E53)**

Filters may be combined and cleared. An Advisor can choose themselves in the Advisor filter to display 'My assigned students', but may also view students assigned to other Advisors.

**Sprint (F53)**

1

**Marks (G53)**

2

### Requirement 53

**Req. No. (A54)**

53

**Depends on (B54)**

49, 50, 51

**As a<br> [stakeholder] (C54)**

Advisor

**I should be able to<br> [action] (D54)**

view and select an advising student from the displayed search or filter results to open the student's advising details

**Extra comments / Advising rules you MUST follow (E54)**

Any Advisor may open a student from the displayed results to view the academic and advising information permitted by the remaining requirements.

**Sprint (F54)**

1

**Marks (G54)**

2

### Requirement 54

**Req. No. (A55)**

54

**Depends on (B55)**

1

**As a<br> [stakeholder] (C55)**

Advising Student / Advisor / Coordinator

**I should be able to<br> [action] (D55)**

view a student's academic history organized into completed courses with grades, current courses and remaining courses

**Extra comments / Advising rules you MUST follow (E55)**

Show the student's Advisor, major, GPA, completed hours and current semester. Every remaining course shows its credit hours, prerequisites and offering season. An Advising Student may view only their own academic history. Advisors and Coordinators may view any advising student.

**Sprint (F55)**

1

**Marks (G55)**

3

### Requirement 55

**Req. No. (A56)**

55

**Depends on (B56)**

53

**As a<br> [stakeholder] (C56)**

Advising Student / Advisor / Coordinator

**I should be able to<br> [action] (D56)**

select an attended academic year and view the corresponding transcript

**Extra comments / Advising rules you MUST follow (E56)**

The transcript includes Winter, Spring, Summer, first-makeup and second-makeup results where applicable. An Advising Student may view only their own transcript.

**Sprint (F56)**

1

**Marks (G56)**

3

### Requirement 56

**Req. No. (A57)**

56

**Depends on (B57)**

54

**As a<br> [stakeholder] (C57)**

Advising Student / Advisor / Coordinator

**I should be able to<br> [action] (D57)**

download the displayed transcript as a PDF

**Extra comments / Advising rules you MUST follow (E57)**

An Advising Student may download only their own transcript.

**Sprint (F57)**

1

**Marks (G57)**

3

### Requirement 57

**Req. No. (A58)**

57

**Depends on (B58)**

31

**As a<br> [stakeholder] (C58)**

Advising Student

**I should be able to<br> [action] (D58)**

submit or update my scheduling preferences before the advising deadline

**Extra comments / Advising rules you MUST follow (E58)**

Preferences may include preferred or avoided days, preferred or avoided time ranges, preferred groups, desired days off and an optional note. The student may rank preferences by priority. Preferences are not guaranteed and cannot override mandatory courses, prerequisites, published offerings, capacity, timetable-clash rules, credit-hour limits or approved extra-hour rules.

**Sprint (F58)**

1

**Marks (G58)**

2

### Requirement 58

**Req. No. (A59)**

58

**Depends on (B59)**

52, 56

**As a<br> [stakeholder] (C59)**

Advisor / Coordinator

**I should be able to<br> [action] (D59)**

view an advising student's submitted scheduling preferences while creating or updating the draft schedule

**Extra comments / Advising rules you MUST follow (E59)**

Show the latest submitted preferences, their priority order and last update time. The Advisor or Coordinator may satisfy them when feasible but must preserve all academic and scheduling rules. A student who submitted no preferences may still receive a schedule.

**Sprint (F59)**

1

**Marks (G59)**

2

### Requirement 59

**Req. No. (A60)**

59

**Depends on (B60)**

58,61

**As a<br> [stakeholder] (C60)**

Advisor / Coordinator / Administrator

**I should be able to<br> [action] (D60)**

view an advising student's advising reason, system-calculated credit-hour allowance, schedule status and bachelor-project eligibility

**Extra comments / Advising rules you MUST follow (E60)**

Advising reasons are probation, more than two failed courses in a season, unattended courses, undeclared CS or DMET major, or transfer from another major/university. Standard allowances are 34 hours for semesters 3-4, 30 for semesters 5-6, 28 for semester 7, and 24 from semester 8 onward. On the GUC scale, probation is GPA 3.70 or above; probation students receive 25% less hours than normal student (any decimal points to be rounded up) hours and cannot receive an increase. Workflow status is calculated automatically from the student's draft, pending approvals, settlement decision and processing actions; it is not manually selected by an Advisor. Bachelor-project eligibility requires completion of all courses from semesters 1-6 and all English courses including RPW. A student with only one or two failed courses from semesters 1-6 remains eligible if all English courses including RPW are complete.

**Sprint (F60)**

2

**Marks (G60)**

3

### Requirement 60

**Req. No. (A61)**

60

**Depends on (B61)**

58

**As a<br> [stakeholder] (C61)**

Advisor / Coordinator

**I should be able to<br> [action] (D61)**

add the bachelor project to an eligible student's schedule and select whether it will be taken in Winter or Spring

**Extra comments / Advising rules you MUST follow (E61)**

A bachelor student may take up to four courses with the project: at most two core courses and two humanities. Humanities are German courses, Seminar, Introduction to Management and Project Management. These courses are treated as extra hours and follow the extra-hours approval and payment flow.

**Sprint (F61)**

2

**Marks (G61)**

4

### Requirement 61

**Req. No. (A62)**

61

**Depends on (B62)**

53

**As a<br> [stakeholder] (C62)**

Advisor / Coordinator

**I should be able to<br> [action] (D62)**

view an advising student's failed and unattended courses as mandatory-course candidates

**Extra comments / Advising rules you MUST follow (E62)**

Failed and unattended courses are mandatory unless an approved removal applies.

**Sprint (F62)**

1

**Marks (G62)**

2

### Requirement 62

**Req. No. (A63)**

62

**Depends on (B63)**

52, 58

**As a<br> [stakeholder] (C63)**

Advisor / Coordinator

**I should be able to<br> [action] (D63)**

create an open draft schedule for an advising student

**Extra comments / Advising rules you MUST follow (E63)**

Display any submitted scheduling preferences while the draft is created. Preferences are optional and their absence does not block schedule creation.

**Sprint (F63)**

2

**Marks (G63)**

4

### Requirement 63

**Req. No. (A64)**

63

**Depends on (B64)**

60, 61

**As a<br> [stakeholder] (C64)**

Advisor / Coordinator

**I should be able to<br> [action] (D64)**

select the mandatory courses to include in an advising student's schedule

**Extra comments / Advising rules you MUST follow (E64)**

Mandatory courses are selected before other courses and consume the student's available credit hours. If mandatory courses consume all allowed hours, no other course may be added without approved extra hours.

**Sprint (F64)**

2

**Marks (G64)**

2

### Requirement 64

**Req. No. (A65)**

64

**Depends on (B65)**

60

**As a<br> [stakeholder] (C65)**

Advisor

**I should be able to<br> [action] (D65)**

request the removal of a mandatory course and provide the reason

**Extra comments / Advising rules you MUST follow (E65)**

Valid cases include an incorrect mandatory designation due to first- or second-makeup eligibility, or deferral when the student completed more than 157 hours or would otherwise take restricted pairs of CS, Math or Physics courses in the same term. Students always receive a first makeup. A second makeup is available only when the student has one or two failed courses.

**Sprint (F65)**

2

**Marks (G65)**

2

### Requirement 65

**Req. No. (A66)**

65

**Depends on (B66)**

63

**As a<br> [stakeholder] (C66)**

Coordinator

**I should be able to<br> [action] (D66)**

view a list of mandatory-course removal requests

**Sprint (F66)**

2

**Marks (G66)**

2

### Requirement 66

**Req. No. (A67)**

66

**Depends on (B67)**

64

**As a<br> [stakeholder] (C67)**

Coordinator

**I should be able to<br> [action] (D67)**

search mandatory-course removal requests using a student ID, course code or Advisor's name or GUC email

**Sprint (F67)**

2

**Marks (G67)**

2

### Requirement 67

**Req. No. (A68)**

67

**Depends on (B68)**

64

**As a<br> [stakeholder] (C68)**

Coordinator

**I should be able to<br> [action] (D68)**

filter mandatory-course removal requests by Advisor, request status and submission date

**Sprint (F68)**

2

**Marks (G68)**

2

### Requirement 68

**Req. No. (A69)**

68

**Depends on (B69)**

64, 65, 66

**As a<br> [stakeholder] (C69)**

Coordinator

**I should be able to<br> [action] (D69)**

view and select a mandatory-course removal request from the displayed search or filter results to open its details

**Sprint (F69)**

2

**Marks (G69)**

2

### Requirement 69

**Req. No. (A70)**

69

**Depends on (B70)**

70

**As a<br> [stakeholder] (C70)**

Coordinator

**I should be able to<br> [action] (D70)**

approve or reject a mandatory-course removal request and provide a response note

**Extra comments / Advising rules you MUST follow (E70)**

Approval removes the course from the mandatory list and any unprocessed draft schedule. Rejection leaves it mandatory.

**Sprint (F70)**

2

**Marks (G70)**

2

### Requirement 70

**Req. No. (A71)**

70

**Depends on (B71)**

61, 62

**As a<br> [stakeholder] (C71)**

Advisor / Coordinator

**I should be able to<br> [action] (D71)**

view the other courses an advising student is eligible to take in the selected term

**Extra comments / Advising rules you MUST follow (E71)**

Exclude completed courses, courses with unmet prerequisites and courses not offered in the selected season. Eligibility follows the student's semester progression and published course offerings.

**Sprint (F71)**

2

**Marks (G71)**

2

### Requirement 71

**Req. No. (A72)**

71

**Depends on (B72)**

69

**As a<br> [stakeholder] (C72)**

Advisor / Coordinator

**I should be able to<br> [action] (D72)**

add an eligible non-mandatory course to an advising student's draft schedule

**Sprint (F72)**

2

**Marks (G72)**

4

### Requirement 72

**Req. No. (A73)**

72

**Depends on (B73)**

61

**As a<br> [stakeholder] (C73)**

Advisor / Coordinator

**I should be able to<br> [action] (D73)**

remove a non-mandatory course from an advising student's draft schedule

**Sprint (F73)**

2

**Marks (G73)**

4

### Requirement 73

**Req. No. (A74)**

73

**Depends on (B74)**

62, 70

**As a<br> [stakeholder] (C74)**

Advisor / Coordinator

**I should be able to<br> [action] (D74)**

view the selected, allowed, extra and remaining credit hours while building an advising student's schedule

**Sprint (F74)**

2

**Marks (G74)**

2

### Requirement 74

**Req. No. (A75)**

74

**Depends on (B75)**

26,61

**As a<br> [stakeholder] (C75)**

Advisor / Coordinator

**I should be able to<br> [action] (D75)**

save an advising student's incomplete schedule as a draft and continue editing it later

**Sprint (F75)**

2

**Marks (G75)**

4

### Requirement 75

**Req. No. (A76)**

75

**Depends on (B76)**

70

**As a<br> [stakeholder] (C76)**

Advisor / Coordinator

**I should be able to<br> [action] (D76)**

select a chosen course and view its available lecture, tutorial and lab slots with remaining capacities

**Sprint (F76)**

2

**Marks (G76)**

4

### Requirement 76

**Req. No. (A77)**

76

**Depends on (B77)**

75

**As a<br> [stakeholder] (C77)**

Advisor / Coordinator

**I should be able to<br> [action] (D77)**

assign a student's lecture, tutorial and lab slots for a selected course

**Extra comments / Advising rules you MUST follow (E77)**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

**Sprint (F77)**

2

**Marks (G77)**

4

### Requirement 77

**Req. No. (A78)**

77

**Depends on (B78)**

75

**As a<br> [stakeholder] (C78)**

Advisor / Coordinator

**I should be able to<br> [action] (D78)**

change a student's assigned lecture, tutorial or lab slot

**Extra comments / Advising rules you MUST follow (E78)**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

**Sprint (F78)**

2

**Marks (G78)**

4

### Requirement 78

**Req. No. (A79)**

78

**Depends on (B79)**

61

**As a<br> [stakeholder] (C79)**

Advisor / Coordinator

**I should be able to<br> [action] (D79)**

remove a student's assigned lecture, tutorial or lab slot

**Extra comments / Advising rules you MUST follow (E79)**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

**Sprint (F79)**

2

**Marks (G79)**

4

### Requirement 79

**Req. No. (A80)**

79

**Depends on (B80)**

62, 70, 75

**As a<br> [stakeholder] (C80)**

Advisor / Coordinator

**I should be able to<br> [action] (D80)**

view all validation issues in a draft schedule before processing it

**Extra comments / Advising rules you MUST follow (E80)**

Validation covers missing mandatory courses, missing required slots, prerequisites, unpublished offerings, timetable clashes, capacity and allowed or approved credit hours.

**Sprint (F80)**

2

**Marks (G80)**

2

### Requirement 80

**Req. No. (A81)**

80

**Depends on (B81)**

78

**As a<br> [stakeholder] (C81)**

Advisor / Coordinator

**I should be able to<br> [action] (D81)**

mark a completed and valid advising schedule as Ready for Student Review

**Extra comments / Advising rules you MUST follow (E81)**

The action is allowed only when every required course and lecture, tutorial and lab slot is assigned and no blocking validation issue remains. It gives the Advising Student read-only access to the completed schedule and enables pre-processing slot-change requests.

**Sprint (F81)**

2

**Marks (G81)**

4

### Requirement 81

**Req. No. (A82)**

81

**Depends on (B82)**

79

**As a<br> [stakeholder] (C82)**

Advisor / Coordinator

**I should be able to<br> [action] (D82)**

process a valid advising schedule

**Extra comments / Advising rules you MUST follow (E82)**

Processing finalizes the schedule. It is blocked while any slot-change request is Pending or while a required approval or payment choice remains unresolved. After processing, the student may view and download the final schedule but cannot submit a new pre-processing slot-change request.

**Sprint (F82)**

2

**Marks (G82)**

4

### Requirement 82

**Req. No. (A83)**

82

**Depends on (B83)**

80

**As a<br> [stakeholder] (C83)**

Advisor / Coordinator

**I should be able to<br> [action] (D83)**

reopen a processed advising schedule and provide a reason

**Extra comments / Advising rules you MUST follow (E83)**

Reopening returns the schedule to Draft status and hides it from the student until it is completed, validated and marked Ready for Student Review again. A reason is required.

**Sprint (F83)**

2

**Marks (G83)**

4

### Requirement 83

**Req. No. (A84)**

83

**Depends on (B84)**

72

**As a<br> [stakeholder] (C84)**

Advisor

**I should be able to<br> [action] (D84)**

request extra credit hours for an advising student and specify the courses and requested hours

**Extra comments / Advising rules you MUST follow (E84)**

Probation students cannot receive extra hours. Other students may not exceed 34 total hours. A student not graduating within one year may add at most three hours above the standard allowance. A student graduating within one year may add hours up to the 34-hour maximum. Repeated-course hours cost EGP 1,000 each; new-course hours cost EGP 800 each.

**Sprint (F84)**

2

**Marks (G84)**

2

### Requirement 84

**Req. No. (A85)**

84

**Depends on (B85)**

82

**As a<br> [stakeholder] (C85)**

Coordinator

**I should be able to<br> [action] (D85)**

view all extra-hours requests and their details

**Extra comments / Advising rules you MUST follow (E85)**

Each request shows the student, requesting Advisor, requested courses and hours, eligibility checks, itemized cost, Coordinator decision, settlement status and submission date.

**Sprint (F85)**

2

**Marks (G85)**

2

### Requirement 85

**Req. No. (A86)**

85

**Depends on (B86)**

83

**As a<br> [stakeholder] (C86)**

Coordinator

**I should be able to<br> [action] (D86)**

search extra-hours requests using a student ID

**Sprint (F86)**

2

**Marks (G86)**

2

### Requirement 86

**Req. No. (A87)**

86

**Depends on (B87)**

83

**As a<br> [stakeholder] (C87)**

Coordinator

**I should be able to<br> [action] (D87)**

filter extra-hours requests by requesting Advisor, Coordinator decision, settlement option and settlement status

**Sprint (F87)**

2

**Marks (G87)**

2

### Requirement 87

**Req. No. (A88)**

87

**Depends on (B88)**

83

**As a<br> [stakeholder] (C88)**

Coordinator

**I should be able to<br> [action] (D88)**

approve or reject an extra-hours request and provide a response note

**Extra comments / Advising rules you MUST follow (E88)**

Approval confirms the eligibility rules and itemized cost, then makes the request available for the student to settle. Approval alone does not activate the extra hours or add the courses to the usable schedule.

**Sprint (F88)**

2

**Marks (G88)**

2

### Requirement 88

**Req. No. (A89)**

88

**Depends on (B89)**

86

**As a<br> [stakeholder] (C89)**

Advising Student

**I should be able to<br> [action] (D89)**

view a Coordinator-approved extra-hours request with its courses, credit hours, price per hour, subtotals and total cost

**Sprint (F89)**

2

**Marks (G89)**

2

### Requirement 89

**Req. No. (A90)**

89

**Depends on (B90)**

1

**As a<br> [stakeholder] (C90)**

Advising Student

**I should be able to<br> [action] (D90)**

view my wallet balance and wallet transaction history

**Extra comments / Advising rules you MUST follow (E90)**

The history shows refund credits and payment debits with the amount, date, related request or payment, and resulting balance.

**Sprint (F90)**

1

**Marks (G90)**

2

### Requirement 90

**Req. No. (A91)**

90

**Depends on (B91)**

87

**As a<br> [stakeholder] (C91)**

Advising Student

**I should be able to<br> [action] (D91)**

choose to pay an approved extra-hours request now or add its amount to my next university installment

**Extra comments / Advising rules you MUST follow (E91)**

The request remains Awaiting Payment Choice until one option is confirmed.

**Sprint (F91)**

2

**Marks (G91)**

2

### Requirement 91

**Req. No. (A92)**

91

**Depends on (B92)**

88, 89

**As a<br> [stakeholder] (C92)**

Advising Student

**I should be able to<br> [action] (D92)**

choose my wallet or a third-party payment gateway and pay the approved extra-hours amount now

**Extra comments / Advising rules you MUST follow (E92)**

Wallet payment requires a sufficient balance; split payments are not required. The gateway is a sandbox, and the platform must not store card numbers, CVVs or gateway passwords. Apply the approved hours and courses only after successful payment.

**Sprint (F92)**

2

**Marks (G92)**

2

### Requirement 92

**Req. No. (A93)**

92

**Depends on (B93)**

89

**As a<br> [stakeholder] (C93)**

Advising Student

**I should be able to<br> [action] (D93)**

confirm that the approved extra-hours amount will be added to my next university installment

**Extra comments / Advising rules you MUST follow (E93)**

Confirmation creates an outstanding deferred charge linked to the next installment and immediately activates the approved hours and courses. The amount must not also be charged to the wallet or gateway.

**Sprint (F93)**

2

**Marks (G93)**

2

### Requirement 93

**Req. No. (A94)**

93

**Depends on (B94)**

90

**As a<br> [stakeholder] (C94)**

Advising Student

**I should be able to<br> [action] (D94)**

retry a failed or cancelled third-party gateway payment

**Sprint (F94)**

2

**Marks (G94)**

2

### Requirement 94

**Req. No. (A95)**

94

**Depends on (B95)**

90, 91

**As a<br> [stakeholder] (C95)**

Advising Student

**I should be able to<br> [action] (D95)**

view and download a payment receipt or deferred-payment confirmation

**Extra comments / Advising rules you MUST follow (E95)**

A paid receipt includes the payment method and transaction reference. A deferred-payment confirmation includes the related installment, amount due and confirmation date and must not be labelled as a paid receipt.

**Sprint (F95)**

2

**Marks (G95)**

2

### Requirement 95

**Req. No. (A96)**

95

**Depends on (B96)**

82

**As a<br> [stakeholder] (C96)**

Advising Student / Advisor / Coordinator

**I should be able to<br> [action] (D96)**

view the status and decision history of an extra-hours request

**Extra comments / Advising rules you MUST follow (E96)**

The history shows the Coordinator decision and whether the request is Awaiting Payment Choice, Paid, Deferred to Next Installment, Failed, Cancelled or Refunded.

**Sprint (F96)**

2

**Marks (G96)**

3

### Requirement 96

**Req. No. (A97)**

96

**Depends on (B97)**

90

**As a<br> [stakeholder] (C97)**

Advisor

**I should be able to<br> [action] (D97)**

withdraw an extra-hours request before Coordinator approval

**Extra comments / Advising rules you MUST follow (E97)**

An approved, rejected, paid or deferred request cannot be withdrawn. Approved requests use the cancellation or refund flow.

**Sprint (F97)**

2

**Marks (G97)**

2

### Requirement 97

**Req. No. (A98)**

97

**Depends on (B98)**

90

**As a<br> [stakeholder] (C98)**

Advising Student

**I should be able to<br> [action] (D98)**

view my extra-hours payment and deferred-charge history including each record's settlement option and status

**Sprint (F98)**

2

**Marks (G98)**

2

### Requirement 98

**Req. No. (A99)**

98

**Depends on (B99)**

90, 91

**As a<br> [stakeholder] (C99)**

Coordinator / Administrator

**I should be able to<br> [action] (D99)**

view a list of extra-hours financial records

**Extra comments / Advising rules you MUST follow (E99)**

Each record shows the student, request, amount, settlement option, transaction or deferred-charge reference, relevant date and status.

**Sprint (F99)**

2

**Marks (G99)**

2

### Requirement 99

**Req. No. (A100)**

99

**Depends on (B100)**

97

**As a<br> [stakeholder] (C100)**

Coordinator / Administrator

**I should be able to<br> [action] (D100)**

search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference

**Sprint (F100)**

2

**Marks (G100)**

4

### Requirement 100

**Req. No. (A101)**

100

**Depends on (B101)**

97

**As a<br> [stakeholder] (C101)**

Coordinator / Administrator

**I should be able to<br> [action] (D101)**

filter extra-hours financial records by date, settlement option and status

**Sprint (F101)**

2

**Marks (G101)**

4

### Requirement 101

**Req. No. (A102)**

101

**Depends on (B102)**

100

**As a<br> [stakeholder] (C102)**

Coordinator / Administrator

**I should be able to<br> [action] (D102)**

view and select an extra-hours financial record from the displayed search or filter results to open its details

**Sprint (F102)**

2

**Marks (G102)**

4

### Requirement 102

**Req. No. (A103)**

102

**Depends on (B103)**

100

**As a<br> [stakeholder] (C103)**

Coordinator / Administrator

**I should be able to<br> [action] (D103)**

refund a paid extra-hours charge or cancel an unpaid deferred charge for an eligible cancelled request

**Extra comments / Advising rules you MUST follow (E103)**

A paid amount is refunded to the student's wallet and cannot be refunded twice. An unpaid deferred charge is removed from the next installment without crediting the wallet. In both cases, revoke the related extra hours and unapplied schedule additions and retain the reversal history.

**Sprint (F103)**

2

**Marks (G103)**

4

### Requirement 103

**Req. No. (A104)**

103

**Depends on (B104)**

53

**As a<br> [stakeholder] (C104)**

Advisor

**I should be able to<br> [action] (D104)**

create a graduation plan and assign every remaining course to the next Winter, Spring or Summer term

**Extra comments / Advising rules you MUST follow (E104)**

Every remaining course must be assigned. Course offering seasons and prerequisite order must be respected. Each term must remain within the student's standard or separately approved credit-hour limit. An approved exit exam may replace the single failed course covered by that approval.

**Sprint (F104)**

2

**Marks (G104)**

2

### Requirement 104

**Req. No. (A105)**

104

**Depends on (B105)**

102

**As a<br> [stakeholder] (C105)**

Advisor

**I should be able to<br> [action] (D105)**

update a graduation plan that I created while it is still a draft

**Extra comments / Advising rules you MUST follow (E105)**

A submitted plan cannot be updated.

**Sprint (F105)**

2

**Marks (G105)**

2

### Requirement 105

**Req. No. (A106)**

105

**Depends on (B106)**

102

**As a<br> [stakeholder] (C106)**

Advisor

**I should be able to<br> [action] (D106)**

delete a graduation plan that I created while it is still a draft

**Extra comments / Advising rules you MUST follow (E106)**

A submitted plan cannot be deleted.

**Sprint (F106)**

2

**Marks (G106)**

2

### Requirement 106

**Req. No. (A107)**

106

**Depends on (B107)**

102

**As a<br> [stakeholder] (C107)**

Advisor

**I should be able to<br> [action] (D107)**

save an unfinished graduation plan as a private draft

**Extra comments / Advising rules you MUST follow (E107)**

A draft is visible only to the Advisor who created it. It is not visible to the Coordinator, student or other Advisors until submitted.

**Sprint (F107)**

2

**Marks (G107)**

2

### Requirement 107

**Req. No. (A108)**

107

**Depends on (B108)**

102

**As a<br> [stakeholder] (C108)**

Advisor

**I should be able to<br> [action] (D108)**

submit a finalized graduation plan

**Extra comments / Advising rules you MUST follow (E108)**

Submission is allowed only when every remaining course is assigned to the next Winter, Spring or Summer term, or when the only unassigned failed course has an approved exit-exam request. The submitted plan becomes read-only while awaiting the Coordinator's decision.

**Sprint (F108)**

2

**Marks (G108)**

2

### Requirement 108

**Req. No. (A109)**

108

**Depends on (B109)**

53

**As a<br> [stakeholder] (C109)**

Advisor

**I should be able to<br> [action] (D109)**

request an exit exam for an advising student who has exactly one remaining failed course that cannot be repeated before graduation

**Extra comments / Advising rules you MUST follow (E109)**

The request identifies the course and explains why it cannot be placed in the next Winter, Spring or Summer term, such as the course not being offered or no valid placement remaining.

**Sprint (F109)**

2

**Marks (G109)**

2

### Requirement 109

**Req. No. (A110)**

109

**Depends on (B110)**

107

**As a<br> [stakeholder] (C110)**

Coordinator

**I should be able to<br> [action] (D110)**

approve or reject an exit-exam request and provide a response note

**Extra comments / Advising rules you MUST follow (E110)**

Approval allows the course to be represented by an exit exam in the graduation plan. Rejection requires the Advisor to place the course in a valid term before submitting the plan.

**Sprint (F110)**

2

**Marks (G110)**

2

### Requirement 110

**Req. No. (A111)**

110

**Depends on (B111)**

106

**As a<br> [stakeholder] (C111)**

Advisor / Coordinator

**I should be able to<br> [action] (D111)**

view submitted graduation plans and their statuses

**Extra comments / Advising rules you MUST follow (E111)**

An Advisor sees plans they submitted. A Coordinator sees all submitted plans. Private drafts remain visible only to their creating Advisor.

**Sprint (F111)**

2

**Marks (G111)**

2

### Requirement 111

**Req. No. (A112)**

111

**Depends on (B112)**

109

**As a<br> [stakeholder] (C112)**

Coordinator

**I should be able to<br> [action] (D112)**

filter submitted graduation plans by status, Advisor and submission date

**Extra comments / Advising rules you MUST follow (E112)**

Private drafts are excluded because they are visible only to their creating Advisor.

**Sprint (F112)**

2

**Marks (G112)**

2

### Requirement 112

**Req. No. (A113)**

112

**Depends on (B113)**

109

**As a<br> [stakeholder] (C113)**

Coordinator

**I should be able to<br> [action] (D113)**

search submitted graduation plans using a student ID or Advisor's name or GUC email

**Sprint (F113)**

2

**Marks (G113)**

2

### Requirement 113

**Req. No. (A114)**

113

**Depends on (B114)**

109

**As a<br> [stakeholder] (C114)**

Coordinator

**I should be able to<br> [action] (D114)**

accept or reject a submitted graduation plan and provide a response note

**Extra comments / Advising rules you MUST follow (E114)**

Acceptance confirms that the student can complete the remaining graduation requirements within one year. Rejection returns the plan to its creating Advisor as a private draft that can be corrected and resubmitted.

**Sprint (F114)**

2

**Marks (G114)**

2

### Requirement 114

**Req. No. (A115)**

114

**Depends on (B115)**

112

**As a<br> [stakeholder] (C115)**

Advising Student

**I should be able to<br> [action] (D115)**

view my accepted graduation plan

**Extra comments / Advising rules you MUST follow (E115)**

The plan becomes visible to the student only after Coordinator acceptance.

**Sprint (F115)**

2

**Marks (G115)**

2

### Requirement 115

**Req. No. (A116)**

115

**Depends on (B116)**

30

**As a<br> [stakeholder] (C116)**

Advising Student

**I should be able to<br> [action] (D116)**

view the status and Coordinator response for an exit-exam request submitted for me

**Sprint (F116)**

2

**Marks (G116)**

2

### Requirement 116

**Req. No. (A117)**

116

**Depends on (B117)**

1

**As a<br> [stakeholder] (C117)**

Normal Student / Advising Student

**I should be able to<br> [action] (D117)**

connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule

**Extra comments / Advising rules you MUST follow (E117)**

Support at least one provider, such as Google Calendar or Microsoft Outlook Calendar. The platform must not request or store the calendar password. Create recurring events for the teaching period using the university timezone. Each event includes course code and name, slot type, time, room and instructor when available.

**Sprint (F117)**

2

**Marks (G117)**

4

### Requirement 117

**Req. No. (A118)**

117

**Depends on (B118)**

5

**As a<br> [stakeholder] (C118)**

Normal Student / Advising Student

**I should be able to<br> [action] (D118)**

receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions and exit-exam decisions

**Extra comments / Advising rules you MUST follow (E118)**

Only events relevant to the student's type and own requests are sent.

**Sprint (F118)**

2

**Marks (G118)**

4

### Requirement 118

**Req. No. (A119)**

118

**Depends on (B119)**

53

**As a<br> [stakeholder] (C119)**

Advising Student

**I should be able to<br> [action] (D119)**

receive a warning email after remaining on probation for two consecutive semesters

**Extra comments / Advising rules you MUST follow (E119)**

The email is sent to the student's GUC email after the second consecutive probation semester. It warns that if the student does not leave probation in the following semester, the student may be exposed to termination from the university.

**Sprint (F119)**

2

**Marks (G119)**

2

### Requirement 119

**Req. No. (A120)**

119

**Depends on (B120)**

5

**As a<br> [stakeholder] (C120)**

Advisor

**I should be able to<br> [action] (D120)**

receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request

**Sprint (F120)**

2

**Marks (G120)**

2

### Requirement 120

**Req. No. (A121)**

120

**Depends on (B121)**

5

**As a<br> [stakeholder] (C121)**

Coordinator

**I should be able to<br> [action] (D121)**

receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours or financial-reversal request requires action

**Sprint (F121)**

2

**Marks (G121)**

2

### Requirement 121

**Req. No. (A122)**

121

**Depends on (B122)**

6

**As a<br> [stakeholder] (C122)**

Advisor / Coordinator

**I should be able to<br> [action] (D122)**

receive reminders before the advising deadline for assigned schedules that remain open

**Sprint (F122)**

2

**Marks (G122)**

4

### Requirement 122

**Req. No. (A123)**

122

**Depends on (B123)**

1

**As a<br> [stakeholder] (C123)**

Coordinator

**I should be able to<br> [action] (D123)**

view a pending-work dashboard showing every student's workflow status, blocking step and requests awaiting action, grouped by student type, request type and Advisor

**Extra comments / Advising rules you MUST follow (E123)**

Statuses are system-derived from completed actions and cannot be manually overwritten by an Advisor. The dashboard includes open and completed normal-student group swaps and advising-student draft, review, change-request, approval, settlement and processing states.

**Sprint (F123)**

2

**Marks (G123)**

2

### Requirement 123

**Req. No. (A124)**

123

**Depends on (B124)**

1

**As a<br> [stakeholder] (C124)**

Coordinator / Administrator

**I should be able to<br> [action] (D124)**

view the automatically recorded history of schedule processing and reopening actions

**Extra comments / Advising rules you MUST follow (E124)**

The system records entries automatically. From a selected student's advising details, show that student's history; from the global history page, show all advising students. Each entry shows the student ID, action, schedule version, staff member's full name, GUC email and role, date and time, and reopening reason when applicable.

**Sprint (F124)**

2

**Marks (G124)**

2

### Requirement 124

**Req. No. (A125)**

124

**Depends on (B125)**

122

**As a<br> [stakeholder] (C125)**

Coordinator / Administrator

**I should be able to<br> [action] (D125)**

filter the schedule activity history by action type and date range

**Sprint (F125)**

2

**Marks (G125)**

4

### Requirement 125

**Req. No. (A126)**

125

**Depends on (B126)**

122

**As a<br> [stakeholder] (C126)**

Coordinator / Administrator

**I should be able to<br> [action] (D126)**

search the schedule activity history using a student ID or staff member's name or GUC email

**Sprint (F126)**

2

**Marks (G126)**

4

### Requirement 126

**Req. No. (A127)**

126

**Depends on (B127)**

122

**As a<br> [stakeholder] (C127)**

Coordinator / Administrator

**I should be able to<br> [action] (D127)**

export the displayed schedule activity history

**Sprint (F127)**

2

**Marks (G127)**

4

### Requirement 127

**Req. No. (A128)**

127

**Depends on (B128)**

99

**As a<br> [stakeholder] (C128)**

Coordinator / Administrator

**I should be able to<br> [action] (D128)**

export filtered extra-hours financial records

**Sprint (F128)**

2

**Marks (G128)**

4

### Requirement 128

**Req. No. (A129)**

128

**Depends on (B129)**

18

**As a<br> [stakeholder] (C129)**

Administrator

**I should be able to<br> [action] (D129)**

import multiple course records into the course catalogue from a CSV file

**Extra comments / Advising rules you MUST follow (E129)**

The CSV includes course code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Before importing, the system validates the required columns and values and shows row-level errors. New course codes are created and existing course codes are updated without creating duplicates. If any row is invalid, no rows are imported until the file is corrected.

**Sprint (F129)**

1

**Marks (G129)**

2

### Source row 130

**Sprint (F130)**

Total

**Marks (G130)**

=SUM(G2:G129)

Stored formula result: 341

## Non-functional Requirements

### Source row 1

**B (B1)**

NOTE: UI AND UX GRADING WILL BE SUBJECTIVE (BASED ON OPINION OF ASSIGNED PRODUCT MANAGER)

### Source row 2

**B (B2)**

UX

**C (C2)**

Sprint #

**D (D2)**

Out of

**E (E2)**

Comments

### Source row 3

**A (A3)**

1

**B (B3)**

Information Architecture

**C (C3)**

3

**D (D3)**

20

**E (E3)**

Information layout on pages are divided properly, not a lot of whitepaces, no random buttons, menus are created correctly

### Source row 4

**A (A4)**

2

**B (B4)**

Feedback and Responsiveness

**C (C4)**

3

**D (D4)**

5

### Source row 5

**A (A5)**

3

**B (B5)**

Navigation is Reversible

**C (C5)**

3

**D (D5)**

5

**E (E5)**

DO NOT rely on the back button of the browser! 1 mark pre non-revisrsible page

### Source row 6

**A (A6)**

4

**B (B6)**

Learnability

**C (C6)**

3

**D (D6)**

5

### Source row 7

**A (A7)**

5

**B (B7)**

Visibility

**C (C7)**

3

**D (D7)**

5

### Source row 8

**A (A8)**

6

**B (B8)**

Efficiency

**C (C8)**

3

**D (D8)**

5

### Source row 9

**A (A9)**

7

**B (B9)**

Design for errors

**C (C9)**

3

**D (D9)**

10

### Source row 10

**A (A10)**

8

**B (B10)**

Satisfaction

**C (C10)**

3

**D (D10)**

5

### Source row 11

**D (D11)**

60

### Source row 13

**B (B13)**

UI

**C (C13)**

Sprint #

**D (D13)**

Out of

**E (E13)**

Comments

### Source row 14

**A (A14)**

1

**B (B14)**

UI elements

**C (C14)**

3

**D (D14)**

10

**E (E14)**

Menus, buttons, tables, etc.. are symmetric and consistent

### Source row 15

**A (A15)**

2

**B (B15)**

UI looks professional

**C (C15)**

3

**D (D15)**

10

### Source row 16

**D (D16)**

20

### Source row 20

**B (B20)**

Smooth app flow (all past requirements are working)

**C (C20)**

3

**D (D20)**

20

**E (E20)**

A max of 20 marks can be lost if any requirements completed in previous sprint but are no longer working. 1 mark per not working requirement.

### Source row 24

**B (B24)**

Total

**D (D24)**

100

## MET and DMET Curriculum

### Source row 1

**A (A1)**

Note that 2 hours = 1 lecture or 1 tutorial or 1 lab. E.g. MATH 103 has 4 lecture hours and 4 tutorial hours which means it has 2 lectures and 2 tutorials.<br> The 8th semester is by default for the bachelor projects for non-Advising students.

### Source row 2

**A (A2)**

1st Semester

### Source row 3

**A (A3)**

Course Code

**C (C3)**

Course Title

**D (D3)**

Lecture Hours

**E (E3)**

Tutorial Hours

**F (F3)**

Lab Hours

**G (G3)**

Total Hours

**H (H3)**

Prerequisite 1

**I (I3)**

Prerequisite 2

**J (J3)**

Prerequisite 3

### Source row 4

**A (A4)**

CSEN

**B (B4)**

102

**C (C4)**

Introduction to Computer Science

**D (D4)**

2

**E (E4)**

2

**F (F4)**

2

**G (G4)**

6

**H (H4)**

X

**I (I4)**

X

**J (J4)**

X

### Source row 5

**A (A5)**

MATH

**B (B5)**

103

**C (C5)**

Maths

**D (D5)**

4

**E (E5)**

4

**F (F5)**

0

**G (G5)**

8

**H (H5)**

X

**I (I5)**

X

**J (J5)**

X

### Source row 6

**A (A6)**

CHEMp

**B (B6)**

102

**C (C6)**

Chemistry

**D (D6)**

0

**E (E6)**

0

**F (F6)**

2

**G (G6)**

2

**H (H6)**

X

**I (I6)**

X

**J (J6)**

X

### Source row 7

**A (A7)**

CHEMt

**B (B7)**

102

**C (C7)**

Chemistry

**D (D7)**

2

**E (E7)**

2

**F (F7)**

0

**G (G7)**

4

**H (H7)**

X

**I (I7)**

X

**J (J7)**

X

### Source row 8

**A (A8)**

PHYS

**B (B8)**

101

**C (C8)**

Physics

**D (D8)**

3

**E (E8)**

2

**F (F8)**

0

**G (G8)**

5

**H (H8)**

X

**I (I8)**

X

**J (J8)**

X

### Source row 9

**A (A9)**

EDPT

**B (B9)**

201

**C (C9)**

Production Technology

**D (D9)**

1

**E (E9)**

2

**F (F9)**

0

**G (G9)**

3

**H (H9)**

X

**I (I9)**

X

**J (J9)**

X

### Source row 12

**A (A12)**

2nd Semester

### Source row 13

**A (A13)**

Course Code

**C (C13)**

Course

**D (D13)**

Lecture Hours

**E (E13)**

Tutorial Hours

**F (F13)**

Lab Hours

**G (G13)**

Total Hours

**H (H13)**

Prerequisite 1

**I (I13)**

Prerequisite 2

**J (J13)**

Prerequisite 3

### Source row 14

**A (A14)**

MATH

**B (B14)**

203

**C (C14)**

Mathematics I

**D (D14)**

4

**E (E14)**

4

**F (F14)**

0

**G (G14)**

8

**H (H14)**

MATH 103

**I (I14)**

X

**J (J14)**

X

### Source row 15

**A (A15)**

PHYS

**B (B15)**

202

**C (C15)**

Physics II

**D (D15)**

3

**E (E15)**

2

**F (F15)**

0

**G (G15)**

5

**H (H15)**

PHYS 101

**I (I15)**

X

**J (J15)**

X

### Source row 16

**A (A16)**

CSEN

**B (B16)**

202

**C (C16)**

Introduction to Computer Programming

**D (D16)**

2

**E (E16)**

2

**F (F16)**

2

**G (G16)**

6

**H (H16)**

CSEN 102

**I (I16)**

X

**J (J16)**

X

### Source row 17

**A (A17)**

ENGD

**B (B17)**

301

**C (C17)**

Engineering Drawing &amp; Design

**D (D17)**

1

**E (E17)**

2

**F (F17)**

0

**G (G17)**

3

**H (H17)**

X

**I (I17)**

X

**J (J17)**

X

### Source row 18

**A (A18)**

ELCT

**B (B18)**

201

**C (C18)**

Digital Logic Design

**D (D18)**

2

**E (E18)**

2

**F (F18)**

0

**G (G18)**

4

**H (H18)**

X

**I (I18)**

X

**J (J18)**

X

### Source row 21

**A (A21)**

3rd Semester

### Source row 22

**A (A22)**

Course Code

**C (C22)**

Course

**D (D22)**

Lecture Hours

**E (E22)**

Tutorial Hours

**F (F22)**

Lab Hours

**G (G22)**

Total Hours

**H (H22)**

Prerequisite 1

**I (I22)**

Prerequisite 2

**J (J22)**

Prerequisite 3

### Source row 23

**A (A23)**

MATH

**B (B23)**

301

**C (C23)**

Mathematics III

**D (D23)**

4

**E (E23)**

4

**F (F23)**

0

**G (G23)**

=sum(D23:F23)

Stored formula result: 8

**H (H23)**

MATH 103

**I (I23)**

MATH 203

**J (J23)**

X

### Source row 24

**A (A24)**

PHYSp

**B (B24)**

301

**C (C24)**

Physics III (p)

**D (D24)**

0

**E (E24)**

0

**F (F24)**

2

**G (G24)**

=sum(D24:F24)

Stored formula result: 2

**H (H24)**

X

**I (I24)**

X

**J (J24)**

X

### Source row 25

**A (A25)**

PHYSt

**B (B25)**

301

**C (C25)**

Physics III (t)

**D (D25)**

3

**E (E25)**

2

**F (F25)**

0

**G (G25)**

=sum(D25:F25)

Stored formula result: 5

**H (H25)**

PHYS 101

**I (I25)**

PHYS 202

**J (J25)**

X

### Source row 26

**A (A26)**

ELCT

**B (B26)**

301

**C (C26)**

Electric Circuits I

**D (D26)**

2

**E (E26)**

2

**F (F26)**

2

**G (G26)**

=sum(D26:F26)

Stored formula result: 6

**H (H26)**

X

**I (I26)**

X

**J (J26)**

X

### Source row 27

**A (A27)**

CSEN

**B (B27)**

301

**C (C27)**

Data Structures and Algorithms

**D (D27)**

2

**E (E27)**

2

**F (F27)**

2

**G (G27)**

=sum(D27:F27)

Stored formula result: 6

**H (H27)**

CSEN 102

**I (I27)**

CSEN 202

**J (J27)**

X

### Source row 30

**A (A30)**

4th Semester

### Source row 31

**A (A31)**

Course Code

**C (C31)**

Course

**D (D31)**

Lecture Hours

**E (E31)**

Tutorial Hours

**F (F31)**

Lab Hours

**G (G31)**

Total Hours

**H (H31)**

Prerequisite 1

**I (I31)**

Prerequisite 2

**J (J31)**

Prerequisite 3

### Source row 32

**A (A32)**

MATH

**B (B32)**

401

**C (C32)**

Mathematics IV Probability and Statistics

**D (D32)**

2

**E (E32)**

2

**F (F32)**

0

**G (G32)**

=sum(D32:F32)

Stored formula result: 4

**H (H32)**

MATH 103

**I (I32)**

MATH 203

**J (J32)**

MATH 301

### Source row 33

**A (A33)**

CSEN

**B (B33)**

403

**C (C33)**

Concepts of Programming Languages

**D (D33)**

2

**E (E33)**

2

**F (F33)**

0

**G (G33)**

=sum(D33:F33)

Stored formula result: 4

**H (H33)**

CSEN 202

**I (I33)**

X

**J (J33)**

X

### Source row 34

**A (A34)**

CSIS

**B (B34)**

402

**C (C34)**

Computer Organization and System Programming

**D (D34)**

2

**E (E34)**

2

**F (F34)**

0

**G (G34)**

=sum(D34:F34)

Stored formula result: 4

**H (H34)**

ELCT 201

**I (I34)**

X

**J (J34)**

X

### Source row 35

**A (A35)**

CSEN

**B (B35)**

401

**C (C35)**

Computer Programming Lab

**D (D35)**

2

**E (E35)**

0

**F (F35)**

2

**G (G35)**

=sum(D35:F35)

Stored formula result: 4

**H (H35)**

CSEN 202

**I (I35)**

CSEN 301

**J (J35)**

X

### Source row 36

**A (A36)**

ELCT

**B (B36)**

401

**C (C36)**

Electric Circuits II

**D (D36)**

2

**E (E36)**

2

**F (F36)**

2

**G (G36)**

=sum(D36:F36)

Stored formula result: 6

**H (H36)**

ELCT 301

**I (I36)**

X

**J (J36)**

X

### Source row 37

**A (A37)**

COMM

**B (B37)**

401

**C (C37)**

Signal and System Theory

**D (D37)**

2

**E (E37)**

2

**F (F37)**

2

**G (G37)**

=sum(D37:F37)

Stored formula result: 6

**H (H37)**

MATH 103

**I (I37)**

X

**J (J37)**

X

### Source row 40

**A (A40)**

5th Semester

### Source row 41

**A (A41)**

Course Code

**C (C41)**

Course

**D (D41)**

Lecture Hours

**E (E41)**

Tutorial Hours

**F (F41)**

Lab Hours

**G (G41)**

Total Hours

**H (H41)**

Prerequisite 1

**I (I41)**

Prerequisite 2

**J (J41)**

Prerequisite 3

### Source row 42

**A (A42)**

MATH

**B (B42)**

501

**C (C42)**

Mathematics V (Discrete Math)

**D (D42)**

2

**E (E42)**

2

**F (F42)**

0

**G (G42)**

=sum(D42:F42)

Stored formula result: 4

**H (H42)**

X

**I (I42)**

X

**J (J42)**

X

### Source row 43

**A (A43)**

DMET

**B (B43)**

501

**C (C43)**

Introduction to Media Engineering

**D (D43)**

2

**E (E43)**

2

**F (F43)**

0

**G (G43)**

=sum(D43:F43)

Stored formula result: 4

**H (H43)**

CSEN 202

**I (I43)**

X

**J (J43)**

X

### Source row 44

**A (A44)**

CSEN

**B (B44)**

501

**C (C44)**

Data Base I

**D (D44)**

2

**E (E44)**

2

**F (F44)**

2

**G (G44)**

=sum(D44:F44)

Stored formula result: 6

**H (H44)**

X

**I (I44)**

X

**J (J44)**

X

### Source row 45

**A (A45)**

CSEN

**B (B45)**

503

**C (C45)**

Introduction to Communication Networks

**D (D45)**

2

**E (E45)**

2

**F (F45)**

0

**G (G45)**

=sum(D45:F45)

Stored formula result: 4

**H (H45)**

CSEN 301

**I (I45)**

X

**J (J45)**

X

### Source row 46

**A (A46)**

CSEN

**B (B46)**

605

**C (C46)**

Digital System Design

**D (D46)**

2

**E (E46)**

2

**F (F46)**

0

**G (G46)**

=sum(D46:F46)

Stored formula result: 4

**H (H46)**

X

**I (I46)**

X

**J (J46)**

X

### Source row 47

**C (C47)**

For CSEN Major:

### Source row 48

**A (A48)**

CSEN

**B (B48)**

502

**C (C48)**

Theory of Computation

**D (D48)**

4

**E (E48)**

2

**F (F48)**

0

**G (G48)**

=sum(D48:F48)

Stored formula result: 6

**H (H48)**

CSEN 202

**I (I48)**

X

**J (J48)**

X

### Source row 49

**C (C49)**

For DMET Major:

### Source row 50

**A (A50)**

DMET

**B (B50)**

502

**C (C50)**

Computer Graphics

**D (D50)**

2

**E (E50)**

2

**F (F50)**

2

**G (G50)**

=sum(D50:F50)

Stored formula result: 0

**H (H50)**

CSEN 202

**I (I50)**

CSEN 301

**J (J50)**

X

### Source row 53

**A (A53)**

6th Semester

### Source row 54

**A (A54)**

Course Code

**C (C54)**

Course

**D (D54)**

Lecture Hours

**E (E54)**

Tutorial Hours

**F (F54)**

Lab Hours

**G (G54)**

Total Hours

**H (H54)**

Prerequisite 1

**I (I54)**

Prerequisite 2

**J (J54)**

Prerequisite 3

### Source row 55

**A (A55)**

CSEN

**B (B55)**

601

**C (C55)**

Computer System Architecture

**D (D55)**

2

**E (E55)**

2

**F (F55)**

2

**G (G55)**

=sum(D55:F55)

Stored formula result: 6

**H (H55)**

ELCT 201

**I (I55)**

CSIS 402

**J (J55)**

X

### Source row 56

**A (A56)**

CSEN

**B (B56)**

602

**C (C56)**

Operating Systems

**D (D56)**

2

**E (E56)**

2

**F (F56)**

0

**G (G56)**

=sum(D56:F56)

Stored formula result: 4

**H (H56)**

CSEN 301

**I (I56)**

X

**J (J56)**

X

### Source row 57

**A (A57)**

MNGT

**B (B57)**

601

**C (C57)**

Introduction to Management

**D (D57)**

2

**E (E57)**

0

**F (F57)**

0

**G (G57)**

=sum(D57:F57)

Stored formula result: 2

**H (H57)**

X

**I (I57)**

X

**J (J57)**

X

### Source row 58

**A (A58)**

DMET

**B (B58)**

602

**C (C58)**

Network and Media lab

**D (D58)**

2

**E (E58)**

0

**F (F58)**

2

**G (G58)**

=sum(D58:F58)

Stored formula result: 4

**H (H58)**

CSEN 503

**I (I58)**

X

**J (J58)**

X

### Source row 59

**C (C59)**

For CSEN Major:

### Source row 60

**A (A60)**

CSEN

**B (B60)**

603

**C (C60)**

Software Engineering

**D (D60)**

2

**E (E60)**

0

**F (F60)**

2

**G (G60)**

=sum(D60:F60)

Stored formula result: 4

**H (H60)**

X

**I (I60)**

X

**J (J60)**

X

### Source row 61

**A (A61)**

CSEN

**B (B61)**

604

**C (C61)**

Data Bases II

**D (D61)**

2

**E (E61)**

0

**F (F61)**

2

**G (G61)**

=sum(D61:F61)

Stored formula result: 4

**H (H61)**

CSEN 501

**I (I61)**

X

**J (J61)**

X

### Source row 62

**C (C62)**

For DMET Major:

### Source row 63

**A (A63)**

DMET

**B (B63)**

601

**C (C63)**

Web Technologies and Usability

**D (D63)**

2

**E (E63)**

0

**F (F63)**

2

**G (G63)**

=sum(D63:F63)

Stored formula result: 4

**H (H63)**

CSEN 202

**I (I63)**

X

**J (J63)**

X

### Source row 64

**A (A64)**

DMET

**B (B64)**

603

**C (C64)**

Digital Signal Processing

**D (D64)**

2

**E (E64)**

2

**F (F64)**

0

**G (G64)**

=sum(D64:F64)

Stored formula result: 4

**H (H64)**

COMM 401

**I (I64)**

X

**J (J64)**

X

### Source row 68

**A (A68)**

7th Semester

### Source row 69

**A (A69)**

Course Code

**C (C69)**

Course

**D (D69)**

Lecture Hours

**E (E69)**

Tutorial Hours

**F (F69)**

Lab Hours

**G (G69)**

Total Hours

**H (H69)**

Prerequisite 1

**I (I69)**

Prerequisite 2

**J (J69)**

Prerequisite 3

### Source row 70

**A (A70)**

CSEN

**B (B70)**

701

**C (C70)**

Embedded System Architecture

**D (D70)**

3

**E (E70)**

2

**F (F70)**

0

**G (G70)**

=SUM(D70:F70)

Stored formula result: 5

**H (H70)**

X

**I (I70)**

X

**J (J70)**

X

### Source row 71

**C (C71)**

For CSEN Major:

### Source row 72

**A (A72)**

DMET

**B (B72)**

502

**C (C72)**

Computer Graphics

**D (D72)**

2

**E (E72)**

2

**F (F72)**

2

**G (G72)**

=SUM(D72:F72)

Stored formula result: 6

**H (H72)**

CSEN 202

**I (I72)**

CSEN 301

**J (J72)**

X

### Source row 73

**A (A73)**

CSEN

**B (B73)**

703

**C (C73)**

Analysis and Design of Algorithms

**D (D73)**

2

**E (E73)**

2

**F (F73)**

0

**G (G73)**

=SUM(D73:F73)

Stored formula result: 4

**H (H73)**

X

**I (I73)**

X

**J (J73)**

X

### Source row 74

**A (A74)**

CSEN

**B (B74)**

702

**C (C74)**

Microprocessors

**D (D74)**

3

**E (E74)**

2

**F (F74)**

0

**G (G74)**

=SUM(D74:F74)

Stored formula result: 5

**H (H74)**

CSEN 601

**I (I74)**

X

**J (J74)**

X

### Source row 75

**A (A75)**

CSEN

**B (B75)**

704

**C (C75)**

Advanced Computer Lab

**D (D75)**

0

**E (E75)**

0

**F (F75)**

4

**G (G75)**

=SUM(D75:F75)

Stored formula result: 4

**H (H75)**

X

**I (I75)**

X

**J (J75)**

X

### Source row 76

**C (C76)**

For DMET Major

### Source row 77

**A (A77)**

DMET

**B (B77)**

702

**C (C77)**

Visualization and Animation

**D (D77)**

3

**E (E77)**

2

**F (F77)**

2

**G (G77)**

=SUM(D77:F77)

Stored formula result: 7

**H (H77)**

CSEN 202

**I (I77)**

CSEN 301

**J (J77)**

DMET 502

### Source row 78

**A (A78)**

DMET

**B (B78)**

703

**C (C78)**

Video and Audio Technology

**D (D78)**

2

**E (E78)**

2

**F (F78)**

0

**G (G78)**

=SUM(D78:F78)

Stored formula result: 4

**H (H78)**

DMET603

**I (I78)**

X

**J (J78)**

X

### Source row 79

**A (A79)**

DMET

**B (B79)**

704

**C (C79)**

Multimedia &amp; Networking

**D (D79)**

2

**E (E79)**

2

**F (F79)**

0

**G (G79)**

=SUM(D79:F79)

Stored formula result: 4

**H (H79)**

CSEN 503

**I (I79)**

X

**J (J79)**

X

### Source row 80

**A (A80)**

DMET

**B (B80)**

706

**C (C80)**

Advanced Media Lab

**D (D80)**

0

**E (E80)**

0

**F (F80)**

4

**G (G80)**

=SUM(D80:F80)

Stored formula result: 4

**H (H80)**

X

**I (I80)**

X

**J (J80)**

X

### Source row 84

**A (A84)**

9th Semester

### Source row 85

**A (A85)**

Course Code

**C (C85)**

Course

**D (D85)**

Lecture Hours

**E (E85)**

Tutorial Hours

**F (F85)**

Lab Hours

**G (G85)**

Total Hours

**H (H85)**

Prerequisite 1

**I (I85)**

Prerequisite 2

**J (J85)**

Prerequisite 3

### Source row 86

**A (A86)**

DMET

**B (B86)**

901

**C (C86)**

Computer Vision

**D (D86)**

2

**E (E86)**

2

**F (F86)**

0

**G (G86)**

=SUM(D86:F86)

Stored formula result: 4

**H (H86)**

DMET 502

**I (I86)**

X

**J (J86)**

X

### Source row 87

**C (C87)**

For CSEN Major:

### Source row 88

**A (A88)**

CSEN

**B (B88)**

901

**C (C88)**

Artificial Intelligence

**D (D88)**

2

**E (E88)**

2

**F (F88)**

0

**G (G88)**

=SUM(D88:F88)

Stored formula result: 4

**H (H88)**

CSEN 301

**I (I88)**

X

**J (J88)**

X

### Source row 89

**A (A89)**

CSEN

**B (B89)**

903

**C (C89)**

Advanced Computer Lab

**D (D89)**

0

**E (E89)**

0

**F (F89)**

4

**G (G89)**

=SUM(D89:F89)

Stored formula result: 4

**H (H89)**

X

**I (I89)**

X

**J (J89)**

X

### Source row 90

**A (A90)**

CSEN/ DMET

**B (B90)**

xxxx

**C (C90)**

Elective I

**D (D90)**

2

**E (E90)**

2

**F (F90)**

0

**G (G90)**

=SUM(D90:F90)

Stored formula result: 4

**H (H90)**

X

**I (I90)**

X

**J (J90)**

X

### Source row 91

**A (A91)**

CSEN/ DMET

**B (B91)**

xxxx

**C (C91)**

Elective II

**D (D91)**

2

**E (E91)**

2

**F (F91)**

0

**G (G91)**

=SUM(D91:F91)

Stored formula result: 4

**H (H91)**

X

**I (I91)**

X

**J (J91)**

X

### Source row 92

**C (C92)**

For DMET Major

### Source row 93

**A (A93)**

DMET

**B (B93)**

902

**C (C93)**

Advanced Video Processing

**D (D93)**

2

**E (E93)**

2

**F (F93)**

0

**G (G93)**

=SUM(D93:F93)

Stored formula result: 4

**H (H93)**

DMET 603

**I (I93)**

DMET 703

**J (J93)**

X

### Source row 94

**A (A94)**

DMET

**B (B94)**

904

**C (C94)**

Advanced Media Lab

**D (D94)**

0

**E (E94)**

0

**F (F94)**

4

**G (G94)**

=SUM(D94:F94)

Stored formula result: 4

**H (H94)**

X

**I (I94)**

X

**J (J94)**

X

### Source row 95

**A (A95)**

CSEN/ DMET

**B (B95)**

xxxx

**C (C95)**

Elective I

**D (D95)**

2

**E (E95)**

2

**F (F95)**

0

**G (G95)**

=SUM(D95:F95)

Stored formula result: 4

**H (H95)**

X

**I (I95)**

X

**J (J95)**

X

### Source row 96

**A (A96)**

CSEN/ DMET

**B (B96)**

xxxx

**C (C96)**

Elective II

**D (D96)**

2

**E (E96)**

2

**F (F96)**

0

**G (G96)**

=SUM(D96:F96)

Stored formula result: 4

**H (H96)**

X

**I (I96)**

X

**J (J96)**

X

### Source row 100

**A (A100)**

10th Semester

### Source row 101

**A (A101)**

Course Code

**C (C101)**

Course

**D (D101)**

Lecture Hours

**E (E101)**

Tutorial Hours

**F (F101)**

Lab Hours

**G (G101)**

Total Hours

**H (H101)**

Prerequisite 1

**I (I101)**

Prerequisite 2

**J (J101)**

Prerequisite 3

### Source row 102

**A (A102)**

HUMA

**B (B102)**

1001

**C (C102)**

Project Management

**D (D102)**

2

**E (E102)**

2

**F (F102)**

0

**G (G102)**

=SUM(D102:F102)

Stored formula result: 4

**H (H102)**

X

**I (I102)**

X

**J (J102)**

X

### Source row 103

**A (A103)**

CSEN/ DMET

**B (B103)**

xxxx

**C (C103)**

Seminar

**D (D103)**

2

**E (E103)**

0

**F (F103)**

0

**G (G103)**

=SUM(D103:F103)

Stored formula result: 2

**H (H103)**

X

**I (I103)**

X

**J (J103)**

X

### Source row 104

**C (C104)**

For CSEN Major:

### Source row 105

**A (A105)**

CSEN

**B (B105)**

1001

**C (C105)**

Computer and Network Security

**D (D105)**

2

**E (E105)**

2

**F (F105)**

0

**G (G105)**

=SUM(D105:F105)

Stored formula result: 4

**H (H105)**

X

**I (I105)**

X

**J (J105)**

X

### Source row 106

**A (A106)**

CSEN

**B (B106)**

1002

**C (C106)**

Advanced Computer Lab

**D (D106)**

0

**E (E106)**

0

**F (F106)**

4

**G (G106)**

=SUM(D106:F106)

Stored formula result: 4

**H (H106)**

X

**I (I106)**

X

**J (J106)**

X

### Source row 107

**A (A107)**

CSEN

**B (B107)**

1003

**C (C107)**

Compiler

**D (D107)**

2

**E (E107)**

2

**F (F107)**

0

**G (G107)**

=SUM(D107:F107)

Stored formula result: 4

**H (H107)**

CSEN 502

**I (I107)**

X

**J (J107)**

X

### Source row 108

**A (A108)**

DMET/ CSEN

**B (B108)**

xxxx

**C (C108)**

Elective I

**D (D108)**

2

**E (E108)**

2

**F (F108)**

0

**G (G108)**

=SUM(D108:F108)

Stored formula result: 4

**H (H108)**

X

**I (I108)**

X

**J (J108)**

X

### Source row 109

**A (A109)**

DMET/ CSEN

**B (B109)**

xxxx

**C (C109)**

Elective II

**D (D109)**

2

**E (E109)**

2

**F (F109)**

0

**G (G109)**

=SUM(D109:F109)

Stored formula result: 4

**H (H109)**

X

**I (I109)**

X

**J (J109)**

X

### Source row 110

**C (C110)**

For DMET Major

### Source row 111

**A (A111)**

DMET

**B (B111)**

1001

**C (C111)**

Image Processing

**D (D111)**

2

**E (E111)**

2

**F (F111)**

0

**G (G111)**

=SUM(D111:F111)

Stored formula result: 4

**H (H111)**

DMET 603

**I (I111)**

X

**J (J111)**

X

### Source row 112

**A (A112)**

DMET

**B (B112)**

1002

**C (C112)**

Advanced Media Lab

**D (D112)**

0

**E (E112)**

0

**F (F112)**

4

**G (G112)**

=SUM(D112:F112)

Stored formula result: 4

**H (H112)**

X

**I (I112)**

X

**J (J112)**

X

### Source row 113

**A (A113)**

DMET

**B (B113)**

1003

**C (C113)**

Audio and Acoustics

**D (D113)**

2

**E (E113)**

2

**F (F113)**

0

**G (G113)**

=SUM(D113:F113)

Stored formula result: 4

**H (H113)**

DMET 603

**I (I113)**

COMM 401

**J (J113)**

X

### Source row 114

**A (A114)**

DMET/ CSEN

**B (B114)**

xxxx

**C (C114)**

Elective I

**D (D114)**

2

**E (E114)**

2

**F (F114)**

0

**G (G114)**

=SUM(D114:F114)

Stored formula result: 4

**H (H114)**

X

**I (I114)**

X

**J (J114)**

X

### Source row 115

**A (A115)**

DMET/ CSEN

**B (B115)**

xxxx

**C (C115)**

Elective II

**D (D115)**

2

**E (E115)**

2

**F (F115)**

0

**G (G115)**

=SUM(D115:F115)

Stored formula result: 4

**H (H115)**

X

**I (I115)**

X

**J (J115)**

X

### Source row 118

**A (A118)**

English courses (usually assigned from semesters 1-4)

### Source row 119

**A (A119)**

AS

**B (B119)**

102

**C (C119)**

English for Academic Pruposes

**D (D119)**

2 Hours

### Source row 120

**A (A120)**

SM

**B (B120)**

101

**C (C120)**

Scientific Methods

**D (D120)**

2 Hours

### Source row 121

**A (A121)**

CPS

**B (B121)**

402

**C (C121)**

Communication and Presentation Skills

**D (D121)**

2 Hours

### Source row 122

**A (A122)**

RPW

**B (B122)**

401

**C (C122)**

Research Paper Writing

**D (D122)**

2 Hours

### Source row 124

**A (A124)**

German courses (usually assigned from semesters 1-4)

### Source row 125

**A (A125)**

DE

**B (B125)**

101

**C (C125)**

German 1

**D (D125)**

4 Hours

### Source row 126

**A (A126)**

DE

**B (B126)**

202

**C (C126)**

German 2

**D (D126)**

4 Hours

### Source row 127

**A (A127)**

DE

**B (B127)**

303

**C (C127)**

German 3

**D (D127)**

4 Hours

### Source row 128

**A (A128)**

DE

**B (B128)**

404

**C (C128)**

German 4

**D (D128)**

4 Hours

## Evaluation DB

### Source row 1

**A (A1)**

Before coming to the any of the evaluations make sure you have your MongoDB already populated with:

### Source row 3

**A (A3)**

- 10 existing advising students including their: student ID, full name, GPA, faculty (MET), major (CS or DMET), academic standing (Probation or Good Academic Standing), study group (1st, 2nd, 3rd, 4th semester, etc..), enrollment status (active/inactive)

### Source row 4

**A (A4)**

- All CS and DMET courses

### Source row 5

**A (A5)**

- 10 existing electives

### Source row 6

**A (A6)**

- 5 existing advisors

### Source row 7

**A (A7)**

- 1 existing coordinator

### Source row 8

**A (A8)**

- 1 existing administrator
