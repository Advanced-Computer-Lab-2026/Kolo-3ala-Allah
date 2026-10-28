import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { useWallet } from "../../shared/api/finance";
import { QueryState } from "../../shared/ui/QueryState";
import { formatCairoDate } from "../../shared/ui/labels";
import { glassPanel, pageIntro, pageTitle } from "../../shared/ui/styles";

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
          <h1 className={pageTitle}>Wallet</h1>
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
            <p className="text-xs font-semibold text-muted">Current balance</p>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {money.format(wallet.data.balance)}
            </p>
            <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
              Refunds increase this wallet balance. Approved extra-hours payments made by wallet
              appear as debits.
            </p>
          </section>

          <section className={`${glassPanel} overflow-hidden`} aria-labelledby="wallet-history">
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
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
              <>
                <ul className="divide-y divide-line md:hidden" aria-label="Transactions">
                  {wallet.data.transactions.map((transaction) => (
                    <li key={transaction.id} className="space-y-3 p-4 text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{formatKind(transaction.type)}</span>
                        <span className="font-semibold tabular-nums">
                          {transaction.type === "refund-credit" ? "+" : "-"}
                          {money.format(transaction.amount)}
                        </span>
                      </div>
                      <p className="text-muted">
                        {formatCairoDate(
                          transaction.occurredAt,
                          { dateStyle: "medium", timeStyle: "short" },
                          "en-EG",
                        )}
                      </p>
                      <dl className="space-y-2">
                        <div>
                          <dt className="text-xs text-muted">Related record</dt>
                          <dd className="break-words">
                            {transaction.related.label} ·{" "}
                            {transaction.related.type === "request" ? "Request" : "Payment"}{" "}
                            {transaction.related.id}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Resulting balance</dt>
                          <dd className="font-semibold">
                            {money.format(transaction.resultingBalance)}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
                <div
                  className="hidden overflow-x-auto md:block"
                  role="region"
                  aria-label="Transaction history table, scroll horizontally for all columns"
                  tabIndex={0}
                >
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-line bg-neutral-50 text-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Type</th>
                        <th className="px-4 py-3 font-semibold">Amount</th>
                        <th className="px-4 py-3 font-semibold">Date</th>
                        <th className="px-4 py-3 font-semibold">Related record</th>
                        <th className="px-4 py-3 text-right font-semibold">Resulting balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {wallet.data.transactions.map((transaction) => (
                        <tr key={transaction.id} className="hover:bg-white">
                          <td className="px-4 py-4">
                            <span
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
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
                          <td className="px-4 py-4 text-muted">
                            {formatCairoDate(
                              transaction.occurredAt,
                              { dateStyle: "medium", timeStyle: "short" },
                              "en-EG",
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-semibold text-ink">
                              {transaction.related.label}
                            </div>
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
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
