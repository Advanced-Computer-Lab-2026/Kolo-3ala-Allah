import { useState } from "react";
import { useMySchedule } from "./queries";
import { Icon } from "../../shared/ui/Icon";
import {
  glassPanel,
  pageIntro,
  eyebrow,
  pageTitle,
  pageSubtitle,
  glassButton,
} from "../../shared/ui/styles";
import type { RegisteredCourse, ScheduleSlot } from "./queries";

function SlotDetailCard({
  title,
  type,
  slot,
  notApplicableMessage,
}: {
  title: string;
  type: "lecture" | "tutorial" | "lab";
  slot: ScheduleSlot | null;
  notApplicableMessage?: string;
}) {
  const typeBadgeColors = {
    lecture: "bg-zinc-950 text-white border-zinc-950",
    tutorial: "bg-zinc-700 text-white border-zinc-700",
    lab: "bg-blue-700 text-white border-blue-700",
  };

  const typeIconColors = {
    lecture: "text-zinc-950 bg-black/5",
    tutorial: "text-zinc-700 bg-black/5",
    lab: "text-blue-700 bg-blue-50",
  };

  if (!slot) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/40 p-5 backdrop-blur-sm">
        <div className="flex items-center gap-2 mb-2">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase border ${typeBadgeColors[type]}`}
          >
            {title}
          </span>
          <span className="text-xs text-neutral-400 font-medium">Not Required</span>
        </div>
        <p className="text-xs text-muted mt-1 italic">
          {notApplicableMessage ?? `No ${type} session required for this course.`}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/90 bg-white/80 p-5 shadow-xs backdrop-blur-md transition-all hover:bg-white/95">
      <div className="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-black/[0.06]">
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase border shadow-2xs ${typeBadgeColors[type]}`}
          >
            {title}
          </span>
          <span className="text-xs font-bold text-ink tracking-tight">
            Group: {slot.groupNumber}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-secondary px-2 py-0.5 rounded-full bg-secondary/10">
          Weekly
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div
            className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${typeIconColors[type]}`}
          >
            <Icon name="calendar" />
          </div>
          <div>
            <span className="block text-[10px] font-semibold text-muted uppercase tracking-wider">
              Day & Time
            </span>
            <span className="font-semibold text-ink">
              {slot.day}, {slot.startTime} – {slot.endTime}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${typeIconColors[type]}`}
          >
            <Icon name="location" />
          </div>
          <div>
            <span className="block text-[10px] font-semibold text-muted uppercase tracking-wider">
              Assigned Room
            </span>
            <span className="font-semibold text-ink">{slot.room}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:col-span-2 pt-1 border-t border-black/[0.04]">
          <div
            className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${typeIconColors[type]}`}
          >
            <Icon name="person" />
          </div>
          <div>
            <span className="block text-[10px] font-semibold text-muted uppercase tracking-wider">
              {type === "lecture"
                ? "Lecturer / Professor"
                : type === "lab"
                  ? "Lab Instructor"
                  : "Teaching Assistant"}
            </span>
            <span className="font-semibold text-ink">
              {slot.instructor ?? "Faculty Staff Member"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SchedulePage() {
  const scheduleQuery = useMySchedule();
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);

  const schedule = scheduleQuery.data;
  const courses: RegisteredCourse[] = schedule?.registeredCourses ?? [];

  // Automatically select the first registered course if none is manually clicked
  const activeCourseCode = selectedCourseCode ?? courses[0]?.courseCode ?? null;
  const activeCourse = courses.find((c) => c.courseCode === activeCourseCode) ?? null;

  return (
    <div className="max-w-[1280px] mx-auto w-full">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>University Schedule & Timetable</p>
          <h1 className={pageTitle}>Registered Courses & Slots</h1>
          <p className={pageSubtitle}>
            Select a registered course to view its assigned lecture, tutorial and lab details.
          </p>
        </div>
        {schedule && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-zinc-950 text-white shadow-sm">
              Term: {schedule.academicTermId}
            </span>
            {schedule.scheduleGroupId && (
              <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-white/80 border border-white text-ink shadow-xs">
                Group: {schedule.scheduleGroupId}
              </span>
            )}
          </div>
        )}
      </div>

      {scheduleQuery.isPending && (
        <div className={`${glassPanel} p-12 text-center text-sm text-muted`} role="status">
          Loading your registered courses and timetable…
        </div>
      )}

      {scheduleQuery.isError && (
        <div className={`${glassPanel} p-8 text-center`} role="alert">
          <div className="size-12 rounded-2xl bg-amber-500/10 text-amber-700 flex items-center justify-center mx-auto mb-3">
            <Icon name="calendar" />
          </div>
          <h2 className="text-base font-bold text-ink mb-2">Schedule Not Available</h2>
          <p className="text-sm text-muted max-w-md mx-auto mb-5">
            {scheduleQuery.error instanceof Error
              ? scheduleQuery.error.message
              : "Could not load your registered schedule at this time."}
          </p>
          <button className={glassButton} onClick={() => scheduleQuery.refetch()}>
            Try Again
          </button>
        </div>
      )}

      {schedule && (
        <div className="flex flex-col gap-6">
          {/* Top Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`${glassPanel} p-5 flex items-center justify-between`}>
              <div>
                <p className="text-[11px] text-muted font-bold uppercase tracking-wider">
                  Total Registered Load
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-bold text-ink">{schedule.totalCreditHours}</span>
                  <span className="text-xs text-muted">Credit Hours</span>
                </div>
              </div>
              <div className="size-10 rounded-xl bg-black/5 text-ink flex items-center justify-center">
                <Icon name="book" />
              </div>
            </div>

            <div className={`${glassPanel} p-5 flex items-center justify-between`}>
              <div>
                <p className="text-[11px] text-muted font-bold uppercase tracking-wider">
                  Registered Courses
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-bold text-ink">{courses.length}</span>
                  <span className="text-xs text-muted">Subjects</span>
                </div>
              </div>
              <div className="size-10 rounded-xl bg-black/5 text-ink flex items-center justify-center">
                <Icon name="check" />
              </div>
            </div>

            <div className={`${glassPanel} p-5 flex items-center justify-between`}>
              <div>
                <p className="text-[11px] text-muted font-bold uppercase tracking-wider">
                  Schedule Group
                </p>
                <div className="text-sm font-bold text-ink mt-1 truncate">
                  {schedule.scheduleGroupId ?? "Standard Cohort"}
                </div>
                <p className="text-[10px] text-muted mt-0.5">Assigned weekly allocation</p>
              </div>
              <div className="size-10 rounded-xl bg-black/5 text-ink flex items-center justify-center">
                <Icon name="users" />
              </div>
            </div>

            <div className={`${glassPanel} p-5 flex items-center justify-between`}>
              <div>
                <p className="text-[11px] text-muted font-bold uppercase tracking-wider">
                  Schedule Status
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="size-2 rounded-full bg-emerald-600 animate-pulse"></span>
                  <span className="text-sm font-bold text-ink capitalize">
                    {schedule.status.replace(/-/g, " ")}
                  </span>
                </div>
                <p className="text-[10px] text-muted mt-0.5">Processed & validated</p>
              </div>
              <div className="size-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Icon name="calendar" />
              </div>
            </div>
          </div>

          {/* Main 2-Column Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Registered Courses List */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-ink">My Registered Courses</h2>
                  <span className="px-2 py-0.5 rounded-full bg-black/5 text-ink text-xs font-semibold">
                    {courses.length}
                  </span>
                </div>
                <span className="text-xs text-muted">Click course to inspect</span>
              </div>

              {courses.length === 0 ? (
                <div className={`${glassPanel} p-8 text-center text-sm text-muted`}>
                  No courses are currently registered in your schedule.
                </div>
              ) : (
                <div
                  className="flex flex-col gap-2.5"
                  role="list"
                  aria-label="Registered courses list"
                >
                  {courses.map((course) => {
                    const isSelected = activeCourseCode === course.courseCode;
                    return (
                      <div
                        key={course.courseCode}
                        role="button"
                        tabIndex={0}
                        aria-selected={isSelected}
                        aria-label={`Select ${course.courseCode} ${course.courseTitle}`}
                        onClick={() => setSelectedCourseCode(course.courseCode)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedCourseCode(course.courseCode);
                          }
                        }}
                        className={`cursor-pointer rounded-2xl p-4 transition-all duration-150 flex flex-col gap-2 text-left border ${
                          isSelected
                            ? "bg-white/95 border-zinc-950 shadow-md ring-2 ring-zinc-950/10 -translate-y-0.5"
                            : "bg-white/65 border-white hover:bg-white/85 hover:border-white/90 shadow-2xs"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-ink tracking-tight">
                                {course.courseCode}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/5 text-ink">
                                {course.creditHours} Credits
                              </span>
                            </div>
                            <h3 className="text-xs font-semibold text-neutral-700 mt-0.5">
                              {course.courseTitle}
                            </h3>
                          </div>
                          <div
                            className={`size-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isSelected ? "bg-zinc-950 text-white" : "bg-black/5 text-muted"
                            }`}
                          >
                            <Icon name="arrow" />
                          </div>
                        </div>

                        {/* Quick slots preview pills */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/[0.04] text-[11px]">
                          {course.slots.some((slot) => slot.type === "lecture") && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-950 text-white text-[10px] font-semibold">
                              Lec: {course.slots.filter((slot) => slot.type === "lecture").length}{" "}
                              sessions
                            </span>
                          )}
                          {course.slots.some((slot) => slot.type === "tutorial") && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-700 text-white text-[10px] font-semibold">
                              Tut: {course.slots.filter((slot) => slot.type === "tutorial").length}{" "}
                              sessions
                            </span>
                          )}
                          {course.slots.some((slot) => slot.type === "lab") ? (
                            <span className="px-2 py-0.5 rounded-md bg-blue-700 text-white text-[10px] font-semibold">
                              Lab: {course.slots.filter((slot) => slot.type === "lab").length}{" "}
                              sessions
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 text-muted text-[10px] font-semibold">
                              No Lab
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Selected Course Session Details (Inspector) */}
            <div className="lg:col-span-7 sticky top-6">
              {activeCourse ? (
                <div className={`${glassPanel} p-6 flex flex-col gap-5`} aria-live="polite">
                  {/* Selected Course Header Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.08]">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-md bg-zinc-950 text-white text-xs font-extrabold tracking-wide">
                          {activeCourse.courseCode}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-black/5 text-ink text-xs font-bold">
                          {activeCourse.creditHours} Credit Hours
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-secondary/10 text-secondary text-xs font-bold capitalize">
                          {activeCourse.courseType} Course
                        </span>
                      </div>
                      <h2 className="text-xl font-bold text-ink tracking-tight">
                        {activeCourse.courseTitle}
                      </h2>
                    </div>

                    <span className="text-[11px] font-semibold text-muted bg-white/70 px-3 py-1 rounded-xl border border-white">
                      Assigned Group Slots
                    </span>
                  </div>

                  {/* Every weekly meeting is shown, including repeated component sessions. */}
                  <div className="flex flex-col gap-3.5">
                    {(["lecture", "tutorial", "lab"] as const).map((type) => {
                      const slots = activeCourse.slots
                        .filter((slot) => slot.type === type)
                        .sort((a, b) => a.sessionNumber - b.sessionNumber);
                      const title = type[0]!.toUpperCase() + type.slice(1);
                      return slots.length ? (
                        <div className="flex flex-col gap-2" key={type}>
                          {slots.map((slot) => (
                            <SlotDetailCard
                              key={`${type}-${slot.sessionNumber}-${slot.groupNumber}`}
                              title={`${title} · Session ${slot.sessionNumber}`}
                              type={type}
                              slot={slot}
                            />
                          ))}
                        </div>
                      ) : (
                        <SlotDetailCard
                          key={type}
                          title={`${title} Details`}
                          type={type}
                          slot={null}
                          notApplicableMessage={`No ${type} session is required for this course.`}
                        />
                      );
                    })}
                  </div>

                  {/* Summary / Timetable Sessions Strip */}
                  <div className="rounded-2xl border border-white bg-white/60 p-4 mt-1">
                    <h4 className="text-xs font-bold text-ink mb-2 flex items-center gap-2">
                      <Icon name="clock" />
                      Weekly Schedule Overview for {activeCourse.courseCode}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeCourse.slots.map((slot) => (
                        <div
                          key={`${slot.type}-${slot.sessionNumber}-${slot.groupNumber}`}
                          className="rounded-xl border border-black/[0.04] bg-white/80 p-2.5 text-center flex flex-col justify-center"
                        >
                          <span className="text-[10px] font-bold text-muted uppercase">
                            {slot.type} · Session {slot.sessionNumber}
                          </span>
                          {slot ? (
                            <>
                              <span className="text-xs font-bold text-ink mt-0.5">
                                {slot.day} · Group {slot.groupNumber}
                              </span>
                              <span className="text-[11px] text-muted">
                                {slot.startTime} – {slot.endTime}
                              </span>
                              <span className="text-[10px] font-semibold text-secondary mt-0.5">
                                {slot.room}
                              </span>
                            </>
                          ) : (
                            <span className="text-[11px] text-muted italic mt-1">None</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className={`${glassPanel} p-12 text-center text-sm text-muted`}>
                  Please select a registered course from the list to view its assigned lecture,
                  tutorial and lab details.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
