import type { DeferredChargeView } from "../../../shared/api/finance";
import { formatCairoDate } from "../../../shared/ui/labels";
import { glassPanel } from "../../../shared/ui/styles";

const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

export function DeferredChargesSection({ charges }: { charges: DeferredChargeView[] }) {
  return (
    <section
      className={`${glassPanel} overflow-hidden`}
      aria-labelledby="deferred-charges-heading"
      data-testid="deferred-charges-section"
    >
      <div className="flex items-center justify-between gap-4 border-b border-white/80 px-5 py-4">
        <div>
          <h2 id="deferred-charges-heading" className="text-sm font-semibold text-ink">
            Next-Installment Deferred Charges
          </h2>
          <p className="text-xs text-muted">
            Charges linked to your upcoming university installments for approved extra credit hours.
          </p>
        </div>
        <span className="text-xs font-semibold text-muted">
          {charges.length === 1 ? "1 deferred charge" : `${charges.length} deferred charges`}
        </span>
      </div>

      {charges.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">
          No deferred installment charges recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-white bg-white/50 text-[#62666f]">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Installment</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Confirmed Date</th>
                <th className="px-4 py-3 font-semibold">Settlement Note</th>
                <th className="px-4 py-3 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white">
              {charges.map((charge) => (
                <tr key={charge.id} className="hover:bg-white/40">
                  <td className="px-4 py-4 font-mono text-xs font-bold text-ink">
                    {charge.reference}
                  </td>
                  <td className="px-4 py-4 font-semibold text-ink">{charge.installmentName}</td>
                  <td className="px-4 py-4 font-bold text-ink">{money.format(charge.amount)}</td>
                  <td className="px-4 py-4 text-[#555964]">
                    {formatCairoDate(
                      charge.confirmedAt,
                      { dateStyle: "medium", timeStyle: "short" },
                      "en-EG",
                    )}
                  </td>
                  <td className="px-4 py-4 text-xs text-muted">
                    Deferred to installment · Not charged to wallet
                  </td>
                  <td className="px-4 py-4 text-right">
                    <span
                      className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        charge.status === "outstanding"
                          ? "bg-amber-500/15 text-amber-900 border border-amber-300"
                          : charge.status === "paid"
                            ? "bg-emerald-500/15 text-emerald-900 border border-emerald-300"
                            : "bg-slate-500/15 text-slate-900"
                      }`}
                    >
                      {charge.status.charAt(0).toUpperCase() + charge.status.slice(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
