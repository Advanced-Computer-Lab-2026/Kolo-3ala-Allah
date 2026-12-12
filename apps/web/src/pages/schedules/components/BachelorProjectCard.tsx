import { useState } from "react";
import { useAdvisingStudentDetails } from "../../advising/queries";
import { useAddBachelorProject } from "../queries";
import { badge, glassPanel, glassButton, fieldInput, spinner } from "../../../shared/ui/styles";
import { useAccount } from "../../accounts/session";
import { useStudentDetails } from "../../accounts/queries";

export function BachelorProjectCard({
  studentId,
  revision,
  existingTerm,
  canEdit,
}: {
  studentId: string;
  revision: number;
  existingTerm?: "winter" | "spring" | undefined;
  canEdit: boolean;
}) {
  const account = useAccount();
  const isAdvisor = account.data?.role === "advisor";

  const accountDetails = useStudentDetails(isAdvisor ? null : studentId);

  const advisingDetails = useAdvisingStudentDetails(isAdvisor ? studentId : null);

  const details = isAdvisor ? advisingDetails : accountDetails;
  const addBachelorProject = useAddBachelorProject(studentId);
  const [selectedTerm, setSelectedTerm] = useState<"winter" | "spring" | "">("");
  const eligibility = details.data?.bachelorProjectEligibility;

  return (
    <section
      className={`${glassPanel} mb-5 p-5 motion-safe:animate-fade-in`}
      aria-label="Bachelor project"
    >
      <h2 className="text-sm font-semibold">Bachelor project</h2>

      <p className="mt-1 text-xs text-muted">
        Add the bachelor project to an eligible student's schedule and select the semester.
      </p>

      {existingTerm ? (
        <div className="mt-4">
          <span className={badge.success}>Added to schedule</span>
          <p className="mt-2 text-sm font-semibold">
            Selected semester: {existingTerm === "winter" ? "Winter" : "Spring"}
          </p>
        </div>
      ) : (
        <>
          {details.isPending && (
            <p className="mt-3 text-xs text-muted" role="status">
              Checking bachelor project eligibility...
            </p>
          )}

          {details.isError && (
            <p className="mt-3 text-xs text-red-700" role="alert">
              {details.error.message}
            </p>
          )}

          {eligibility && !details.isError && (
            <div className="mt-3">
              <span className={eligibility.eligible ? badge.success : badge.danger}>
                {eligibility.eligible ? "Eligible" : "Not eligible"}
              </span>

              {!eligibility.eligible && (
                <p className="mt-2 text-xs text-muted">
                  The student must complete all required courses and English requirements before
                  adding the bachelor project.
                </p>
              )}
            </div>
          )}

          {!details.isPending && !details.isError && !eligibility && (
            <p className="mt-3 text-xs text-muted">Bachelor project eligibility is unavailable.</p>
          )}

          {canEdit && eligibility?.eligible && !details.isError && (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="bachelor-project-term" className="mb-1 block text-xs font-semibold">
                  Select semester
                </label>

                <select
                  id="bachelor-project-term"
                  className={fieldInput}
                  value={selectedTerm}
                  disabled={addBachelorProject.isPending}
                  onChange={(event) =>
                    setSelectedTerm(event.target.value as "winter" | "spring" | "")
                  }
                >
                  <option value="">Select a semester</option>
                  <option value="winter">Winter</option>
                  <option value="spring">Spring</option>
                </select>
              </div>

              <button
                type="button"
                className={glassButton}
                disabled={!selectedTerm || addBachelorProject.isPending}
                onClick={() => {
                  if (!selectedTerm) return;

                  addBachelorProject.mutate({
                    selectedTerm,
                    expectedRevision: revision,
                  });
                }}
              >
                {addBachelorProject.isPending && <span aria-hidden="true" className={spinner} />}
                {addBachelorProject.isPending
                  ? "Adding bachelor project..."
                  : "Add bachelor project"}
              </button>
            </div>
          )}

          {addBachelorProject.isError && (
            <p className="mt-3 text-xs text-red-700" role="alert">
              {addBachelorProject.error.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
