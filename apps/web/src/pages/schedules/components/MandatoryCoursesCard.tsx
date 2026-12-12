import { useState } from "react";
import {
  useMandatoryCourseCandidates,
  useSubmitMandatoryCourseRemovalRequest,
} from "../../advising/queries";
import { useAddMandatoryDraftCourse } from "../queries";
import { badge, glassPanel, glassButton, fieldInput, spinner } from "../../../shared/ui/styles";

type Props = {
  studentId: string;
  revision: number;
  selectedCourseCodes: string[];
  canEdit: boolean;
  canRequestRemoval: boolean;
};

function normalizeCode(code: string) {
  return code.trim().replace(/\s+/g, " ").toUpperCase();
}

export function MandatoryCoursesCard({
  studentId,
  revision,
  selectedCourseCodes,
  canEdit,
  canRequestRemoval,
}: Props) {
  const candidates = useMandatoryCourseCandidates(studentId);
  const addCourse = useAddMandatoryDraftCourse(studentId);
  const removalRequest = useSubmitMandatoryCourseRemovalRequest(studentId);

  const [removalCourse, setRemovalCourse] = useState("");
  const [reason, setReason] = useState("");
  const [submittedCourses, setSubmittedCourses] = useState<string[]>([]);

  const selectedCodes = new Set(selectedCourseCodes.map(normalizeCode));

  const mandatoryCourses = candidates.data?.candidates ?? [];

  const remainingCount = mandatoryCourses.filter(
    (course) => !selectedCodes.has(normalizeCode(course.courseCode)),
  ).length;

  const busy = addCourse.isPending || removalRequest.isPending;

  return (
    <section className={`${glassPanel} mb-5 space-y-4 p-4`}>
      <div>
        <h3 className="font-semibold">Mandatory courses</h3>

        <p className="mt-1 text-sm text-muted">
          Select failed and unattended courses before adding other courses.
        </p>
      </div>

      {candidates.isPending && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className={spinner} />
          Loading mandatory courses...
        </div>
      )}

      {candidates.isError && (
        <p className="text-sm text-red-500">Could not load mandatory courses.</p>
      )}

      {candidates.isSuccess && mandatoryCourses.length === 0 && (
        <p className="text-sm text-muted">No mandatory courses are required for this student.</p>
      )}

      {candidates.isSuccess && mandatoryCourses.length > 0 && (
        <>
          <span className={remainingCount === 0 ? badge.success : badge.danger}>
            {remainingCount === 0
              ? "All mandatory courses selected"
              : remainingCount === 1
                ? "1 mandatory course remaining"
                : `${remainingCount} mandatory courses remaining`}
          </span>

          <div className="space-y-3">
            {mandatoryCourses.map((course) => {
              const code = normalizeCode(course.courseCode);
              const selected = selectedCodes.has(code);
              const submitted = submittedCourses.includes(code);

              return (
                <div
                  key={course.courseCode}
                  className="space-y-3 rounded-xl border border-current/10 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{course.courseCode}</p>

                      <p className="text-sm text-muted">{course.courseName ?? "Course"}</p>
                    </div>

                    <span className={selected ? badge.success : badge.danger}>
                      {selected ? "Selected" : "Mandatory"}
                    </span>
                  </div>

                  <p className="text-sm text-muted">
                    {course.creditHours ?? "Unknown"} credit hours
                    {" · "}
                    {course.sourceStatuses.join(", ")}
                    {course.latestGrade ? ` · Grade: ${course.latestGrade}` : ""}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {canEdit && !selected && (
                      <button
                        type="button"
                        className={glassButton}
                        disabled={busy}
                        onClick={() =>
                          addCourse.mutate({
                            courseCode: course.courseCode,
                            expectedRevision: revision,
                          })
                        }
                      >
                        Add mandatory course
                      </button>
                    )}

                    {canRequestRemoval && !submitted && (
                      <button
                        type="button"
                        className={glassButton}
                        disabled={busy}
                        onClick={() => {
                          removalRequest.reset();
                          setRemovalCourse(course.courseCode);
                          setReason("");
                        }}
                      >
                        Request removal
                      </button>
                    )}

                    {submitted && <span className={badge.success}>Removal request submitted</span>}
                  </div>

                  {canRequestRemoval && removalCourse === course.courseCode && !submitted && (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium">
                        Reason for removal
                        <select
                          className={`${fieldInput} mt-2 w-full`}
                          value={reason}
                          disabled={busy}
                          onChange={(event) => setReason(event.target.value)}
                        >
                          <option value="">Select a removal reason</option>

                          <option value="first-makeup">First makeup</option>

                          <option value="second-makeup">Second makeup</option>

                          <option value="credit-hours-deferral">Credit hours deferral</option>

                          <option value="restricted-course-pair">Restricted course pair</option>
                        </select>
                      </label>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={glassButton}
                          disabled={!reason || busy}
                          onClick={() =>
                            removalRequest.mutate(
                              {
                                courseCode: course.courseCode,
                                reason,
                              },
                              {
                                onSuccess: () => {
                                  setSubmittedCourses((previous) => [...previous, code]);
                                  setRemovalCourse("");
                                  setReason("");
                                },
                              },
                            )
                          }
                        >
                          {removalRequest.isPending ? "Submitting..." : "Submit removal request"}
                        </button>

                        <button
                          type="button"
                          className={glassButton}
                          disabled={busy}
                          onClick={() => {
                            setRemovalCourse("");
                            setReason("");
                            removalRequest.reset();
                          }}
                        >
                          Cancel
                        </button>
                      </div>

                      {removalRequest.isError && (
                        <p className="text-sm text-red-500">{removalRequest.error.message}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {addCourse.isError && <p className="text-sm text-red-500">{addCourse.error.message}</p>}
    </section>
  );
}
