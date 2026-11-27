import { Link } from "react-router";
import { useTerms } from "../../terms/queries";
import { Icon } from "../../../shared/ui/Icon";
import { formatCairoDate } from "../../../shared/ui/labels";
import { QueryState } from "../../../shared/ui/QueryState";
import { glassPanel, textLink } from "../../../shared/ui/styles";
import { relevantTerm } from "../home-work";

const dateOptions: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

/** Administrator view of the running (or next) term and its deadlines, in Cairo time. */
export function TermDates({ now }: { now: Date }) {
  const terms = useTerms(true);
  const found = terms.data ? relevantTerm(terms.data, now) : null;
  const date = (value: string) => formatCairoDate(value, dateOptions);
  const rows = found
    ? [
        { label: "Term", value: `${date(found.term.startsAt)} – ${date(found.term.endsAt)}` },
        {
          label: "Teaching",
          value: `${date(found.term.teachingStartsAt)} – ${date(found.term.teachingEndsAt)}`,
        },
        { label: "Advising deadline", at: found.term.advisingDeadline },
        { label: "Swap deadline", at: found.term.swapDeadline },
      ]
    : [];
  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="term-dates-title">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="term-dates-title" className="text-lg font-semibold break-words">
            {found ? found.term.name : "Academic term"}
          </h2>
          {found && (
            <p className="mt-1 text-xs text-muted">
              {found.current ? "Current term" : "Next term"} · Africa/Cairo
            </p>
          )}
        </div>
        <Link to="/terms" className={textLink}>
          Manage terms <Icon name="arrow" />
        </Link>
      </header>
      <div className="mt-4">
        <QueryState
          pending={terms.isPending}
          error={terms.isError}
          retry={() => terms.refetch()}
          variant="compact"
          pendingMessage="Loading academic terms…"
          errorMessage="Could not load academic terms."
        />
      </div>
      {terms.data && !found && (
        <p className="text-sm text-muted">No term is running or scheduled to start.</p>
      )}
      {found && (
        <dl className="grid gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
          {rows.map((row) => {
            const passed = row.at !== undefined && Date.parse(row.at) < now.getTime();
            return (
              <div key={row.label} className="min-w-0">
                <dt className="text-xs text-muted">{row.label}</dt>
                <dd className="mt-1 text-sm font-semibold text-ink tabular-nums">
                  {row.at ? date(row.at) : row.value}
                  {passed && <span className="ml-2 text-xs font-medium text-muted">Passed</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}
