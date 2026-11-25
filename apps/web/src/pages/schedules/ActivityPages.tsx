import { historyCsv } from "./history-csv";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { useAccount } from "../accounts/session";
import { apiClient } from "../../shared/api/client";
import {
  badge,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  iconLift,
  iconLeanBack,
  inputIcon,
  pageTitle,
  spinner,
  textLink,
} from "../../shared/ui/styles";
import { Icon } from "../../shared/ui/Icon";
import { formatInstant, humanize } from "../../shared/ui/labels";

export function PendingWorkPage() {
  const account = useAccount();
  const [group, setGroup] = useState("student type");
  const work = useQuery({
    queryKey: ["pending-work"],
    enabled: account.data?.role === "coordinator",
    queryFn: async () => {
      const result = await apiClient.GET("/api/schedules/pending-work");
      if (result.error || !result.data) throw new Error("Could not load pending work.");
      return result.data;
    },
  });
  if (account.data && account.data.role !== "coordinator") return <Navigate to="/" replace />;
  const groups = new Map<string, NonNullable<typeof work.data>>();
  for (const student of work.data ?? []) {
    const names =
      group === "advisor"
        ? [
            student.assignedAdvisor
              ? `${student.assignedAdvisor.id}|${student.assignedAdvisor.fullName} · ${student.assignedAdvisor.email}`
              : "none|No advisor",
          ]
        : group === "request type"
          ? [
              ...new Set([
                ...student.requests.map((r) => r.type),
                ...(student.workCategory ? [student.workCategory] : []),
              ]),
              ...(!student.requests.length && !student.workCategory ? ["No requests"] : []),
            ]
          : [humanize(student.studentType)];
    for (const name of names) groups.set(name, [...(groups.get(name) ?? []), student]);
  }
  return (
    <div className={`mx-auto w-full max-w-[1280px] space-y-5`}>
      <h1 className={pageTitle}>Pending work</h1>
      <label className="block max-w-xs text-sm font-medium">
        Group by
        <select
          className={`${fieldInput} mt-1`}
          value={group}
          onChange={(event) => setGroup(event.target.value)}
        >
          <option>student type</option>
          <option>request type</option>
          <option>advisor</option>
        </select>
      </label>
      {work.isPending && <p role="status">Loading pending work…</p>}
      {work.isError && (
        <p role="alert">
          Could not load pending work.{" "}
          <button className={glassButton} onClick={() => void work.refetch()}>
            Try again
          </button>
        </p>
      )}
      {work.data?.length === 0 && <p>No students found.</p>}
      {[...groups]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, students]) => (
          <section key={name} className={`${glassPanel} p-4 sm:p-6`}>
            <h2 className="text-lg font-semibold wrap-anywhere">
              {group === "advisor" ? name.slice(name.indexOf("|") + 1) : name}
            </h2>
            <ul className="divide-y divide-line">
              {students.map((student) => (
                <li key={student.id} className="space-y-1 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {student.fullName}{" "}
                      <span className="font-normal text-muted">
                        {student.studentId ?? "ID not recorded"}
                      </span>
                    </p>
                    <span className={badge.neutral}>{humanize(student.schedule.status)}</span>
                  </div>
                  <p className="text-sm text-muted">
                    {student.schedule.blockingStep ? `${student.schedule.blockingStep} · ` : ""}
                    Advisor: {student.assignedAdvisor?.fullName ?? "—"}
                  </p>
                  {student.requests.map((request, index) => (
                    <p className="text-sm" key={`${request.updatedAt}-${index}`}>
                      {request.type}: {request.status} · {request.detail}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}

export function ScheduleHistoryPage() {
  const account = useAccount();
  const [params, setParams] = useSearchParams();
  const [exportPending, setExportPending] = useState(false);
  const [exportError, setExportError] = useState(false);
  const query = {
    studentUserId: params.get("studentUserId") || undefined,
    action: (params.get("action") || undefined) as "processed" | "reopened" | undefined,
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
    search: params.get("search") || undefined,
  };
  const history = useQuery({
    queryKey: ["schedule-history", query],
    enabled: ["coordinator", "administrator"].includes(account.data?.role ?? ""),
    queryFn: async () => {
      const result = await apiClient.GET("/api/schedules/history", {
        params: {
          query: Object.fromEntries(
            Object.entries(query).filter(([, value]) => value !== undefined),
          ) as {
            studentUserId?: string;
            action?: "processed" | "reopened";
            from?: string;
            to?: string;
            search?: string;
          },
        },
      });
      if (result.error || !result.data) throw new Error("Could not load history.");
      return result.data;
    },
  });
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };
  const download = async () => {
    setExportPending(true);
    setExportError(false);
    try {
      if (!history.data) throw new Error();
      const url = URL.createObjectURL(
        new Blob([historyCsv(history.data)], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "schedule-history.csv";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError(true);
    } finally {
      setExportPending(false);
    }
  };
  if (account.data && !["coordinator", "administrator"].includes(account.data.role))
    return <Navigate to="/" replace />;
  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={pageTitle}>Schedule activity history</h1>
        <button
          className={glassButton}
          disabled={exportPending || history.isFetching || history.isError || !history.data}
          onClick={() => void download()}
        >
          {exportPending ? (
            <span aria-hidden="true" className={spinner} />
          ) : (
            <Icon name="download" className={iconLift} />
          )}
          {exportPending ? "Exporting…" : "Export displayed history"}
        </button>
      </div>
      {exportError && <p role="alert">Export failed. Try again.</p>}
      {query.studentUserId && (
        <Link
          className={`${textLink} group inline-flex items-center gap-1.5`}
          to="/schedule-history"
        >
          <Icon name="chevronLeft" className={iconLeanBack} />
          View all students
        </Link>
      )}
      <div className={filterGrid}>
        <div>
          <label htmlFor="activity-search">Student ID or staff name or email</label>
          <div className="group relative">
            <Icon name="search" className={`${inputIcon} top-1/2 -translate-y-1/2 size-4`} />
            <input
              className={`${fieldInput} pl-9`}
              id="activity-search"
              value={query.search ?? ""}
              onChange={(event) => update("search", event.target.value)}
            />
          </div>
        </div>
        <div>
          <label htmlFor="activity-action">Action</label>
          <select
            className={fieldInput}
            id="activity-action"
            value={query.action ?? ""}
            onChange={(event) => update("action", event.target.value)}
          >
            <option value="">All actions</option>
            <option value="processed">Processed</option>
            <option value="reopened">Reopened</option>
          </select>
        </div>
        <div>
          <label htmlFor="activity-from">From date</label>
          <input
            className={fieldInput}
            id="activity-from"
            type="date"
            value={query.from ?? ""}
            onChange={(event) => update("from", event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="activity-to">To date</label>
          <input
            className={fieldInput}
            id="activity-to"
            type="date"
            value={query.to ?? ""}
            onChange={(event) => update("to", event.target.value)}
          />
        </div>
      </div>
      <p className="text-sm text-muted">Dates use Africa/Cairo time.</p>
      {history.isPending && <p role="status">Loading history…</p>}
      {history.isError && (
        <p role="alert">
          Could not load history. Check the date range and try again.{" "}
          <button className={glassButton} onClick={() => void history.refetch()}>
            Try again
          </button>
        </p>
      )}
      {history.data?.length === 0 && (
        <p className="text-sm text-muted">
          No matching activity. Widen the dates or clear the search.
        </p>
      )}
      <ul className={`${glassPanel} divide-y divide-line px-4 sm:px-6`}>
        {history.data?.map((entry, index) => (
          <li
            className="space-y-1 py-4"
            key={`${entry.studentUserId}-${entry.occurredAt}-${index}`}
          >
            <p className="font-semibold">
              {entry.studentName} · {entry.studentId ?? "ID not recorded"}
            </p>
            <p className="text-sm">
              <span className={badge.neutral}>{humanize(entry.action)}</span>{" "}
              <span className="text-muted">
                Version {entry.revision ?? "not recorded"} · {formatInstant(entry.occurredAt)}
              </span>
            </p>
            <p className="text-sm text-muted wrap-anywhere">
              {entry.staffName ?? "Staff not recorded"} · {entry.staffEmail ?? "Email not recorded"}{" "}
              · {entry.staffRole ? humanize(entry.staffRole) : "Role not recorded"}
            </p>
            {entry.action === "reopened" && <p>Reason: {entry.reason ?? "Not recorded"}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
