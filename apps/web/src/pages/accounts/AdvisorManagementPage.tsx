import { useState } from "react";
import { Navigate } from "react-router";
import { glassPanel, pageSubtitle, pageTitle } from "../../shared/ui/styles";
import { useAccount } from "./session";
import { useAddAdvisor, useAdvisorCandidate, useAdvisorOptions, useRemoveAdvisor } from "./queries";

export function AdvisorManagementPage() {
  const account = useAccount();
  const [email, setEmail] = useState("");
  const [lookupRequested, setLookupRequested] = useState(false);
  const [message, setMessage] = useState("");
  const candidate = useAdvisorCandidate(email, lookupRequested);
  const advisors = useAdvisorOptions(account.data?.role === "coordinator");
  const addAdvisor = useAddAdvisor();
  const removeAdvisor = useRemoveAdvisor();

  if (account.isPending) return null;
  if (account.data?.role !== "coordinator") return <Navigate to="/" replace />;

  const lookup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setLookupRequested(true);
    void candidate.refetch();
  };

  const add = async () => {
    try {
      const added = await addAdvisor.mutateAsync(email);
      setMessage(`${added.fullName} was added to the advising system.`);
      setLookupRequested(false);
      setEmail("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add this advisor.");
    }
  };

  const remove = async (advisorEmail: string, fullName: string) => {
    try {
      await removeAdvisor.mutateAsync(advisorEmail);
      setMessage(`${fullName} was removed from the advising system.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove this advisor.");
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1120px] space-y-7">
      <header>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-secondary">
          Coordinator workspace
        </p>
        <h1 className={pageTitle}>Advisor management</h1>
        <p className={pageSubtitle}>Add advisors by their GUC email or remove an active advisor.</p>
      </header>

      {message && (
        <p
          role="status"
          className="rounded-2xl border border-outline-variant bg-white/70 px-4 py-3 text-sm text-ink"
        >
          {message}
        </p>
      )}

      <section className={`${glassPanel} grid gap-7 p-6 md:grid-cols-[1fr_1fr]`}>
        <div>
          <h2 className="text-lg font-bold text-ink">Add an advisor</h2>
          <p className="mt-1 text-sm text-[#62666f]">
            Look up the account first to confirm the person’s name.
          </p>
          <form onSubmit={lookup} className="mt-5 space-y-3">
            <label htmlFor="advisor-email" className="block text-sm font-semibold text-ink">
              GUC email
            </label>
            <input
              id="advisor-email"
              type="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setLookupRequested(false);
              }}
              placeholder="name@guc.edu.eg"
              className="w-full rounded-xl border border-outline-variant bg-white px-4 py-3 text-sm text-ink outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20"
            />
            <button
              type="submit"
              disabled={candidate.isFetching || !email.trim()}
              className="rounded-xl bg-primary-container px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {candidate.isFetching ? "Looking up…" : "Look up account"}
            </button>
          </form>
          {lookupRequested && candidate.isError && (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {candidate.error.message}
            </p>
          )}
          {lookupRequested && candidate.data && (
            <div className="mt-5 rounded-2xl border border-outline-variant bg-white/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#62666f]">
                Account found
              </p>
              <p className="mt-1 font-bold text-ink">{candidate.data.fullName}</p>
              <p className="text-sm text-[#62666f]">{email.trim().toLowerCase()}</p>
              <button
                type="button"
                onClick={() => void add()}
                disabled={addAdvisor.isPending}
                className="mt-4 rounded-xl bg-secondary px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {addAdvisor.isPending ? "Adding…" : "Add advisor"}
              </button>
            </div>
          )}
        </div>

        <div>
          <h2 className="text-lg font-bold text-ink">Active advisors</h2>
          <p className="mt-1 text-sm text-[#62666f]">
            Removing an advisor preserves their past schedule activity.
          </p>
          {advisors.isPending ? (
            <p className="mt-5 text-sm text-[#62666f]">Loading advisors…</p>
          ) : advisors.isError ? (
            <p role="alert" className="mt-5 text-sm text-red-700">
              Could not load active advisors.
            </p>
          ) : advisors.data?.length ? (
            <ul className="mt-4 divide-y divide-outline-variant/70">
              {advisors.data.map((advisor) => (
                <li key={advisor.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{advisor.fullName}</p>
                    <p className="truncate text-xs text-[#62666f]">{advisor.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void remove(advisor.email, advisor.fullName)}
                    disabled={removeAdvisor.isPending}
                    className="shrink-0 rounded-xl border border-outline-variant px-3 py-2 text-xs font-semibold text-ink transition hover:bg-surface-container disabled:opacity-50"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-[#62666f]">There are no active advisors.</p>
          )}
        </div>
      </section>
    </main>
  );
}
