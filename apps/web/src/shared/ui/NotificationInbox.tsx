import { useState } from "react";
import { Link } from "react-router";
import { useMarkNotificationRead, useNotificationInbox } from "../api/notifications";
import { formatInstant } from "./labels";
import { notificationDestination } from "./notification-destination";
import { QueryState } from "./QueryState";
import { badge, glassPanel, glassButton, pressable, textLink } from "./styles";

export function NotificationInbox({ compact = false }: { compact?: boolean }) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const inbox = useNotificationInbox(filter, compact ? 4 : 20);
  const markRead = useMarkNotificationRead();
  const items = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = inbox.data?.pages[0]?.unreadCount;
  return (
    <section className={`${glassPanel} overflow-hidden p-5 sm:p-6`} aria-labelledby="inbox-title">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold" id="inbox-title">
            Notifications
          </h2>
          {unreadCount !== undefined && (
            <p className="mt-1 text-xs text-muted" aria-live="polite">
              {unreadCount} unread {unreadCount === 1 ? "notification" : "notifications"}
            </p>
          )}
        </div>
        {compact && (
          <Link className={textLink} to="/notifications">
            See all notifications
          </Link>
        )}
      </header>
      {!compact && (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter notifications">
          <button
            type="button"
            className={`${glassButton} ${filter === "all" ? "border-accent bg-wash" : ""}`}
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All notifications
          </button>
          <button
            type="button"
            className={`${glassButton} ${filter === "unread" ? "border-accent bg-wash" : ""}`}
            aria-pressed={filter === "unread"}
            onClick={() => setFilter("unread")}
          >
            Unread
          </button>
        </div>
      )}
      <QueryState pending={inbox.isPending} error={inbox.isError} retry={() => inbox.refetch()} />
      {!inbox.isPending && !inbox.isError && items.length === 0 && (
        <p className="py-8 text-sm text-muted">
          {filter === "unread" ? "You have no unread notifications." : "No notifications yet."}
        </p>
      )}
      {markRead.isError && (
        <p role="alert" className="mt-4 text-sm text-red-800">
          Could not mark the notification as read. Please try again.
        </p>
      )}
      {items.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line motion-safe:animate-fade-in">
          {items.map((item) => (
            <li
              key={item.id}
              className={`border-l-2 py-4 pl-3 transition-colors duration-200 ease-out ${item.readAt ? "border-transparent" : "border-accent"}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3
                  className={`min-w-0 break-words text-sm transition-colors duration-200 ease-out ${item.readAt ? "font-medium text-muted" : "font-semibold text-ink"}`}
                >
                  {item.title}
                </h3>
                <span className={item.readAt ? "text-xs text-muted" : badge.accent}>
                  {item.readAt ? "Read" : "Unread"}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
                {item.body}
              </p>
              <time className="mt-2 block text-xs text-muted" dateTime={item.createdAt}>
                {formatInstant(item.createdAt)} · Cairo
              </time>
              <div className="mt-2 flex flex-wrap items-center gap-x-5">
                {notificationDestination(item) && (
                  <Link
                    to={notificationDestination(item)!}
                    className={textLink}
                    aria-label={`View details for ${item.title}`}
                  >
                    View details
                  </Link>
                )}
                {!item.readAt && (
                  <button
                    className={`${pressable} min-h-11 cursor-pointer text-sm font-semibold text-secondary underline decoration-accent/30 underline-offset-4 hover:decoration-accent disabled:cursor-wait disabled:opacity-55`}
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
            </li>
          ))}
        </ul>
      )}
      {!compact && inbox.hasNextPage && (
        <div className="mt-4">
          <button
            type="button"
            className={glassButton}
            disabled={inbox.isFetchingNextPage}
            onClick={() => inbox.fetchNextPage()}
          >
            {inbox.isFetchingNextPage ? "Loading…" : "Load older notifications"}
          </button>
        </div>
      )}
    </section>
  );
}
