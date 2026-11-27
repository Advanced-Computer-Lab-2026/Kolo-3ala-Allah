import { Link } from "react-router";
import { useAdvisingStudents } from "../../advising/queries";
import { useGraduationPlans } from "../../graduation/queries";
import { useOfferings } from "../../offerings/queries";
import { useStaffSlotChangeRequests } from "../../requests/queries";
import { useTerms } from "../../terms/queries";
import {
  useEligibleSwapRequests,
  useMySlotChangeRequests,
  useMySwapRequests,
} from "../../../shared/api/requests";
import { CountUp } from "../../../shared/ui/CountUp";
import { Icon } from "../../../shared/ui/Icon";
import { glassPanel, iconLean, pressable, skeleton, softIcon } from "../../../shared/ui/styles";
import { countStudentsNeedingAction, relevantTerm, type HomeRole } from "../home-work";
import { usePendingWork } from "../queries";

type WorkQuery = { isPending: boolean; isError: boolean; refetch: () => unknown };
type WorkItem = {
  to: string;
  label: string;
  description: string;
  icon: Parameters<typeof Icon>[0]["name"];
  query: WorkQuery;
  count: number | undefined;
};

/** Counts of real, actionable items for the role; each row opens the page where it is handled. */
export function OpenWork({ role, userId, now }: { role: HomeRole; userId: string; now: Date }) {
  const coordinator = role === "coordinator";
  const advisor = role === "advisor";
  const administrator = role === "administrator";
  const normalStudent = role === "normal-student";
  const advisingStudent = role === "advising-student";

  const pendingWork = usePendingWork(coordinator);
  const slotChanges = useStaffSlotChangeRequests(coordinator || advisor, { status: "Pending" });
  const submittedPlans = useGraduationPlans(coordinator, { status: "submitted" });
  const draftPlans = useGraduationPlans(advisor, { status: "draft" });
  const advisees = useAdvisingStudents("", {}, advisor);
  const mySwaps = useMySwapRequests(normalStudent);
  const swapOffers = useEligibleSwapRequests(normalStudent);
  const mySlotChanges = useMySlotChangeRequests(advisingStudent);
  const terms = useTerms(administrator);
  const term = terms.data ? relevantTerm(terms.data, now) : null;
  const offerings = useOfferings(administrator && term ? term.term.id : null);

  const items: WorkItem[] = [];
  if (coordinator)
    items.push(
      {
        to: "/pending-work",
        label: "Students needing action",
        description: "Open requests or a blocking step in their schedule workflow.",
        icon: "list",
        query: pendingWork,
        count: pendingWork.data && countStudentsNeedingAction(pendingWork.data),
      },
      {
        to: "/slot-change-requests",
        label: "Pending slot-change requests",
        description: "Advising students waiting for a decision on a slot change.",
        icon: "swap",
        query: slotChanges,
        count: slotChanges.data?.length,
      },
      {
        to: "/graduation-plans",
        label: "Submitted graduation plans",
        description: "Plans from advisors waiting to be accepted or rejected.",
        icon: "file",
        query: submittedPlans,
        count: submittedPlans.data?.length,
      },
    );
  if (advisor)
    items.push(
      {
        to: "/slot-change-requests",
        label: "Pending slot-change requests",
        description: "Requests from your advising students waiting for a decision.",
        icon: "swap",
        query: slotChanges,
        count: slotChanges.data?.length,
      },
      {
        to: "/advising",
        label: "Your advisees not yet processed",
        description: "Assigned advising students whose schedule is not processed.",
        icon: "person",
        query: advisees,
        count: advisees.data?.filter(
          (student) =>
            student.assignedAdvisor?.id === userId && student.schedule.status !== "processed",
        ).length,
      },
      {
        to: "/graduation-plans",
        label: "Draft graduation plans",
        description: "Plans you created that are not yet submitted.",
        icon: "file",
        query: draftPlans,
        count: draftPlans.data?.length,
      },
    );
  if (administrator && term)
    items.push({
      to: "/offerings",
      label: `Unpublished offerings in ${term.term.name}`,
      description: "Students cannot see an offering until it is published.",
      icon: "layers",
      query: offerings,
      count: offerings.data?.filter((offering) => !offering.published).length,
    });
  if (normalStudent)
    items.push(
      {
        to: "/requests",
        label: "Your open swap requests",
        description: "Waiting for another student to accept the swap.",
        icon: "swap",
        query: mySwaps,
        count: mySwaps.data?.filter((request) => request.status === "Open").length,
      },
      {
        to: "/requests",
        label: "Swap requests you could accept",
        description: "Open requests from students who want your group.",
        icon: "users",
        query: swapOffers,
        count: swapOffers.data?.length,
      },
    );
  if (advisingStudent)
    items.push({
      to: "/schedule",
      label: "Pending slot-change requests",
      description: "Your requests waiting for a staff decision.",
      icon: "swap",
      query: mySlotChanges,
      count: mySlotChanges.data?.filter((request) => request.status === "Pending").length,
    });

  if (items.length === 0) return null;
  const student = normalStudent || advisingStudent;
  return (
    <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="open-work-title">
      <h2 id="open-work-title" className="text-lg font-semibold">
        {student ? "Your requests" : "Open work"}
      </h2>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {items.map((item) => (
          <li key={item.label} className="flex flex-wrap items-center gap-x-3">
            <Link
              to={item.to}
              className="group -mx-2 flex min-h-16 min-w-0 flex-1 items-center gap-4 rounded-lg px-2 py-3 transition-[background-color] duration-150 ease-out hover:bg-surface/70"
            >
              <span className={softIcon}>
                <Icon name={item.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold break-words text-ink">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  {item.description}
                </span>
              </span>
              <WorkCount item={item} />
              <Icon name="arrow" className={`${iconLean} size-4 text-muted`} />
            </Link>
            {item.query.isError && (
              <button
                type="button"
                className={`${pressable} min-h-11 cursor-pointer text-sm font-semibold text-secondary underline decoration-accent/30 underline-offset-4 hover:decoration-accent`}
                onClick={() => item.query.refetch()}
                aria-label={`Retry loading ${item.label.toLowerCase()}`}
              >
                Retry
              </button>
            )}
          </li>
        ))}
      </ul>
      {administrator && terms.isError && (
        <p role="alert" className="mt-3 text-xs text-muted">
          Could not load academic terms, so offering counts are unavailable.
        </p>
      )}
    </section>
  );
}

function WorkCount({ item }: { item: WorkItem }) {
  if (item.query.isError)
    return (
      <span className="shrink-0 text-xs text-muted" role="status">
        Could not load
      </span>
    );
  if (item.count === undefined)
    return (
      <span className="shrink-0" role="status">
        <span className={`${skeleton} block h-7 w-8`} aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </span>
    );
  return (
    <span
      className={`shrink-0 text-2xl font-semibold ${item.count === 0 ? "text-muted" : "text-ink"}`}
    >
      <CountUp value={item.count} />
    </span>
  );
}
