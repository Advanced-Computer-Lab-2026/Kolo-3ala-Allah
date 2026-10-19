import { useState } from "react";
import type { ExtraHoursRequestView } from "../../../shared/api/finance";
import { Icon } from "../../../shared/ui/Icon";
import { formatCairoDate } from "../../../shared/ui/labels";
import { glassButton, glassPanel } from "../../../shared/ui/styles";

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

export function ExtraHoursSettlementCard({
  request,
  onConfirmInstallment,
  isConfirming,
  error,
  successMessage,
}: {
  request: ExtraHoursRequestView;
  onConfirmInstallment: (requestId: string) => Promise<void> | void;
  isConfirming: boolean;
  error?: string | null;
  successMessage?: string | null;
}) {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const isAwaitingPayment = request.status === "Awaiting Payment Choice";
  const isDeferred = request.status === "Deferred to Next Installment";

  const statusBadge = isAwaitingPayment
    ? "border-amber-200 bg-amber-50 text-amber-800"
    : isDeferred
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-slate-200 bg-slate-100 text-slate-700";

  return (
    <article
      className={`${glassPanel} p-6 relative overflow-hidden`}
      aria-label={`Extra hours request ${request.id}`}
      data-testid={`extra-hours-card-${request.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/5 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Approved Extra Hours · Term {request.academicTermId}
          </span>
          <h2 className="mt-1 text-lg font-bold text-ink">
            {request.requestedHours} Extra Credit Hours
          </h2>
          {request.coordinatorNote && (
            <p className="mt-1 text-xs text-[#555964] italic">
              Coordinator Note: &ldquo;{request.coordinatorNote}&rdquo;
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold ${statusBadge}`}
            data-testid="request-status-badge"
          >
            {request.status}
          </span>
        </div>
      </div>

      {/* Itemized Courses */}
      <div className="mt-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2">
          Itemized Course Breakdown
        </h3>
        <div className="overflow-x-auto rounded-xl border border-white/80 bg-white/50">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-black/5 bg-black/5 text-[#62666f]">
              <tr>
                <th className="px-3 py-2 font-semibold">Course</th>
                <th className="px-3 py-2 font-semibold">Type</th>
                <th className="px-3 py-2 font-semibold">Credit Hours</th>
                <th className="px-3 py-2 font-semibold">Rate</th>
                <th className="px-3 py-2 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {request.courses.map((course) => (
                <tr key={course.courseCode}>
                  <td className="px-3 py-2.5 font-bold text-ink">
                    {course.courseCode}
                    {course.courseName && (
                      <span className="block text-[11px] font-normal text-muted">
                        {course.courseName}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        course.courseType === "repeated"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-blue-100 text-blue-900"
                      }`}
                    >
                      {course.courseType === "repeated" ? "Repeated Course" : "New Course"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-ink">{course.creditHours} hrs</td>
                  <td className="px-3 py-2.5 text-muted">{money.format(course.pricePerHour)}/hr</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-ink">
                    {money.format(course.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-black/10 bg-black/[0.02]">
              <tr>
                <td colSpan={4} className="px-3 py-2.5 text-right font-bold text-ink">
                  Total Approved Amount:
                </td>
                <td className="px-3 py-2.5 text-right text-sm font-extrabold text-ink">
                  {money.format(request.totalCost)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Settlement Choice Area */}
      {isAwaitingPayment && (
        <div className="mt-5 rounded-2xl border border-amber-300/80 bg-amber-50/60 p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <Icon name="calendar" />
                <span>Next University Installment Option</span>
              </div>
              <p className="text-xs text-amber-950/80 max-w-xl">
                Add this approved extra-hours amount (
                <strong>{money.format(request.totalCost)}</strong>) to your next university
                installment. Confirmation creates an outstanding deferred charge linked to your next
                installment and{" "}
                <strong>immediately activates your approved hours and courses</strong>. The amount
                will <strong>not</strong> be charged to your wallet or gateway.
              </p>
            </div>
            <button
              type="button"
              className={`${glassButton} shrink-0 bg-ink text-white hover:bg-black font-semibold text-xs`}
              onClick={() => setShowConfirmModal(true)}
              data-testid="btn-open-confirm-installment"
            >
              <Icon name="check" />
              Confirm Add to Next Installment
            </button>
          </div>
        </div>
      )}

      {isDeferred && (
        <div className="mt-5 rounded-2xl border border-emerald-300/80 bg-emerald-50/70 p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white">
              <Icon name="check" />
            </span>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-emerald-950">
                Deferred to Next University Installment
              </h4>
              <p className="text-xs text-emerald-900">
                The approved amount of <strong>{money.format(request.totalCost)}</strong> has been
                added as an outstanding deferred charge to your next installment. Your approved
                extra credit hours and registered courses are now <strong>active</strong> on your
                schedule.
              </p>
              {request.confirmedAt && (
                <p className="text-[11px] text-emerald-800">
                  Confirmed on:{" "}
                  {formatCairoDate(
                    request.confirmedAt,
                    { dateStyle: "medium", timeStyle: "short" },
                    "en-EG",
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 font-medium">
          {successMessage}
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-3xl border border-white/90 bg-surface/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <div className="flex items-center gap-2">
                <span className="grid size-9 place-items-center rounded-xl bg-ink text-white">
                  <Icon name="calendar" />
                </span>
                <h3 id="confirm-modal-title" className="text-base font-bold text-ink">
                  Confirm Installment Deferral
                </h3>
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-muted hover:bg-black/5"
                onClick={() => setShowConfirmModal(false)}
                aria-label="Close confirmation dialog"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#555964]">
              <p>
                You are confirming that the approved extra-hours fee will be deferred and added to
                your upcoming university installment:
              </p>

              <div className="rounded-2xl border border-black/5 bg-white/70 p-4 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-muted font-medium">Amount to add to installment:</span>
                  <span className="text-base font-extrabold text-ink">
                    {money.format(request.totalCost)}
                  </span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-muted font-medium">Approved extra credit hours:</span>
                  <span className="font-bold text-ink">{request.requestedHours} hrs</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className="text-muted font-medium">Approved course additions:</span>
                  <span className="font-mono font-bold text-ink">
                    {request.courses.map((c) => c.courseCode).join(", ")}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-black/5">
                  <span className="text-muted font-medium">Wallet charge:</span>
                  <span className="font-semibold text-emerald-800">
                    EGP 0.00 (No deduction from wallet)
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>Mandatory Rule:</strong> Confirmation creates an outstanding deferred charge
                linked to the next installment and immediately activates the approved hours and
                courses. The amount must not also be charged to the wallet or gateway.
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                className={glassButton}
                onClick={() => setShowConfirmModal(false)}
                disabled={isConfirming}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${glassButton} bg-ink text-white hover:bg-black font-semibold`}
                disabled={isConfirming}
                onClick={async () => {
                  await onConfirmInstallment(request.id);
                  setShowConfirmModal(false);
                }}
                data-testid="btn-submit-confirm-installment"
              >
                {isConfirming ? "Confirming…" : "Confirm Deferral"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
