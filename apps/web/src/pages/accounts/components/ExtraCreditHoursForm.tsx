import { useState } from "react";
import {
  useAdvisorExtraHoursRequests,
  useExtraCreditHoursContext,
  useRequestExtraCreditHours,
  useRequestExtraHoursReversal,
  useWithdrawExtraHoursRequest,
} from "../../../shared/api/finance";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { Icon } from "../../../shared/ui/Icon";
import { formatInstant } from "../../../shared/ui/labels";
import { fieldInput, glassButton, primaryButton, spinner } from "../../../shared/ui/styles";
import { ExtraHoursRequestHistory, ExtraHoursStatus } from "../../finance/ExtraHoursRequestHistory";

type ReversalCandidate = {
  id: string;
  status: "paid" | "deferred";
  totalCost: number;
  courseCodes: string;
};

export function canRequestExtraCreditHours(
  role: string | undefined,
  studentType: string | undefined,
) {
  return role === "advisor" && studentType === "advising-student";
}

function money(amount: number) {
  return `${amount.toLocaleString("en-US")} EGP`;
}

export function ExtraCreditHoursForm({ studentId }: { studentId: string }) {
  const context = useExtraCreditHoursContext(studentId);
  const request = useRequestExtraCreditHours(studentId);
  const requests = useAdvisorExtraHoursRequests(studentId);
  const withdraw = useWithdrawExtraHoursRequest(studentId);
  const reversal = useRequestExtraHoursReversal(studentId);
  const [confirmWithdraw, setConfirmWithdraw] = useState<string | null>(null);
  const [withdrawnMessage, setWithdrawnMessage] = useState<string | null>(null);
  const [confirmReversal, setConfirmReversal] = useState<ReversalCandidate | null>(null);
  const [reversalMessage, setReversalMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [requestedHours, setRequestedHours] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    status: "pending";
    requestedHours: number;
    totalCost: number;
    courseCodes: string[];
  } | null>(null);

  const courses = context.data?.courses ?? [];
  const chosen = courses.filter((course) => selected.includes(course.courseCode));
  const selectedHours = chosen.reduce((total, course) => total + course.creditHours, 0);
  const selectedCost = chosen.reduce((total, course) => total + course.subtotal, 0);
  const hoursValue = Number(requestedHours);
  const projected =
    context.data && Number.isInteger(hoursValue)
      ? context.data.currentCreditHours + hoursValue
      : null;

  const toggle = (courseCode: string) => {
    setSubmitted(null);
    setSelected((current) =>
      current.includes(courseCode)
        ? current.filter((code) => code !== courseCode)
        : [...current, courseCode],
    );
  };

  const submit = () => {
    setError(null);
    if (!context.data || context.data.blockedReason) return;
    if (selected.length === 0) {
      setError("Select at least one course.");
      return;
    }
    if (!Number.isInteger(hoursValue) || hoursValue < 1) {
      setError("Enter the requested hours as a whole number.");
      return;
    }
    request.mutate(
      { courseCodes: selected, requestedHours: hoursValue },
      {
        onSuccess: (created) => {
          setSubmitted({
            status: created.status,
            requestedHours: created.requestedHours,
            totalCost: created.totalCost,
            courseCodes: created.courses.map((course) => course.courseCode),
          });
          setError(null);
        },
        onError: (failure) => setError(failure.message),
      },
    );
  };

  return (
    <section
      className="space-y-3 border-t border-line py-5"
      aria-labelledby="extra-credit-hours-title"
    >
      <div>
        <h3 id="extra-credit-hours-title" className="text-sm font-semibold text-ink">
          Request extra credit hours
        </h3>
        <p className="mt-0.5 text-sm text-muted">
          The request stays pending. It does not change the schedule or charge the wallet.
        </p>
      </div>
      {context.isPending ? (
        <p className="text-sm text-muted">Loading extra credit hours...</p>
      ) : null}
      {context.isError ? (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
        >
          {context.error.message}
        </p>
      ) : null}
      {context.data ? (
        <div className="space-y-3">
          <p className="text-sm text-ink tabular-nums">
            Current load {context.data.currentCreditHours} hours
            {context.data.standardAllowance != null
              ? ` · standard allowance ${context.data.standardAllowance}`
              : ""}
            {context.data.maximumTotalHours != null
              ? ` · maximum ${context.data.maximumTotalHours}`
              : ""}
            {context.data.graduatingWithinOneYear ? " · graduating within one year" : ""}
          </p>
          {context.data.blockedReason ? (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
            >
              {context.data.blockedReason}
            </p>
          ) : (
            <>
              <fieldset className="max-h-48 space-y-2 overflow-y-auto" disabled={request.isPending}>
                <legend className="mb-1 text-sm font-semibold text-ink">Courses</legend>
                {courses.map((course) => (
                  <label
                    key={course.courseCode}
                    className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-2 py-1 text-sm text-ink transition-colors duration-150 hover:bg-surface has-[:checked]:bg-wash has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-accent"
                      checked={selected.includes(course.courseCode)}
                      onChange={() => toggle(course.courseCode)}
                    />
                    <span>
                      {course.courseCode} · {course.courseName} · {course.creditHours} hours ·{" "}
                      {course.classification === "repeated" ? "Repeated" : "New"} ·{" "}
                      {money(course.pricePerHour)} per hour
                    </span>
                  </label>
                ))}
              </fieldset>
              <label
                className="block text-sm font-semibold text-ink"
                htmlFor="requested-extra-hours"
              >
                Requested hours
                <input
                  id="requested-extra-hours"
                  className={`${fieldInput} mt-1`}
                  inputMode="numeric"
                  value={requestedHours}
                  disabled={request.isPending}
                  onChange={(event) => {
                    setSubmitted(null);
                    setRequestedHours(event.target.value);
                  }}
                />
              </label>
              <p className="text-sm text-ink tabular-nums">
                Selected course hours {selectedHours}. Estimated price {money(selectedCost)}.
                {projected != null ? ` Projected total ${projected} hours.` : ""}
              </p>
              {error ? (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 motion-safe:animate-rise"
                >
                  {error}
                </p>
              ) : null}
              {submitted ? (
                <p
                  role="status"
                  className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 motion-safe:animate-rise"
                >
                  Request submitted for {submitted.courseCodes.join(", ")} (
                  {submitted.requestedHours} hours, {money(submitted.totalCost)}). Status:{" "}
                  {submitted.status}.
                </p>
              ) : null}
              <button
                type="button"
                className={primaryButton}
                disabled={request.isPending || Boolean(context.data.blockedReason)}
                onClick={submit}
              >
                {request.isPending && <span aria-hidden="true" className={spinner} />}
                {request.isPending ? "Requesting..." : "Request extra credit hours"}
              </button>
            </>
          )}
        </div>
      ) : null}
      <section
        className="space-y-2 border-t border-line pt-3"
        aria-labelledby="extra-hours-own-requests"
      >
        <h4 id="extra-hours-own-requests" className="text-sm font-semibold text-ink">
          Your extra-hours requests
        </h4>
        {requests.isPending ? (
          <p className="text-sm text-muted" role="status">
            Loading your requests…
          </p>
        ) : null}
        {requests.isError ? (
          <div>
            <p className="text-sm text-red-800" role="alert">
              {requests.error.message}
            </p>
            <button
              type="button"
              className={`${glassButton} mt-2`}
              onClick={() => void requests.refetch()}
            >
              Retry loading requests
            </button>
          </div>
        ) : null}
        {requests.data?.length === 0 ? (
          <p className="text-sm text-muted">You have not requested extra hours for this student.</p>
        ) : null}
        {requests.data?.map((item) => (
          <div key={item.id} className="space-y-3 border-t border-line py-3">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 text-sm text-ink">
                <p className="wrap-break-word font-medium">
                  {item.courses
                    .map((course) => `${course.courseCode} ${course.courseName}`)
                    .join(", ")}{" "}
                  · {item.requestedHours} hours · {money(item.totalCost)}
                </p>
                <p className="text-muted">Submitted {formatInstant(item.submittedAt)}</p>
              </div>
              <ExtraHoursStatus status={item.requestHistory.status} />
            </div>
            <ExtraHoursRequestHistory history={item.requestHistory} />
            {item.status === "pending" ? (
              <button
                type="button"
                className={glassButton}
                onClick={() => {
                  withdraw.reset();
                  setWithdrawnMessage(null);
                  setConfirmWithdraw(item.id);
                }}
                disabled={withdraw.isPending}
              >
                Withdraw request
              </button>
            ) : null}
            {(item.status === "paid" || item.status === "deferred") && item.reversalRequestedAt ? (
              <p className="flex items-start gap-2 text-sm font-medium text-ink">
                <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-secondary" />
                <span>
                  Cancellation requested {formatInstant(item.reversalRequestedAt)}. A Coordinator
                  will reverse it.
                </span>
              </p>
            ) : null}
            {(item.status === "paid" || item.status === "deferred") && !item.reversalRequestedAt ? (
              <button
                type="button"
                className={glassButton}
                onClick={() => {
                  reversal.reset();
                  setReversalMessage(null);
                  setConfirmReversal({
                    id: item.id,
                    status: item.status as "paid" | "deferred",
                    totalCost: item.totalCost,
                    courseCodes: item.courses.map((course) => course.courseCode).join(", "),
                  });
                }}
                disabled={reversal.isPending}
              >
                Request cancellation
              </button>
            ) : null}
          </div>
        ))}
      </section>
      {reversalMessage ? (
        <p className="text-sm font-medium text-ink motion-safe:animate-rise" role="status">
          {reversalMessage}
        </p>
      ) : null}
      {confirmReversal ? (
        <Dialog
          labelledBy="request-cancellation-title"
          onClose={() => setConfirmReversal(null)}
          className="max-w-lg"
          dismissible={!reversal.isPending}
        >
          <h2 id="request-cancellation-title" className="text-lg font-semibold text-ink">
            Request cancellation of this extra-hours request?
          </h2>
          <p className="mt-2 text-sm text-muted">
            {confirmReversal.courseCodes} · {money(confirmReversal.totalCost)}.{" "}
            {confirmReversal.status === "paid"
              ? "A Coordinator will refund this amount to the student's wallet and remove the related extra hours."
              : "A Coordinator will remove this amount from the student's next installment without a wallet credit, and remove the related extra hours."}{" "}
            The request stays approved until a Coordinator reverses it.
          </p>
          {reversal.isError ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-800">
              {reversal.error.message}
            </p>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose className={glassButton}>Keep request</DialogClose>
            <button
              type="button"
              className={primaryButton}
              disabled={reversal.isPending}
              onClick={() =>
                reversal.mutate(confirmReversal.id, {
                  onSuccess: () => {
                    setConfirmReversal(null);
                    setReversalMessage(
                      "Cancellation requested. A Coordinator will reverse this request.",
                    );
                  },
                })
              }
            >
              {reversal.isPending && <span aria-hidden="true" className={spinner} />}
              {reversal.isPending ? "Requesting…" : "Request cancellation"}
            </button>
          </div>
        </Dialog>
      ) : null}
      {withdrawnMessage ? (
        <p className="text-sm font-medium text-red-800 motion-safe:animate-rise" role="status">
          {withdrawnMessage}
        </p>
      ) : null}
      {confirmWithdraw ? (
        <Dialog
          labelledBy="withdraw-extra-hours-title"
          onClose={() => setConfirmWithdraw(null)}
          className="max-w-lg"
          dismissible={!withdraw.isPending}
        >
          <h2 id="withdraw-extra-hours-title" className="text-lg font-semibold text-ink">
            Withdraw this extra-hours request?
          </h2>
          <p className="mt-2 text-sm text-muted">
            This removes the request from Coordinator review. A request that has already received a
            decision cannot be withdrawn.
          </p>
          {withdraw.isError ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-800">
              {withdraw.error.message}
            </p>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose className={glassButton}>Keep request</DialogClose>
            <button
              type="button"
              className={primaryButton}
              disabled={withdraw.isPending}
              onClick={() =>
                withdraw.mutate(confirmWithdraw, {
                  onSuccess: () => {
                    setConfirmWithdraw(null);
                    setSubmitted(null);
                    setWithdrawnMessage("Extra-hours request withdrawn.");
                    void requests.refetch();
                  },
                })
              }
            >
              {withdraw.isPending && <span aria-hidden="true" className={spinner} />}
              {withdraw.isPending ? "Withdrawing…" : "Withdraw request"}
            </button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
