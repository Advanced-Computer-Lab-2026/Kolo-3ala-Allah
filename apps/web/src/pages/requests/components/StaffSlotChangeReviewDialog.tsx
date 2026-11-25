import { useEffect, useRef, useState } from "react";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { QueryState } from "../../../shared/ui/QueryState";
import { formatInstant, humanize } from "../../../shared/ui/labels";
import {
  detailLabel,
  fieldInput,
  glassButton,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import { calendarDays } from "../../schedules/calendar";
import {
  useReviewSlotChangeRequest,
  useSlotChangeReviewDetails,
  type StaffSlotChangeRequest,
} from "../queries";

function SlotSummary({ slot }: { slot: StaffSlotChangeRequest["currentSlot"] }) {
  return (
    <span className="block break-words">
      {calendarDays.find((day) => day.day === slot.day)?.name ?? "Day unavailable"},{" "}
      {slot.startTime}–{slot.endTime} · Group {slot.groupNumber} · {slot.room}
      <span className="mt-1 block text-xs text-muted">
        Session {slot.sessionNumber} · {slot.instructor ?? "Instructor not assigned"}
      </span>
    </span>
  );
}

export function StaffSlotChangeReviewDialog({
  requestId,
  onClose,
}: {
  requestId: string;
  onClose: () => void;
}) {
  const details = useSlotChangeReviewDetails(requestId);
  const review = useReviewSlotChangeRequest(requestId);
  const successMessage = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (review.isSuccess) successMessage.current?.focus();
  }, [review.isSuccess]);
  const [replacementSlotId, setReplacementSlotId] = useState("");
  const [responseNote, setResponseNote] = useState("");
  const request = details.data;
  const selected = request?.alternatives.find(
    (alternative) => alternative.slotId === replacementSlotId,
  );
  const canApprove =
    request?.status === "Pending" &&
    !request.approvalUnavailableReason &&
    selected &&
    selected.blockingIssues.length === 0 &&
    !details.isFetching;

  return (
    <Dialog
      labelledBy="slot-change-review-title"
      onClose={onClose}
      dismissible={!review.isPending}
      className="max-w-3xl"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="slot-change-review-title" tabIndex={-1} className="text-xl font-semibold text-ink">
          Review slot-change request
        </h2>
        <DialogClose className={glassButton} disabled={review.isPending}>
          Close
        </DialogClose>
      </header>
      <div className="mt-5">
        <QueryState
          pending={details.isPending}
          error={details.isError}
          retry={() => details.refetch()}
          variant="compact"
          pendingMessage="Loading request and replacement slots…"
          errorMessage={details.error?.message ?? "Could not load this request."}
        />
        {request && !details.isError && (
          <div className="space-y-5">
            <section className="space-y-3" aria-label="Request details">
              <div className="flex flex-wrap justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words font-semibold text-ink">{request.student.fullName}</h3>
                  <p className="mt-1 text-sm text-muted">
                    Student ID: {request.student.studentId ?? "Not available"}
                  </p>
                </div>
                <p className="text-sm font-semibold text-secondary">Status: {request.status}</p>
              </div>
              <p className="break-words text-sm text-ink">
                {request.course.code} · {request.course.name} · {humanize(request.componentType)}
              </p>
              <p className="text-xs text-muted">Submitted {formatInstant(request.submittedAt)}</p>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className={detailLabel}>Current slot at submission</dt>
                  <dd>
                    <SlotSummary slot={request.currentSlot} />
                  </dd>
                </div>
                <div>
                  <dt className={detailLabel}>Student preference</dt>
                  <dd className="whitespace-pre-wrap break-words">
                    {request.preferenceNote || "No preference note provided."}
                  </dd>
                </div>
                {request.responseNote && (
                  <div>
                    <dt className={detailLabel}>Staff response</dt>
                    <dd className="whitespace-pre-wrap break-words">{request.responseNote}</dd>
                  </div>
                )}
                {request.replacementSlot && (
                  <div>
                    <dt className={detailLabel}>Approved replacement slot</dt>
                    <dd>
                      <SlotSummary slot={request.replacementSlot} />
                    </dd>
                  </div>
                )}
              </dl>
            </section>
            {review.isSuccess && (
              <p
                ref={successMessage}
                tabIndex={-1}
                role="status"
                className="text-sm font-semibold text-secondary"
              >
                Request {review.data.status.toLowerCase()}.{" "}
                {review.data.status === "Approved"
                  ? "The schedule remains Ready for Student Review."
                  : "The schedule has not changed."}
              </p>
            )}
            {review.isError && (
              <p role="alert" className="text-sm text-rose-700">
                {review.error.message}
              </p>
            )}
            {request.status === "Pending" && (
              <form
                className="space-y-5 border-t border-line pt-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canApprove)
                    review.mutate({ decision: "Approved", replacementSlotId, responseNote });
                }}
                aria-busy={review.isPending}
              >
                <fieldset disabled={review.isPending} className="space-y-3">
                  <legend className="mb-3 text-sm font-semibold text-ink">Replacement slot</legend>
                  {request.approvalUnavailableReason && (
                    <p className="text-sm text-amber-800">
                      {request.approvalUnavailableReason} You can still reject this request.
                    </p>
                  )}
                  {!request.approvalUnavailableReason && request.alternatives.length === 0 && (
                    <p className="text-sm text-muted">
                      No other slot is offered for this component and session. You can reject the
                      request or refresh after offerings are updated.
                    </p>
                  )}
                  {request.alternatives.map((alternative) => (
                    <label
                      key={alternative.slotId}
                      className={`flex min-h-11 gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors duration-150 ease-out ${replacementSlotId === alternative.slotId ? "border-accent bg-wash" : "border-line bg-white hover:border-accent/50"}`}
                    >
                      <input
                        type="radio"
                        name="replacement-slot"
                        value={alternative.slotId}
                        className="mt-1 size-4 shrink-0 accent-accent"
                        checked={replacementSlotId === alternative.slotId}
                        disabled={alternative.blockingIssues.length > 0}
                        onChange={() => setReplacementSlotId(alternative.slotId)}
                      />
                      <span className="min-w-0">
                        <SlotSummary slot={alternative.slot} />
                        <span className="mt-2 block text-xs font-medium text-muted">
                          {alternative.remainingCapacity} remaining seats
                        </span>
                        {alternative.blockingIssues.length > 0 && (
                          <span className="mt-1 block text-xs text-amber-800">
                            {alternative.blockingIssues.join(" ")}
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                  <button
                    type="button"
                    className={glassButton}
                    onClick={() => void details.refetch()}
                    disabled={details.isFetching}
                  >
                    {details.isFetching ? "Refreshing slots…" : "Refresh slots"}
                  </button>
                </fieldset>
                <div>
                  <label htmlFor="slot-change-response-note" className={detailLabel}>
                    Response note (optional)
                  </label>
                  <textarea
                    id="slot-change-response-note"
                    className={`${fieldInput} min-h-24 resize-y`}
                    value={responseNote}
                    maxLength={500}
                    onChange={(event) => setResponseNote(event.target.value)}
                    disabled={review.isPending}
                    placeholder="Explain the decision or any approved slot change."
                  />
                  <p className="mt-1 text-xs text-muted">
                    Up to 500 characters. Available to the student with your decision.
                  </p>
                </div>
                <p className="text-xs text-muted">
                  Approval rechecks availability and timetable clashes. Resolving requests does not
                  process the schedule.
                </p>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    className={glassButton}
                    disabled={review.isPending}
                    onClick={() => review.mutate({ decision: "Rejected", responseNote })}
                  >
                    {review.isPending && review.variables?.decision === "Rejected" ? (
                      <>
                        <span aria-hidden="true" className={spinner} />
                        Rejecting…
                      </>
                    ) : (
                      "Reject request"
                    )}
                  </button>
                  <button
                    type="submit"
                    className={primaryButton}
                    disabled={!canApprove || review.isPending}
                  >
                    {review.isPending && review.variables?.decision === "Approved" ? (
                      <>
                        <span aria-hidden="true" className={spinner} />
                        Approving…
                      </>
                    ) : (
                      "Approve replacement"
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
