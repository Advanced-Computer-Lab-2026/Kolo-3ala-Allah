import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { canCreateTerms } from "../terms/term-form";
import { useTerms } from "../terms/queries";
import { humanize } from "../../shared/ui/labels";
import { QueryState } from "../../shared/ui/QueryState";
import {
  detailLabel,
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { CreateOfferingForm } from "./components/CreateOfferingForm";
import { dayNames } from "./offering-form";
import { useOfferingDetail, useOfferings, type OfferingDetail } from "./queries";

function CapacityMeter({
  assignedStudentCount,
  maximumCapacity,
  remainingCapacity,
}: {
  assignedStudentCount: number;
  maximumCapacity: number;
  remainingCapacity: number;
}) {
  const percent =
    maximumCapacity > 0 ? Math.min(100, (assignedStudentCount / maximumCapacity) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-muted">
        <span>
          {assignedStudentCount}/{maximumCapacity} assigned
        </span>
        <span>{remainingCapacity} remaining</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/75">
        <span
          className="block h-full rounded-full bg-ink"
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function DetailStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-white/80 bg-white/60 p-4">
      <span className={detailLabel}>{label}</span>
      <strong className="text-sm font-semibold">{value}</strong>
    </div>
  );
}

function OfferingDetailView({ offering }: { offering: OfferingDetail }) {
  return (
    <section className={`${glassPanel} min-w-0 p-6`} aria-labelledby="offering-detail-heading">
      <div className="mb-6 flex items-start justify-between gap-5 max-[760px]:flex-col">
        <div>
          <p className={eyebrow}>Offering detail</p>
          <h2 id="offering-detail-heading" className="text-2xl font-semibold tracking-[-0.03em]">
            {offering.course.code}
          </h2>
          <p className="text-sm text-muted">{offering.course.name}</p>
        </div>
        <span className="rounded-full border border-white bg-white/70 px-3 py-1.5 text-[11px] font-semibold">
          {offering.published ? "Published" : "Draft"}
        </span>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailStat label="Faculty" value={offering.course.faculty ?? "Unknown"} />
        <DetailStat
          label="Course type"
          value={offering.course.courseType ? humanize(offering.course.courseType) : "Unknown"}
        />
        <DetailStat label="Credit hours" value={offering.course.creditHours ?? "Unknown"} />
        <DetailStat label="Revision" value={offering.revision} />
      </div>

      <div className="mb-6 rounded-2xl border border-white/80 bg-white/55 p-4">
        <span className={detailLabel}>Total capacity</span>
        <CapacityMeter
          assignedStudentCount={offering.assignedStudentCount}
          maximumCapacity={offering.maximumCapacity}
          remainingCapacity={offering.remainingCapacity}
        />
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className={eyebrow}>Instructors</h3>
          {offering.instructors.length > 0 ? (
            <ul className="grid gap-2">
              {offering.instructors.map((instructor) => (
                <li key={instructor} className="rounded-xl bg-white/55 px-3 py-2 text-sm">
                  {instructor}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">No instructors assigned.</p>
          )}
        </div>
        <div>
          <h3 className={eyebrow}>Eligible groups</h3>
          {offering.eligibleGroups.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {offering.eligibleGroups.map((group) => (
                <li
                  key={`${group.major}-${group.semester}`}
                  className="rounded-xl bg-white/55 px-3 py-2 text-xs font-semibold"
                >
                  {group.major} · Semester {group.semester}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">No eligible groups configured.</p>
          )}
        </div>
      </div>

      <h3 className={eyebrow}>Slots</h3>
      {offering.slots.length === 0 ? (
        <p className="text-xs text-muted">No slots configured for this offering.</p>
      ) : (
        <div className="grid gap-3">
          {offering.slots.map((slot) => (
            <article key={slot.id} className="rounded-2xl border border-white/80 bg-white/60 p-4">
              <div className="mb-3 flex items-start justify-between gap-4 max-[650px]:flex-col">
                <div>
                  <h4 className="text-sm font-semibold">
                    {humanize(slot.component)} · Group {slot.groupNumber} · Session{" "}
                    {slot.sessionNumber}
                  </h4>
                  <p className="text-xs text-muted">
                    {dayNames[slot.day]} · {slot.startTime}–{slot.endTime} · {slot.room}
                  </p>
                </div>
                <span className="text-xs text-muted">{slot.instructor ?? "No instructor"}</span>
              </div>
              <CapacityMeter
                assignedStudentCount={slot.assignedStudentCount}
                maximumCapacity={slot.maximumCapacity}
                remainingCapacity={slot.remainingCapacity}
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function OfferingsPage() {
  const account = useAccount();
  const isAdministrator = canCreateTerms(account.data?.role);
  const terms = useTerms(isAdministrator);
  const [selectedTermId, setSelectedTermId] = useState("");
  const offerings = useOfferings(selectedTermId || null);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(null);
  const selectedOffering = useMemo(
    () => offerings.data?.find((offering) => offering.id === selectedOfferingId) ?? null,
    [offerings.data, selectedOfferingId],
  );
  const detail = useOfferingDetail(selectedOfferingId);

  useEffect(() => {
    if (!selectedTermId && terms.data?.[0]) setSelectedTermId(terms.data[0].id);
  }, [selectedTermId, terms.data]);

  useEffect(() => {
    if (!offerings.data) return;
    if (!offerings.data.some((offering) => offering.id === selectedOfferingId)) {
      setSelectedOfferingId(offerings.data[0]?.id ?? null);
    }
  }, [offerings.data, selectedOfferingId]);

  if (!isAdministrator) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Course catalog</p>
          <h1 className={pageTitle}>Course offerings</h1>
          <p className={pageSubtitle}>
            Review the offerings, eligibility, capacity and weekly slots for an academic term.
          </p>
        </div>
      </div>

      <section className={`${glassPanel} mb-6 p-5`} aria-labelledby="term-selection-heading">
        <label id="term-selection-heading" className={eyebrow} htmlFor="offerings-term">
          Academic term
        </label>
        <QueryState pending={terms.isPending} error={terms.isError} retry={() => terms.refetch()} />
        {terms.data && (
          <select
            id="offerings-term"
            className="w-full max-w-[420px] rounded-xl border border-white bg-white/75 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
            value={selectedTermId}
            onChange={(event) => {
              setSelectedTermId(event.target.value);
              setSelectedOfferingId(null);
            }}
          >
            {terms.data.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name} · {term.academicYear} · {humanize(term.season)}
              </option>
            ))}
          </select>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.6fr)]">
        <section className={`${glassPanel} h-fit p-5`} aria-labelledby="offerings-list-heading">
          <h2 id="offerings-list-heading" className={eyebrow}>
            Offerings
          </h2>
          <QueryState
            pending={offerings.isPending}
            error={offerings.isError}
            retry={() => offerings.refetch()}
          />
          {selectedTermId && offerings.data?.length === 0 && (
            <p className="text-xs text-muted">No course offerings exist for this term yet.</p>
          )}
          {offerings.data && offerings.data.length > 0 && (
            <ul className="grid gap-2.5">
              {offerings.data.map((offering) => {
                const selected = offering.id === selectedOfferingId;
                return (
                  <li key={offering.id}>
                    <button
                      type="button"
                      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-white bg-white/95 shadow-[0_3px_10px_#090a0f0a]"
                          : "border-white/80 bg-white/55 hover:bg-white/80"
                      }`}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => setSelectedOfferingId(offering.id)}
                    >
                      <span className="block text-sm font-semibold">{offering.course.code}</span>
                      <span className="block truncate text-xs text-muted">
                        {offering.course.name}
                      </span>
                      <span className="mt-3 block">
                        <CapacityMeter
                          assignedStudentCount={offering.assignedStudentCount}
                          maximumCapacity={offering.maximumCapacity}
                          remainingCapacity={offering.remainingCapacity}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div>
          <QueryState
            pending={detail.isPending}
            error={detail.isError}
            retry={() => detail.refetch()}
          />
          {!selectedOfferingId && !detail.isPending && (
            <section className={`${glassPanel} p-8 text-sm text-muted`}>
              Select an offering to view its details.
            </section>
          )}
          {detail.data && <OfferingDetailView offering={detail.data} />}
          {selectedOffering && !detail.data && detail.isPending && (
            <div className="sr-only" aria-live="polite">
              Loading {selectedOffering.course.code}
            </div>
          )}
          {detail.isError && (
            <button className={`${glassButton} mt-4`} onClick={() => detail.refetch()}>
              Reload offering
            </button>
          )}
        </div>
      </div>

      {terms.data && (
        <CreateOfferingForm
          terms={terms.data}
          defaultTermId={selectedTermId}
          onCreated={(offering) => {
            setSelectedTermId(offering.academicTermId);
            setSelectedOfferingId(offering.id);
          }}
        />
      )}
    </div>
  );
}
