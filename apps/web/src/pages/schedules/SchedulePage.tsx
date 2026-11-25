import { GoogleCalendarPanel } from "./components/GoogleCalendarPanel";
import { useState } from "react";
import { useMySchedule } from "./queries";
import { useWeeklySchedule, type CalendarSession } from "../../shared/api/schedules";
import { createSlotChangeRequest } from "../../shared/api/requests";
import { CountUp } from "../../shared/ui/CountUp";
import { glassPanel, pageIntro, pageTitle, glassButton } from "../../shared/ui/styles";
import { SlotChangeRequestDialog } from "./components/SlotChangeRequestDialog";
import { SlotChangeRequestsPanel } from "./components/SlotChangeRequestsPanel";
import { canRequestSlotChange, findCurrentSlotReference } from "./slot-change";
import type { RegisteredCourse, ScheduleSlot } from "./queries";

const components = ["lecture", "tutorial", "lab"] as const;
const componentMarkers = {
  lecture: "bg-accent",
  tutorial: "bg-slate-600",
  lab: "bg-amber-700",
};

function SlotDetails({
  slot,
  onRequestChange,
}: {
  slot: ScheduleSlot;
  onRequestChange?: () => void;
}) {
  const title = slot.type[0]!.toUpperCase() + slot.type.slice(1);
  const instructorLabel =
    slot.type === "lecture"
      ? "Lecturer / professor"
      : slot.type === "lab"
        ? "Lab instructor"
        : "Teaching assistant";
  return (
    <div className="py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`size-2.5 rounded-full ${componentMarkers[slot.type]}`}
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold">
          {title} · Session {slot.sessionNumber}
        </h3>
        <span className="text-xs text-muted">Group {slot.groupNumber}</span>
        {onRequestChange && (
          <button type="button" className={glassButton} onClick={onRequestChange}>
            Request Change
          </button>
        )}
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:text-sm [&_dd]:font-medium [&_dt]:text-xs [&_dt]:text-muted">
        <div>
          <dt>Day and time</dt>
          <dd>
            {slot.day}, {slot.startTime} – {slot.endTime}
          </dd>
        </div>
        <div>
          <dt>Room</dt>
          <dd>{slot.room}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt>{instructorLabel}</dt>
          <dd>{slot.instructor ?? "Faculty Staff Member"}</dd>
        </div>
      </dl>
    </div>
  );
}

export function SchedulePage() {
  const scheduleQuery = useMySchedule();
  const weeklyQuery = useWeeklySchedule(null, true);
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);
  const [slotChangeTarget, setSlotChangeTarget] = useState<{
    courseTitle: string;
    slot: CalendarSession;
  } | null>(null);
  const [slotChangeNotice, setSlotChangeNotice] = useState("");
  const [slotChangePending, setSlotChangePending] = useState(false);
  const [slotChangeError, setSlotChangeError] = useState<string | null>(null);
  const [slotChangeRequestsRefreshKey, setSlotChangeRequestsRefreshKey] = useState(0);
  const schedule = scheduleQuery.data;
  const courses: RegisteredCourse[] = schedule?.registeredCourses ?? [];
  const activeCourseCode = selectedCourseCode ?? courses[0]?.courseCode ?? null;
  const activeCourse = courses.find((course) => course.courseCode === activeCourseCode) ?? null;
  const canRequestChange = canRequestSlotChange(schedule?.studentRole ?? "", weeklyQuery.data);
  const canViewSlotChangeRequests = weeklyQuery.data?.student?.studentType === "advising-student";

  async function submitSlotChangeRequest(preferenceNote: string) {
    if (!slotChangeTarget) return;
    setSlotChangePending(true);
    setSlotChangeError(null);
    try {
      await createSlotChangeRequest({
        courseCode: slotChangeTarget.slot.courseCode,
        componentType: slotChangeTarget.slot.component,
        currentSlotId: slotChangeTarget.slot.id,
        ...(preferenceNote ? { preferenceNote } : {}),
      });
      setSlotChangeRequestsRefreshKey((version) => version + 1);
      setSlotChangeNotice(
        `Your change request for ${slotChangeTarget.slot.courseCode} was submitted. Your schedule is unchanged.`,
      );
      setSlotChangeTarget(null);
    } catch (error) {
      setSlotChangeError(
        error instanceof Error
          ? error.message
          : "Could not submit your slot-change request. Please try again.",
      );
    } finally {
      setSlotChangePending(false);
    }
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1280px] space-y-6">
      <div className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Registered schedule</h1>
        </div>
        {schedule && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>
              {weeklyQuery.data?.schedule?.term.id === schedule.academicTermId
                ? `${weeklyQuery.data.schedule.term.name} · ${weeklyQuery.data.schedule.term.academicYear}`
                : "Term unavailable"}
            </span>
            {weeklyQuery.isError && (
              <button type="button" className={glassButton} onClick={() => weeklyQuery.refetch()}>
                Retry term details
              </button>
            )}
          </div>
        )}
      </div>
      <GoogleCalendarPanel
        canSync={
          weeklyQuery.data?.availability === "available" &&
          weeklyQuery.data.schedule?.stage === "processed" &&
          weeklyQuery.data.schedule.blockingIssues.length === 0
        }
      />
      {scheduleQuery.isPending && (
        <div className={`${glassPanel} p-8 text-sm text-muted`} role="status">
          Loading your registered courses and timetable…
        </div>
      )}
      {scheduleQuery.isError && (
        <div className={`${glassPanel} p-6`} role="alert">
          <h2 className="text-lg font-semibold">Schedule not available</h2>
          <p className="mt-2 text-sm text-muted">
            {scheduleQuery.error instanceof Error
              ? scheduleQuery.error.message
              : "Could not load your registered schedule at this time."}
          </p>
          <button
            type="button"
            className={`${glassButton} mt-4`}
            onClick={() => scheduleQuery.refetch()}
          >
            Try again
          </button>
        </div>
      )}
      {schedule && (
        <div className="space-y-6">
          {slotChangeNotice && (
            <p
              className={`${glassPanel} p-4 text-sm text-emerald-800 motion-safe:animate-rise`}
              role="status"
            >
              {slotChangeNotice}
            </p>
          )}
          <section className={`${glassPanel} p-5`} aria-label="Schedule overview">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold text-muted">Registered load</dt>
                <dd className="mt-1 text-sm font-semibold">
                  <CountUp value={schedule.totalCreditHours} /> credit hours
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Registered courses</dt>
                <dd className="mt-1 text-sm font-semibold">{courses.length}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Schedule group</dt>
                <dd className="mt-1 text-sm font-semibold">
                  {schedule.scheduleGroupId ??
                    (schedule.studentRole === "advising-student"
                      ? "Advising schedule"
                      : "Not assigned")}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Schedule status</dt>
                <dd className="mt-1 text-sm font-semibold capitalize">
                  {schedule.status.replace(/-/g, " ")}
                </dd>
                <p className="mt-1 text-xs text-muted">
                  {schedule.status === "processed"
                    ? "Processed and validated"
                    : schedule.studentRole === "normal-student"
                      ? "Standard schedule assignment"
                      : "Not final · awaiting completion and processing"}
                </p>
              </div>
            </dl>
          </section>
        </div>
      )}
      {canViewSlotChangeRequests && (
        <SlotChangeRequestsPanel refreshKey={slotChangeRequestsRefreshKey} />
      )}
      {schedule && (
        <div>
          <div className="grid items-start gap-6 lg:grid-cols-12">
            <section className="lg:col-span-5" aria-labelledby="registered-courses-title">
              <h2 id="registered-courses-title" className="mb-3 font-editorial text-2xl">
                Registered courses
              </h2>
              {courses.length === 0 ? (
                <div className={`${glassPanel} p-5 text-sm text-muted`}>
                  No courses are currently registered in your schedule.
                </div>
              ) : (
                <div className={`${glassPanel} divide-y divide-line overflow-hidden`}>
                  {courses.map((course) => {
                    const selected = activeCourseCode === course.courseCode;
                    const counts = components
                      .map((type) => {
                        const count = course.slots.filter((slot) => slot.type === type).length;
                        return count ? `${count} ${type}${count === 1 ? "" : "s"}` : null;
                      })
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <button
                        type="button"
                        key={course.courseCode}
                        aria-pressed={selected}
                        aria-label={`Select ${course.courseCode} ${course.courseTitle}`}
                        onClick={() => setSelectedCourseCode(course.courseCode)}
                        className={`relative block w-full cursor-pointer px-5 py-4 text-left transition-colors duration-150 ${selected ? "bg-wash ring-2 ring-inset ring-accent" : "bg-white hover:bg-wash"}`}
                      >
                        <span className="block text-sm font-semibold">
                          {course.courseCode} · {course.courseTitle}
                        </span>
                        <span className="mt-1 block text-xs text-muted">
                          {course.creditHours} credit hours{counts && ` · ${counts}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
            <section
              className="lg:col-span-7"
              aria-label="Selected course details"
              aria-live="polite"
            >
              <h2 className="mb-3 font-editorial text-2xl">Meeting details</h2>
              {activeCourse ? (
                <div className={`${glassPanel} p-5 sm:p-6`}>
                  <header className="border-b border-line pb-4">
                    <p className="text-xs font-semibold text-secondary">
                      {activeCourse.courseCode}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold">{activeCourse.courseTitle}</h3>
                    <p className="mt-1 text-sm text-muted capitalize">
                      {activeCourse.creditHours} credit hours · {activeCourse.courseType} course
                    </p>
                    <p className="mt-2 text-xs text-muted">Meetings recur weekly.</p>
                  </header>
                  <div className="divide-y divide-line">
                    {components.map((type) => {
                      const slots = activeCourse.slots
                        .filter((slot) => slot.type === type)
                        .sort((a, b) => a.sessionNumber - b.sessionNumber);
                      return slots.length ? (
                        slots.map((slot) => {
                          const currentSlot = canRequestChange
                            ? findCurrentSlotReference(
                                weeklyQuery.data?.schedule?.sessions,
                                activeCourse.courseCode,
                                slot,
                              )
                            : undefined;
                          return (
                            <SlotDetails
                              key={`${type}-${slot.sessionNumber}-${slot.groupNumber}`}
                              slot={slot}
                              {...(currentSlot
                                ? {
                                    onRequestChange: () => {
                                      setSlotChangeNotice("");
                                      setSlotChangeError(null);
                                      setSlotChangeTarget({
                                        courseTitle: activeCourse.courseTitle,
                                        slot: currentSlot,
                                      });
                                    },
                                  }
                                : {})}
                            />
                          );
                        })
                      ) : (
                        <p key={type} className="py-4 text-sm text-muted">
                          No {type} session is required for this course.
                        </p>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className={`${glassPanel} p-5 text-sm text-muted`}>
                  Select a registered course to view its meetings.
                </div>
              )}
            </section>
          </div>
        </div>
      )}
      {slotChangeTarget && (
        <SlotChangeRequestDialog
          courseTitle={slotChangeTarget.courseTitle}
          slot={slotChangeTarget.slot}
          pending={slotChangePending}
          error={slotChangeError}
          onClose={() => setSlotChangeTarget(null)}
          onSubmit={submitSlotChangeRequest}
        />
      )}
    </div>
  );
}
