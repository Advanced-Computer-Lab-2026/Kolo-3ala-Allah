import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { canCreateTerms } from "../terms/term-form";
import { useTerms } from "../terms/queries";
import { humanize } from "../../shared/ui/labels";
import { QueryState } from "../../shared/ui/QueryState";
import { eyebrow, glassPanel, pageIntro, pageSubtitle, pageTitle } from "../../shared/ui/styles";
import { CreateOfferingForm } from "./components/CreateOfferingForm";
import {
  CapacityMeter,
  OfferingDetailView,
  type OfferingFeedback,
} from "./components/OfferingDetailPanel";
import {
  useDeleteOffering,
  useDeleteOfferingSlot,
  useOfferingDetail,
  useOfferings,
  useSetOfferingPublication,
  useUpdateOffering,
} from "./queries";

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
  const selectedDetail = detail.data?.id === selectedOfferingId ? detail.data : null;
  const update = useUpdateOffering(selectedTermId || null);
  const removeOffering = useDeleteOffering();
  const removeSlot = useDeleteOfferingSlot(selectedTermId || null);
  const publication = useSetOfferingPublication(selectedTermId || null);
  const mutating =
    update.isPending || removeOffering.isPending || removeSlot.isPending || publication.isPending;
  const [operationMessage, setOperationMessage] = useState<{
    offeringId: string;
    feedback: OfferingFeedback;
  } | null>(null);

  useEffect(() => {
    if (!selectedTermId && terms.data?.[0]) setSelectedTermId(terms.data[0].id);
  }, [selectedTermId, terms.data]);

  useEffect(() => {
    if (!offerings.data) return;
    if (!offerings.data.some((offering) => offering.id === selectedOfferingId)) {
      setSelectedOfferingId(offerings.data[0]?.id ?? null);
    }
  }, [offerings.data, selectedOfferingId]);

  useEffect(() => {
    setOperationMessage(null);
  }, [selectedOfferingId]);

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
        {terms.data?.length === 0 && (
          <p className="text-sm text-muted">No academic terms have been created yet.</p>
        )}
        {terms.data && terms.data.length > 0 && (
          <select
            id="offerings-term"
            className="w-full max-w-[420px] rounded-xl border border-white bg-white/75 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
            value={selectedTermId}
            disabled={mutating}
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
            pending={Boolean(selectedTermId) && offerings.isPending}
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
                      disabled={mutating}
                      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-white bg-white/95 shadow-[0_3px_10px_#090a0f0a]"
                          : "border-white/80 bg-white/55 hover:bg-white/80"
                      }`}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => setSelectedOfferingId(offering.id)}
                    >
                      <span className="block text-sm font-semibold">{offering.course.code}</span>
                      <span className="block text-xs text-muted">
                        {offering.published ? "Published" : "Draft"} · {offering.slotCount} slots
                      </span>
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
            pending={Boolean(selectedOfferingId) && detail.isPending}
            error={detail.isError}
            retry={() => detail.refetch()}
          />
          {!selectedOfferingId && (
            <section className={`${glassPanel} p-8 text-sm text-muted`}>
              Select an offering to view its details.
            </section>
          )}
          {selectedDetail && (
            <OfferingDetailView
              key={selectedDetail.id}
              offering={selectedDetail}
              saving={update.isPending}
              deleting={removeOffering.isPending || removeSlot.isPending}
              publishing={publication.isPending}
              onChangePublication={(published) => {
                if (publication.isPending) return;
                const offeringId = selectedDetail.id;
                setOperationMessage(null);
                publication.mutate(
                  { offeringId, published },
                  {
                    onError: (error) =>
                      setOperationMessage({
                        offeringId,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
              feedback={
                operationMessage?.offeringId === selectedDetail.id
                  ? operationMessage.feedback
                  : null
              }
              onFeedback={(feedback) =>
                setOperationMessage(feedback ? { offeringId: selectedDetail.id, feedback } : null)
              }
              onSave={(body, afterSave) =>
                update.mutate(
                  { offeringId: selectedDetail.id, body },
                  {
                    onSuccess: (updated) => {
                      setOperationMessage(null);
                      afterSave(updated);
                    },
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: selectedDetail.id,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                )
              }
              onDeleteOffering={() => {
                if (selectedDetail.assignedStudentCount > 0) {
                  const message =
                    "This offering has assigned students. Move or remove those assignments before deleting it.";
                  setOperationMessage({
                    offeringId: selectedDetail.id,
                    feedback: { kind: "error", text: message },
                  });
                  return;
                }
                if (
                  !window.confirm(
                    `Delete the ${selectedDetail.course.code} offering? This cannot be undone.`,
                  )
                )
                  return;
                const deletedOfferingId = selectedDetail.id;
                setOperationMessage(null);
                removeOffering.mutate(
                  {
                    offeringId: deletedOfferingId,
                    academicTermId: selectedDetail.academicTermId,
                    courseCode: selectedDetail.course.code,
                  },
                  {
                    onSuccess: () => setSelectedOfferingId(null),
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: deletedOfferingId,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
              onDeleteSlot={(slotId) => {
                const slot = selectedDetail.slots.find((item) => item.id === slotId);
                if ((slot?.assignedStudentCount ?? 0) > 0) {
                  const message =
                    "This slot has assigned students. Move or remove those assignments before deleting it.";
                  setOperationMessage({
                    offeringId: selectedDetail.id,
                    feedback: { kind: "error", text: message },
                  });
                  return;
                }
                if (!window.confirm(`Delete slot ${slotId}? This cannot be undone.`)) return;
                setOperationMessage(null);
                removeSlot.mutate(
                  { offeringId: selectedDetail.id, slotId },
                  {
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: selectedDetail.id,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
            />
          )}
          {selectedOffering && !selectedDetail && detail.isPending && (
            <div className="sr-only" aria-live="polite">
              Loading {selectedOffering.course.code}
            </div>
          )}
        </div>
      </div>

      {terms.data && terms.data.length > 0 && (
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
