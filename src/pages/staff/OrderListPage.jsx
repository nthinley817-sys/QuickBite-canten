import { useState } from "react";
import EmptyState from "../../components/common/EmptyState.jsx";
import PriorityBadge from "../../components/common/PriorityBadge.jsx";
import Icon from "../../components/icons/Icon.jsx";
import { money, orderDateTime } from "../../utils/format.js";

// Matches an order number ("1064", "qb-1064"), a table ("5", "table 5") or a dish name.
function matches(order, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const table = q.replace(/^table\s*/, "");
  return order.id.toLowerCase().includes(q)
    || String(order.tableNumber) === table
    || order.items.some((i) => i.name.toLowerCase().includes(q));
}

export default function OrderListPage({ title, subtitle, orders, status, advance, actionLabel, openDetails, onDelete, onSetPaid }) {
  const [query, setQuery] = useState("");
  const all = orders.filter((o) => o.status === status);
  const list = all.filter((o) => matches(o, query));
  return (
    <div>
      <div className="dash-header">
        <div><h1 style={{ fontSize: 26 }}>{title}</h1><p style={{ color: "var(--text-secondary)", marginTop: 4 }}>{subtitle}</p></div>
        <span className="badge badge-normal">{all.length} order{all.length !== 1 ? "s" : ""}</span>
      </div>
      {all.length > 0 && (
        <div className="order-search">
          <Icon name="search" size={17} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order no., table or dish" aria-label="Search orders" />
        </div>
      )}
      {all.length === 0 ? (
        <EmptyState icon="checkCircle" title={`No ${status.toLowerCase()} orders`} text="New orders will appear here automatically." />
      ) : list.length === 0 ? (
        <EmptyState icon="search" title="No matching orders" text={`Nothing here matches “${query.trim()}”.`}
          action={<button className="btn btn-outline btn-sm" onClick={() => setQuery("")}>Clear search</button>} />
      ) : (
        <div className="orders-list">
          {list.map((o) => {
            const notes = o.items.filter((i) => i.note);
            return (
              <div className={`order-card ${status === "Completed" ? "completed" : ""}`} key={o.id} onClick={() => openDetails(o)}>
                <div className="order-card-top">
                  <div>
                    <div className="order-id">Table {o.tableNumber}</div>
                    <div className="order-canteen"><span className="order-no">{o.id}</span> · {o.canteen}</div>
                  </div>
                  <PriorityBadge priority={o.priority} />
                </div>
                <div className="order-items">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</div>
                {notes.length > 0 && (
                  <div className="order-notes">
                    {notes.map((i, k) => <div key={k}><strong>{i.name}:</strong> {i.note}</div>)}
                  </div>
                )}
                <div className="order-card-bottom">
                  <span className="order-total">{money(o.total)}</span>
                  <span className="order-time">{status === "Completed" ? `Placed: ${orderDateTime(o)}` : orderDateTime(o)}</span>
                </div>
                <div className="pay-row">
                  <span className={`pay-chip ${o.paid ? "paid" : ""}`}>
                    <Icon name={o.paid ? "checkCircle" : "clock"} size={14} /> {o.paid ? "Paid" : "Not paid yet"}
                  </span>
                  {!o.paid && onSetPaid && (
                    <button className="btn btn-outline btn-sm pay-btn" onClick={(e) => { e.stopPropagation(); onSetPaid(o, true); }}>
                      Payment received
                    </button>
                  )}
                </div>
                {actionLabel && (
                  <button
                    className="btn btn-primary btn-sm btn-block"
                    style={{ marginTop: 14 }}
                    onClick={(e) => { e.stopPropagation(); advance(o.id); }}
                  >
                    {actionLabel}
                  </button>
                )}
                {status === "Completed" && onDelete && (
                  <button
                    className="btn btn-outline btn-sm btn-block"
                    style={{ marginTop: 14, color: "var(--error)", borderColor: "var(--error)" }}
                    onClick={(e) => { e.stopPropagation(); onDelete(o); }}
                  >
                    <Icon name="trash" size={15} /> Remove Order
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
