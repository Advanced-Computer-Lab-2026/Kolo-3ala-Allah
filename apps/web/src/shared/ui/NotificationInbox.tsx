import { useState } from "react";
import { Link } from "react-router";
import { useMarkNotificationRead, useNotificationInbox } from "../api/queries";
import { Icon } from "./Icon";
import { formatInstant } from "./labels";
import { QueryState } from "./QueryState";

export function NotificationInbox({ compact = false }: { compact?: boolean }) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const inbox = useNotificationInbox(filter, compact ? 4 : 20);
  const markRead = useMarkNotificationRead();
  const items = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  // Polling/refetching uses the first page's fresh total, not older pagination totals.
  const unreadCount = inbox.data?.pages[0]?.unreadCount;
  return (
    <section className="glass inbox-card" aria-labelledby="inbox-title">
      <header className="inbox-heading">
        <div className="inbox-title">
          <span className="soft-icon">
            <Icon name="bell" />
          </span>
          <div>
            <h2 id="inbox-title">Notifications</h2>
            <p aria-live="polite">
              {unreadCount === undefined
                ? "Updates from your university"
                : `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`}
            </p>
          </div>
        </div>
        {compact && (
          <Link className="text-link" to="/notifications">
            See all <Icon name="arrow" />
          </Link>
        )}
      </header>
      {!compact && (
        <div className="inbox-filters" role="group" aria-label="Filter notifications">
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
        <div className="inbox-empty">
          <span className="empty-icon">
            <Icon name="check" />
          </span>
          <h3>{filter === "unread" ? "You’re all caught up" : "A quiet start"}</h3>
          <p>
            {filter === "unread"
              ? "You have no unread notifications."
              : "Your university updates will appear here."}
          </p>
        </div>
      )}
      {items.length > 0 && (
        <ul className="notification-list">
          {items.map((item) => (
            <li
              key={item.id}
              className={
                item.readAt ? "notification-item" : "notification-item notification-item--unread"
              }
            >
              <span className="notification-dot" aria-hidden="true" />
              <div className="notification-content">
                <div className="notification-item-heading">
                  <h3>{item.title}</h3>
                  {!item.readAt && <span className="unread-label">Unread</span>}
                </div>
                <p>{item.body}</p>
                <time dateTime={item.createdAt}>{formatInstant(item.createdAt)} · Cairo</time>
                <div className="notification-actions">
                  {item.actionUrl && (
                    <Link to={item.actionUrl} className="text-link">
                      View details <Icon name="arrow" />
                    </Link>
                  )}
                  {item.readAt ? (
                    <span className="read-label">
                      <Icon name="check" />
                      Read
                    </span>
                  ) : (
                    <button
                      className="mark-read"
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
        <div className="inbox-pagination">
          <button
            className="glass-button"
            disabled={inbox.isFetchingNextPage}
            onClick={() => inbox.fetchNextPage()}
          >
            {inbox.isFetchingNextPage ? "Loading…" : "Load older notifications"}
          </button>
        </div>
      )}
      {compact && (
        <footer className="inbox-footer">Updates relevant to you and your requests.</footer>
      )}
    </section>
  );
}
