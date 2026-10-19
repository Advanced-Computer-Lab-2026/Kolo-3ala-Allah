import { useState, useMemo, useEffect, type FormEvent } from "react";
import { Link } from "react-router";
import { useAccount } from "../accounts/session";
import {
  useEligibleSwapRequests,
  useMySwapRequests,
  useSwapDestinations,
  useSubmitSwapRequest,
  useWithdrawSwapRequest,
  type EligibleSwapRequestView,
  type MySwapRequestView,
} from "../../shared/api/requests";
import { useScheduleStudents } from "../../shared/api/schedules";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import {
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { DestinationGroupCard } from "./components/DestinationGroupCard";
import { humanize, formatInstant } from "../../shared/ui/labels";
import { calendarDays } from "../schedules/calendar";

const requestStatusStyles: Record<MySwapRequestView["status"], string> = {
  Open: "border-amber-200 bg-amber-50 text-amber-800",
  Completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-700",
  Expired: "border-rose-200 bg-rose-50 text-rose-800",
};

type DisplayGroupDetails = MySwapRequestView["currentGroup"] & {
  assignments?: EligibleSwapRequestView["currentGroup"]["assignments"];
};

function SwapRequestGroupDetails({ title, group }: { title: string; group: DisplayGroupDetails }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/90 bg-white/65 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-wider text-muted uppercase">{title}</p>
          <h3 className="mt-1 text-sm font-bold text-ink">Group {group.groupNumber}</h3>
          <p className="mt-0.5 text-xs text-muted">
            {group.major ?? "Major unavailable"} · Semester {group.semester ?? "—"} ·{" "}
            {group.sessions.length} weekly sessions
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {group.courseCodes.map((code) => (
          <span
            key={code}
            className="rounded-md border border-black/10 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-ink"
          >
            {code}
          </span>
        ))}
        {group.courseCodes.length === 0 && (
          <span className="text-xs text-muted">Course details unavailable.</span>
        )}
      </div>

      {group.assignments && group.assignments.length > 0 && (
        <div className="mt-3 border-t border-black/5 pt-3">
          <p className="text-xs font-semibold text-ink">Assigned slots</p>
          <ul className="mt-1 space-y-1 text-xs text-muted">
            {group.assignments.map((assignment) => (
              <li key={assignment.courseCode}>
                <span className="font-semibold text-ink">{assignment.courseCode}:</span>{" "}
                {assignment.slotIds.length > 0 ? assignment.slotIds.join(", ") : "No slot IDs"}
              </li>
            ))}
          </ul>
        </div>
      )}

      {group.sessions.length > 0 && (
        <details className="mt-3 border-t border-black/5 pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-secondary">
            View weekly schedule
          </summary>
          <ul className="mt-2 space-y-1.5 text-xs text-muted">
            {group.sessions.map((session) => (
              <li key={`${session.id}-${session.day}-${session.startTime}`}>
                {calendarDays.find((day) => day.day === session.day)?.name ?? "Day"} ·{" "}
                {session.startTime}–{session.endTime} · {session.courseName} · {session.room}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function RequestsPage() {
  const account = useAccount();
  const role = account.data?.role ?? "";
  const isNormalStudent = role === "normal-student";
  const isStaff = role === "coordinator" || role === "administrator";
  const isAdvisingStudent = role === "advising-student";
  const eligibleSwapRequestsQuery = useEligibleSwapRequests(isNormalStudent);
  const mySwapRequestsQuery = useMySwapRequests(isNormalStudent);
  const withdrawSwapRequest = useWithdrawSwapRequest();

  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  const studentsQuery = useScheduleStudents(isStaff);
  const normalStudents = useMemo(() => {
    return (studentsQuery.data ?? []).filter((s) => s.studentType === "normal-student");
  }, [studentsQuery.data]);

  const targetStudentId = isStaff ? selectedStudentId || null : null;
  const swapDestinationsQuery = useSwapDestinations(
    targetStudentId,
    isNormalStudent || (isStaff && Boolean(targetStudentId)),
  );

  const data = swapDestinationsQuery.data;
  const destinationGroups = useMemo(() => data?.destinationGroups ?? [], [data?.destinationGroups]);
  const [selectedGroupNumbers, setSelectedGroupNumbers] = useState<string[]>([]);
  const [requestNotice, setRequestNotice] = useState("");
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const submitSwapRequest = useSubmitSwapRequest();

  useEffect(() => {
    const eligibleNumbers = new Set(destinationGroups.map((group) => group.groupNumber));
    setSelectedGroupNumbers((current) =>
      current.filter((groupNumber) => eligibleNumbers.has(groupNumber)),
    );
  }, [data?.student.id, destinationGroups]);

  // Deadline formatting in Africa/Cairo
  const formattedDeadline = useMemo(() => {
    if (!data?.term?.swapDeadline) return null;
    return formatInstant(data.term.swapDeadline);
  }, [data?.term?.swapDeadline]);

  const isWindowOpen = useMemo(() => {
    if (!data?.term?.swapDeadline) return true;
    return new Date() <= new Date(data.term.swapDeadline);
  }, [data?.term?.swapDeadline]);

  function toggleDesiredGroup(groupNumber: string, selected: boolean) {
    setRequestNotice("");
    submitSwapRequest.reset();
    setSelectedGroupNumbers((current) =>
      selected
        ? current.includes(groupNumber)
          ? current
          : [...current, groupNumber]
        : current.filter((currentGroup) => currentGroup !== groupNumber),
    );
  }

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isNormalStudent || !isWindowOpen || selectedGroupNumbers.length === 0) return;

    setRequestNotice("");
    submitSwapRequest.mutate(
      { desiredGroups: selectedGroupNumbers },
      {
        onSuccess: (request) => {
          setRequestSubmitted(true);
          setRequestNotice(
            `Swap request submitted for group${request.desiredGroups.length === 1 ? "" : "s"} ${request.desiredGroups.join(", ")}.`,
          );
        },
      },
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      {/* Page Intro */}
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Academic Operations Hub · {data?.term?.name ?? "Current Term"}</p>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className={pageTitle}>Whole-Schedule Swap</h1>
            <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white shadow-xs">
              Normal Students
            </span>
          </div>
          <p className={pageSubtitle}>
            View eligible destination group numbers and their complete weekly schedules with an
            exact subject match.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/timetable" className={glassButton}>
            <Icon name="calendar" />
            My Timetable
          </Link>
        </div>
      </div>

      {/* Advising student notice */}
      {isAdvisingStudent && (
        <section aria-label="Advising student notice" className={`${glassPanel} p-6`}>
          <div className="flex items-start gap-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink text-white">
              <Icon name="book" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-ink">
                Whole-schedule swap is for Normal Students
              </h2>
              <p className="text-sm text-muted">
                Advising students receive tailored schedules created through advisor review and
                slot-change petitions rather than standard cohort swapping.
              </p>
              <div className="pt-3 flex flex-wrap gap-2">
                <Link to="/timetable" className={glassButton}>
                  View Your Advising Timetable
                </Link>
                <Link to="/wallet" className={glassButton}>
                  <Icon name="wallet" />
                  View Extra Hours & Wallet
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Staff Selector */}
      {isStaff && (
        <section className={`${glassPanel} p-5`} aria-label="Select normal student">
          <label htmlFor="normal-student-selector" className="mb-2 block text-xs font-semibold">
            Select Normal Student to Inspect Swap Destinations
          </label>
          <select
            id="normal-student-selector"
            className="w-full max-w-xl rounded-xl border border-white bg-white/70 px-4 py-3 text-sm text-ink focus:outline-none"
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
          >
            <option value="">Choose a normal student...</option>
            {normalStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} · {s.studentId ?? "No ID"} · {humanize(s.studentType)}
              </option>
            ))}
          </select>
          <QueryState
            pending={studentsQuery.isPending}
            error={studentsQuery.isError}
            retry={() => studentsQuery.refetch()}
          />
        </section>
      )}

      {/* Swap Window Ribbon */}
      {data?.term && (
        <div
          className={`${glassPanel} flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6`}
        >
          <div className="flex items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ink text-white shadow-md">
              <Icon name="calendar" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-ink">Whole-Schedule Swap Window</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isWindowOpen
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-rose-100 text-rose-800 border border-rose-300"
                  }`}
                >
                  {isWindowOpen ? "Window Active" : "Window Closed"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Swapping deadline: {formattedDeadline} (Cairo Time)
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/90 bg-white/70 px-4 py-2 text-right">
            <span className="block text-[10px] font-bold text-muted uppercase">Term</span>
            <span className="text-xs font-bold text-ink">
              {data.term.name} · {data.term.academicYear}
            </span>
          </div>
        </div>
      )}

      {/* Loading / Error states for swap query */}
      {(isNormalStudent || (isStaff && Boolean(targetStudentId))) && (
        <>
          <QueryState
            pending={swapDestinationsQuery.isPending}
            error={swapDestinationsQuery.isError}
            retry={() => swapDestinationsQuery.refetch()}
          />

          {swapDestinationsQuery.isError && (
            <div role="alert" className={`${glassPanel} p-6 text-sm text-muted`}>
              {swapDestinationsQuery.error.message}
            </div>
          )}

          {data && (
            <>
              {/* Current Student Allocation Summary */}
              <section
                aria-label="Current Student Schedule Summary"
                className="rounded-3xl border border-white/90 bg-white/70 p-5 shadow-glass backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="grid size-11 place-items-center rounded-xl bg-ink/10 font-bold text-ink">
                      {data.student.currentGroupNumber
                        ? data.student.currentGroupNumber.startsWith("G")
                          ? data.student.currentGroupNumber
                          : `G${data.student.currentGroupNumber}`
                        : "—"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tracking-wider text-muted uppercase">
                          Current Group
                        </span>
                        <span className="text-sm font-extrabold text-ink">
                          {data.student.currentGroupNumber
                            ? `Group ${data.student.currentGroupNumber}`
                            : "Not Assigned to Group"}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {data.student.fullName} · {data.student.studentId ?? "ID Pending"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted">
                      Your Registered Subjects ({data.student.registeredCourseCodes.length}):
                    </span>
                    {data.student.registeredCourseCodes.map((code) => (
                      <span
                        key={code}
                        className="rounded-md border border-black/10 bg-white px-2 py-0.5 font-mono text-xs font-bold text-ink shadow-xs"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              <form onSubmit={submitRequest}>
                {/* Destination Groups List */}
                <section aria-label="Eligible Destination Groups" className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <div>
                      <h2 className="text-base font-bold text-ink">Eligible Destination Groups</h2>
                      <p className="text-xs text-muted">
                        Showing standard schedule groups for {data.term?.name ?? "this term"} whose
                        registered subjects match yours exactly.
                      </p>
                    </div>
                    <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white shadow-xs">
                      {destinationGroups.length}{" "}
                      {destinationGroups.length === 1 ? "Group" : "Groups"} Available
                    </span>
                  </div>

                  {destinationGroups.length === 0 ? (
                    <div
                      className={`${glassPanel} flex flex-col items-center justify-center p-12 text-center`}
                    >
                      <div className="grid size-12 place-items-center rounded-2xl bg-black/5 text-muted mb-3">
                        <Icon name="swap" />
                      </div>
                      <h3 className="text-sm font-bold text-ink">
                        No Eligible Destination Groups Found
                      </h3>
                      <p className="mt-1 max-w-md text-xs text-muted">
                        There are currently no other published standard schedule groups in{" "}
                        {data.term?.name ?? "this term"} with the exact same set of registered
                        courses ({data.student.registeredCourseCodes.join(", ")}).
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {destinationGroups.map((group) => (
                        <DestinationGroupCard
                          key={group.templateId}
                          group={group}
                          selected={selectedGroupNumbers.includes(group.groupNumber)}
                          {...(isNormalStudent
                            ? {
                                onSelectionChange: (selected: boolean) =>
                                  toggleDesiredGroup(group.groupNumber, selected),
                              }
                            : {})}
                          selectionDisabled={
                            !isWindowOpen || submitSwapRequest.isPending || requestSubmitted
                          }
                        />
                      ))}
                    </div>
                  )}
                </section>

                {isNormalStudent && data.term && (
                  <div
                    className={`${glassPanel} mt-5 flex flex-wrap items-center justify-between gap-4 p-5`}
                  >
                    <div>
                      <h2 className="text-sm font-bold text-ink">
                        Submit a whole-schedule swap request
                      </h2>
                      <p className="mt-1 text-xs text-muted">
                        Select one or more eligible destination groups. Your current group and
                        processed schedule are attached automatically.
                      </p>
                      <p className="mt-2 text-xs font-semibold text-muted">
                        {selectedGroupNumbers.length} destination group
                        {selectedGroupNumbers.length === 1 ? "" : "s"} selected
                      </p>
                    </div>
                    <button
                      className="rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white shadow-sm hover:bg-[#292b33] disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={
                        !isWindowOpen ||
                        selectedGroupNumbers.length === 0 ||
                        submitSwapRequest.isPending ||
                        requestSubmitted
                      }
                      type="submit"
                    >
                      {submitSwapRequest.isPending
                        ? "Submitting…"
                        : requestSubmitted
                          ? "Request submitted"
                          : "Submit swap request"}
                    </button>
                    {!isWindowOpen && (
                      <p className="w-full text-sm font-medium text-rose-700" role="status">
                        The whole-schedule swap deadline has passed.
                      </p>
                    )}
                    {requestNotice && (
                      <p className="w-full text-sm font-medium text-emerald-700" role="status">
                        {requestNotice}
                      </p>
                    )}
                    {submitSwapRequest.isError && (
                      <p className="w-full text-sm font-medium text-rose-700" role="alert">
                        {submitSwapRequest.error.message}
                      </p>
                    )}
                  </div>
                )}
              </form>
            </>
          )}
        </>
      )}

      {isStaff && !selectedStudentId && (
        <div className={`${glassPanel} p-8 text-center text-sm text-muted`}>
          Select a normal student above to inspect their eligible destination groups.
        </div>
      )}

      {isNormalStudent && (
        <section
          aria-labelledby="eligible-swap-requests-heading"
          className={`${glassPanel} space-y-4 p-5 sm:p-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="eligible-swap-requests-heading" className="text-base font-bold text-ink">
                Available Swap Requests
              </h2>
              <p className="mt-1 text-xs text-muted">
                Open requests for your current group from students with the same processed course
                set and academic term. Requester identities are hidden.
              </p>
            </div>
            <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">
              {eligibleSwapRequestsQuery.data?.length ?? 0} available
            </span>
          </div>

          <QueryState
            pending={eligibleSwapRequestsQuery.isPending}
            error={eligibleSwapRequestsQuery.isError}
            retry={() => eligibleSwapRequestsQuery.refetch()}
          />
          {eligibleSwapRequestsQuery.isError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              {eligibleSwapRequestsQuery.error.message}
            </div>
          )}
          {eligibleSwapRequestsQuery.data?.length === 0 && (
            <div className="rounded-2xl border border-dashed border-black/15 bg-white/45 p-6 text-center">
              <h3 className="text-sm font-semibold text-ink">No available swap requests</h3>
              <p className="mt-1 text-xs text-muted">
                Eligible open requests will appear here without the requester’s personal details.
              </p>
            </div>
          )}
          {eligibleSwapRequestsQuery.data && eligibleSwapRequestsQuery.data.length > 0 && (
            <div className="space-y-4">
              {eligibleSwapRequestsQuery.data.map((request) => (
                <article
                  key={request.id}
                  className="rounded-2xl border border-white/90 bg-white/45 p-4 sm:p-5"
                >
                  <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-ink">Anonymous Student</h3>
                      <p className="mt-1 text-xs text-muted">
                        Available swap · submitted {formatInstant(request.submittedAt)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${requestStatusStyles[request.status]}`}
                    >
                      {request.status}
                    </span>
                  </header>

                  <div className="grid gap-3 lg:grid-cols-2">
                    <SwapRequestGroupDetails title="Current group" group={request.currentGroup} />
                    {request.desiredGroups.map((group) => (
                      <SwapRequestGroupDetails
                        key={`${request.id}-${group.groupNumber}`}
                        title="Desired group option"
                        group={group}
                      />
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {isNormalStudent && (
        <section
          aria-labelledby="my-swap-requests-heading"
          className={`${glassPanel} space-y-4 p-5 sm:p-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="my-swap-requests-heading" className="text-base font-bold text-ink">
                My Swap Requests
              </h2>
              <p className="mt-1 text-xs text-muted">
                Review submitted requests, group schedules, and their latest status.
              </p>
            </div>
            <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">
              {mySwapRequestsQuery.data?.length ?? 0} requests
            </span>
          </div>

          <QueryState
            pending={mySwapRequestsQuery.isPending}
            error={mySwapRequestsQuery.isError}
            retry={() => mySwapRequestsQuery.refetch()}
          />
          {mySwapRequestsQuery.isError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              {mySwapRequestsQuery.error.message}
            </div>
          )}
          {mySwapRequestsQuery.data?.length === 0 && (
            <div className="rounded-2xl border border-dashed border-black/15 bg-white/45 p-6 text-center">
              <h3 className="text-sm font-semibold text-ink">No swap requests yet</h3>
              <p className="mt-1 text-xs text-muted">
                Requests you submit will appear here with their group details and status.
              </p>
            </div>
          )}
          {mySwapRequestsQuery.data && mySwapRequestsQuery.data.length > 0 && (
            <div className="space-y-4">
              {mySwapRequestsQuery.data.map((request) => (
                <article
                  key={request.id}
                  className="rounded-2xl border border-white/90 bg-white/45 p-4 sm:p-5"
                >
                  <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-ink">
                        Swap request · {formatInstant(request.submittedAt)}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${requestStatusStyles[request.status]}`}
                      >
                        {request.status}
                      </span>
                      {request.status === "Open" && (
                        <button
                          type="button"
                          className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={withdrawSwapRequest.isPending}
                          aria-label={`Withdraw swap request submitted ${formatInstant(request.submittedAt)}`}
                          onClick={() => withdrawSwapRequest.mutate(request.id)}
                        >
                          {withdrawSwapRequest.isPending &&
                          withdrawSwapRequest.variables === request.id
                            ? "Withdrawing…"
                            : "Withdraw"}
                        </button>
                      )}
                    </div>
                  </header>

                  {request.status === "Open" &&
                    withdrawSwapRequest.isError &&
                    withdrawSwapRequest.variables === request.id && (
                      <p className="mb-4 text-sm text-rose-700" role="alert">
                        {withdrawSwapRequest.error.message}
                      </p>
                    )}

                  <div className="grid gap-3 lg:grid-cols-2">
                    <SwapRequestGroupDetails title="Current group" group={request.currentGroup} />
                    {request.desiredGroups.map((group) => (
                      <SwapRequestGroupDetails
                        key={`${request.id}-${group.groupNumber}`}
                        title="Requested group"
                        group={group}
                      />
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
