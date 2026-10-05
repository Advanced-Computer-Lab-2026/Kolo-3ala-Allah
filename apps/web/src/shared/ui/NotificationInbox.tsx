import { useState } from "react";
import { Link } from "react-router";
import { useMarkNotificationRead, useNotificationInbox } from "../api/notifications";
import { Icon } from "./Icon";
import { formatInstant } from "./labels";
import { QueryState } from "./QueryState";
import { glassPanel, softIcon, textLink, glassButton } from "./styles";

export function NotificationInbox({ compact = false }: { compact?: boolean }) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const inbox = useNotificationInbox(filter, compact ? 4 : 20);
  const markRead = useMarkNotificationRead();
  const items = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  // Polling/refetching uses the first page's fresh total, not older pagination totals.
  const unreadCount = inbox.data?.pages[0]?.unreadCount;
  return (
    <section
      className={`${glassPanel} overflow-hidden p-[26px] max-[650px]:p-5`}
      aria-labelledby="inbox-title"
    >
      <header className="mb-[22px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={softIcon}>
            <Icon name="bell" />
          </span>
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.025em]" id="inbox-title">
              Notifications
            </h2>
            <p className="mt-0.5 text-[11px] text-[#62666f]" aria-live="polite">
              {unreadCount === undefined
                ? "Updates from your university"
                : `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`}
            </p>
          </div>
        </div>
        {compact && (
          <Link className={textLink} to="/notifications">
            See all <Icon name="arrow" />
          </Link>
        )}
      </header>
      {!compact && (
        <div
          className="mb-[18px] inline-flex gap-1 rounded-xl bg-[#090a0f08] p-1 [&_button]:cursor-pointer [&_button]:rounded-[9px] [&_button]:px-3 [&_button]:py-2 [&_button]:text-[12px] [&_button]:text-[#62666f] [&_button[aria-pressed=true]]:bg-white [&_button[aria-pressed=true]]:text-ink [&_button[aria-pressed=true]]:shadow-[0_2px_6px_#090a0f08]"
          role="group"
          aria-label="Filter notifications"
        >
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All notifications
          </button>
          <button
            type="button"
            aria-pressed={filter === "unread"}
            onClick={() => setFilter("unread")}
          >
            Unread
          </button>
        </div>
      )}
      <QueryState pending={inbox.isPending} error={inbox.isError} retry={() => inbox.refetch()} />
      {!inbox.isPending && !inbox.isError && items.length === 0 && (
        <div className="flex flex-col items-center px-4 pt-9 pb-10 text-center">
          <span className="mb-[18px] grid size-[54px] place-items-center rounded-[18px] border border-white bg-white/60 text-[#636d79]">
            <Icon name="check" />
          </span>
          <h3 className="mb-1.5 text-[15px] font-semibold">
            {filter === "unread" ? "You’re all caught up" : "A quiet start"}
          </h3>
          <p className="max-w-[250px] text-[12px] text-[#62666f]">
            {filter === "unread"
              ? "You have no unread notifications."
              : "Your university updates will appear here."}
          </p>
        </div>
      )}
      {items.length > 0 && (
        <ul className="grid list-none gap-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              data-read={!!item.readAt}
              className="flex items-start gap-3 rounded-2xl border border-white/60 bg-white/40 p-[18px] data-[read=false]:border-white data-[read=false]:bg-white/77 max-[650px]:p-3.5"
            >
              <span
                className={`mt-[7px] size-1.5 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-accent"}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2 max-[650px]:flex-wrap">
                  <h3 className="text-[13px] font-semibold [overflow-wrap:anywhere]">
                    {item.title}
                  </h3>
                  {!item.readAt && (
                    <span className="shrink-0 rounded-xl bg-[#eaf2fd] px-[7px] py-0.5 text-[9px] font-semibold text-secondary">
                      Unread
                    </span>
                  )}
                </div>
                <p className="mt-[7px] mb-2.5 text-[12px] leading-[1.65] whitespace-pre-wrap text-[#62666f] [overflow-wrap:anywhere]">
                  {item.body}
                </p>
                <time className="text-[10px] text-subtle" dateTime={item.createdAt}>
                  {formatInstant(item.createdAt)} · Cairo
                </time>
                <div className="mt-3 flex flex-wrap items-center gap-3.5">
                  {item.actionUrl && (
                    <Link to={item.actionUrl} className={textLink}>
                      View details <Icon name="arrow" />
                    </Link>
                  )}
                  {item.readAt ? (
                    <span className="inline-flex items-center gap-1 text-[10px] text-subtle [&_svg]:size-3">
                      <Icon name="check" />
                      Read
                    </span>
                  ) : (
                    <button
                      className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-secondary disabled:cursor-wait disabled:opacity-50"
                      type="button"
                      disabled={markRead.isPending}
                      onClick={() => markRead.mutate(item.id)}
                      aria-label={`Mark ${item.title} as read`}
                    >
                      {markRead.isPending && markRead.variables === item.id
                        ? "Marking…"
                        : "Mark as read"}
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!compact && inbox.hasNextPage && (
        <div className="mt-5 flex justify-center">
          <button
            className={glassButton}
            disabled={inbox.isFetchingNextPage}
            onClick={() => inbox.fetchNextPage()}
          >
            {inbox.isFetchingNextPage ? "Loading…" : "Load older notifications"}
          </button>
        </div>
      )}
      {compact && (
        <footer className="mt-4 border-t border-[#090a0f08] pt-4 text-[10px] text-subtle">
          Updates relevant to you and your requests.
        </footer>
      )}
    </section>
  );
}
