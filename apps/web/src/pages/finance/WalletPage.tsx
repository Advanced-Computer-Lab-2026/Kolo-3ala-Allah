import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { useWallet } from "../../shared/api/finance";
import { Icon } from "../../shared/ui/Icon";
import { QueryState } from "../../shared/ui/QueryState";
import { formatCairoDate } from "../../shared/ui/labels";
import { eyebrow, glassPanel, pageIntro, pageSubtitle, pageTitle } from "../../shared/ui/styles";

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

  if (account.data?.role !== "advising-student") return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Student finances</p>
          <h1 className={pageTitle}>Wallet</h1>
          <p className={pageSubtitle}>Your balance and extra-hours payment ledger.</p>
        </div>
      </div>

      <QueryState
        pending={wallet.isPending}
        error={wallet.isError}
        retry={() => wallet.refetch()}
      />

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
              Refunds increase this wallet balance. Approved extra-hours payments made by wallet
              appear as debits.
            </div>
          </section>

          <section className={`${glassPanel} overflow-hidden`} aria-labelledby="wallet-history">
            <div className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-4">
              <h2 id="wallet-history" className="text-sm font-semibold text-ink">
                Transaction history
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
