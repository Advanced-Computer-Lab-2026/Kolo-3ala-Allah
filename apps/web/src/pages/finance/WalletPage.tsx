import { useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import {
  useConfirmInstallment,
  useDeferredCharges,
  useExtraHoursRequests,
  useWallet,
} from "../../shared/api/finance";
import { Icon } from "../../shared/ui/Icon";
import { QueryState } from "../../shared/ui/QueryState";
import { formatCairoDate } from "../../shared/ui/labels";
import { eyebrow, glassPanel, pageIntro, pageSubtitle, pageTitle } from "../../shared/ui/styles";
import { ExtraHoursSettlementCard } from "./components/ExtraHoursSettlementCard";
import { DeferredChargesSection } from "./components/DeferredChargesSection";

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

function formatKind(type: "refund-credit" | "payment-debit") {
  return type === "refund-credit" ? "Refund credit" : "Payment debit";
}

export function WalletPage() {
  const account = useAccount();
  const wallet = useWallet();
  const extraHoursQuery = useExtraHoursRequests();
  const deferredChargesQuery = useDeferredCharges();
  const confirmInstallmentMutation = useConfirmInstallment();

  const [confirmSuccessMessage, setConfirmSuccessMessage] = useState<string | null>(null);
  const [confirmErrorMessage, setConfirmErrorMessage] = useState<string | null>(null);

  if (account.data?.role !== "advising-student") return <Navigate to="/" replace />;

  const handleConfirmInstallment = async (requestId: string) => {
    setConfirmSuccessMessage(null);
    setConfirmErrorMessage(null);
    try {
      const response = await confirmInstallmentMutation.mutateAsync(requestId);
      setConfirmSuccessMessage(
        response.message ??
          "Confirmed! The approved extra-hours amount has been added to your next university installment and your approved hours are now active.",
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to confirm installment deferral.";
      setConfirmErrorMessage(message);
    }
  };

  const requests = extraHoursQuery.data ?? [];
  const deferredCharges = deferredChargesQuery.data ?? [];

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-8">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Student finances</p>
          <h1 className={pageTitle}>Wallet & Deferred Charges</h1>
          <p className={pageSubtitle}>
            Your wallet balance, approved extra credit hours settlement, and next-installment
            deferred charges.
          </p>
        </div>
      </div>

      <QueryState
        pending={wallet.isPending || extraHoursQuery.isPending}
        error={wallet.isError || extraHoursQuery.isError}
        retry={() => {
          wallet.refetch();
          extraHoursQuery.refetch();
          deferredChargesQuery.refetch();
        }}
      />

      {/* REQ-92 Approved Extra Hours Settlement Choices */}
      {requests.length > 0 && (
        <section aria-labelledby="extra-hours-settlement-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="extra-hours-settlement-heading" className="text-base font-bold text-ink">
                Approved Extra Credit Hours & Settlement
              </h2>
              <p className="text-xs text-muted">
                Coordinator-approved extra credit hours available to settle or add to your next
                installment.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {requests.map((request) => (
              <ExtraHoursSettlementCard
                key={request.id}
                request={request}
                onConfirmInstallment={handleConfirmInstallment}
                isConfirming={confirmInstallmentMutation.isPending}
                error={confirmErrorMessage}
                successMessage={confirmSuccessMessage}
              />
            ))}
          </div>
        </section>
      )}

      {/* REQ-92 / REQ-97 Next-Installment Deferred Charges Section */}
      <DeferredChargesSection charges={deferredCharges} />

      {/* REQ-89 Wallet Ledger Section */}
      {wallet.data && (
        <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section className={`${glassPanel} p-6`}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-ink text-white">
                <Icon name="wallet" />
              </span>
              <div>
                <p className="text-xs font-semibold text-muted">Current balance</p>
                <p className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
                  {money.format(wallet.data.balance)}
                </p>
              </div>
            </div>
            <div className="mt-6 rounded-2xl border border-white/80 bg-white/55 p-4 text-sm text-[#555964]">
              Refunds increase this wallet balance. Installment deferred charges are linked directly
              to your next tuition installment and do not deduct from your wallet.
            </div>
          </section>

          <section className={`${glassPanel} overflow-hidden`} aria-labelledby="wallet-history">
            <div className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-4">
              <h2 id="wallet-history" className="text-sm font-semibold text-ink">
                Wallet transaction history
              </h2>
              <span className="text-xs font-semibold text-muted">
                {wallet.data.transactions.length === 1
                  ? "1 transaction"
                  : `${wallet.data.transactions.length} transactions`}
              </span>
            </div>

            {wallet.data.transactions.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-muted">
                No wallet transactions have been recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-white bg-white/50 text-[#62666f]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Related record</th>
                      <th className="px-4 py-3 text-right font-semibold">Resulting balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white">
                    {wallet.data.transactions.map((transaction) => (
                      <tr key={transaction.id} className="hover:bg-white/40">
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              transaction.type === "refund-credit"
                                ? "bg-emerald-500/15 text-emerald-900"
                                : "bg-slate-500/15 text-slate-900"
                            }`}
                          >
                            {formatKind(transaction.type)}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-semibold text-ink">
                          {transaction.type === "refund-credit" ? "+" : "-"}
                          {money.format(transaction.amount)}
                        </td>
                        <td className="px-4 py-4 text-[#555964]">
                          {formatCairoDate(
                            transaction.occurredAt,
                            { dateStyle: "medium", timeStyle: "short" },
                            "en-EG",
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-ink">{transaction.related.label}</div>
                          <div className="text-xs text-muted">
                            {transaction.related.type === "request" ? "Request" : "Payment"}{" "}
                            {transaction.related.id}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-ink">
                          {money.format(transaction.resultingBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
