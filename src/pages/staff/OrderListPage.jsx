import { useEffect, useMemo, useState } from "react";
import EmptyState from "../../components/common/EmptyState.jsx";
import PriorityBadge from "../../components/common/PriorityBadge.jsx";
import Icon from "../../components/icons/Icon.jsx";
import { Api } from "../../services/api.js";
import { money, orderDateTime } from "../../utils/format.js";

// Each list is ordered by one of QuickBite's own Java data structures
// (backend com.quickbite.dsa), and the search box uses the right algorithm for
// what was typed. If the server can't be reached, the list falls back to the
// order it already has, so the page never breaks.
const ORDERING = {
  Pending: "Ordered by a priority queue (binary heap): High priority first, then whoever ordered first.",
  Processing: "Ordered by a first-in, first-out queue: whoever ordered first is finished first.",
};

// The Completed page's sort options, all done by merge sort on the server.
const SORTS = [
  { label: "Newest first", by: "Time", dir: "Descending" },
  { label: "Oldest first", by: "Time", dir: "Ascending" },
  { label: "Highest total", by: "Total", dir: "Descending" },
  { label: "Order number", by: "Order Number", dir: "Ascending" },
];

const MAX_TABLE = 100; // matches OrderService.MAX_TABLE_NUMBER

/**
 * Works out which algorithm suits what was typed:
 *   "table 5" or "5"         -> hash table lookup by table number, O(1) average
 *   "QB-1042", "1042"        -> binary search by order number, O(log n)
 *   anything else ("momo")   -> linear scan of dish names, O(n)
 */
function classify(raw) {
  const q = raw.trim();
  if (!q) return null;
  const table = q.match(/^table\s*(\d+)$/i);
  if (table) return { kind: "table", value: Number(table[1]) };
  const num = q.match(/^(qb-?)?(\d+)$/i);
  if (num) {
    const n = Number(num[2]);
    return !num[1] && n >= 1 && n <= MAX_TABLE ? { kind: "table", value: n } : { kind: "order", value: q };
  }
  return { kind: "text", value: q.toLowerCase() };
}

export default function OrderListPage({ title, subtitle, orders, status, advance, actionLabel, openDetails, onDelete, onSetPaid,
  onChanged, push, onActionFailed }) {
  const [query, setQuery] = useState("");
  const [sortIdx, setSortIdx] = useState(0);
  const [serverOrder, setServerOrder] = useState(null); // order ids as the data structure arranged them
  const [found, setFound] = useState(null);             // { ids: Set, caption } from a server search
  const [busy, setBusy] = useState(false);

  const all = orders.filter((o) => o.status === status);
  // Re-ask the server whenever the orders themselves change (new order, status, priority).
  const signature = all.map((o) => `${o.id}:${o.priority}`).join(",");

  useEffect(() => {
    let cancelled = false;
    const load = status === "Pending" ? Api.dsaPriority().then((r) => r.serveOrder)
      : status === "Processing" ? Api.dsaProcessingQueue().then((r) => r.items)
      : Api.dsaSorted(SORTS[sortIdx].by, SORTS[sortIdx].dir).then((r) => r.orders.filter((o) => o.status === status));
    load.then((list) => { if (!cancelled) setServerOrder(list.map((o) => o.id)); })
      .catch(() => { if (!cancelled) setServerOrder(null); });
    return () => { cancelled = true; };
  }, [status, sortIdx, signature]);

  const search = classify(query);
  useEffect(() => {
    if (!search || search.kind === "text") { setFound(null); return undefined; }
    let cancelled = false;
    const t = setTimeout(() => {
      const req = search.kind === "table"
        ? Api.dsaTable(search.value).then((r) => ({
          ids: new Set(r.orders.map((o) => o.id)),
          caption: `Hash table lookup for table ${r.table}: went straight to bucket ${r.bucket} of ${r.bucketCount}, ${r.comparisons} comparison${r.comparisons === 1 ? "" : "s"}.`,
        }))
        : Api.dsaSearch(search.value).then((r) => ({
          ids: new Set(r.found ? [r.order.id] : []),
          caption: `Binary search over ${r.searchedCount} orders sorted by number: ${r.found ? "found" : "not found"} in ${r.steps} step${r.steps === 1 ? "" : "s"}.`,
        }));
      req.then((res) => { if (!cancelled) setFound(res); }).catch(() => { if (!cancelled) setFound(null); });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, signature]);

  // Arrange by the data structure's order; anything it didn't return keeps its place at the end.
  const arranged = useMemo(() => {
    if (!serverOrder) return all;
    const rank = new Map(serverOrder.map((id, i) => [id, i]));
    return [...all].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
  }, [all, serverOrder]);

  let list = arranged;
  let searchCaption = null;
  if (search?.kind === "text") {
    list = arranged.filter((o) => o.items.some((i) => i.name.toLowerCase().includes(search.value)));
    searchCaption = `Linear scan of ${arranged.length} order${arranged.length === 1 ? "" : "s"} for dishes matching “${query.trim()}”.`;
  } else if (search && found) {
    list = arranged.filter((o) => found.ids.has(o.id));
    searchCaption = found.caption;
  }

  // "Start next order" polls the heap; "Complete next order" dequeues the FIFO queue.
  const takeNext = async () => {
    setBusy(true);
    try {
      const r = status === "Pending" ? await Api.dsaStartNext() : await Api.dsaCompleteNext();
      push?.(`${status === "Pending" ? "Started" : "Completed"} ${r.order.id} (Table ${r.order.tableNumber}), taken from the ${status === "Pending" ? "priority queue" : "queue"}.`, "success");
      await onChanged?.();
    } catch (err) {
      onActionFailed?.(err, "Couldn't take the next order.");
    }
    setBusy(false);
  };
  const nextLabel = status === "Pending" ? "Start next order" : status === "Processing" ? "Complete next order" : null;
  const firstBadge = status === "Pending" ? "Next up" : status === "Processing" ? "Finish first" : null;

  return (
    <div>
      <div className="dash-header">
        <div><h1 style={{ fontSize: 26 }}>{title}</h1><p style={{ color: "var(--text-secondary)", marginTop: 4 }}>{subtitle}</p></div>
        <span className="badge badge-normal">{all.length} order{all.length !== 1 ? "s" : ""}</span>
      </div>

      {all.length > 0 && (
        <div className="list-toolbar">
          <div className="order-search">
            <Icon name="search" size={17} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Order no., table or dish" aria-label="Search orders" />
          </div>
          {status === "Completed" ? (
            <label className="sort-select">
              <span>Sort</span>
              <select value={sortIdx} onChange={(e) => setSortIdx(Number(e.target.value))} aria-label="Sort completed orders">
                {SORTS.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}
              </select>
            </label>
          ) : nextLabel && (
            <button className="btn btn-primary btn-sm" onClick={takeNext} disabled={busy}>
              <Icon name="chevronRight" size={15} /> {busy ? "Working…" : nextLabel}
            </button>
          )}
        </div>
      )}
      {all.length > 0 && (
        <p className="algo-note">
          <Icon name="layers" size={14} />
          {searchCaption || (status === "Completed" ? `Sorted with merge sort: ${SORTS[sortIdx].label.toLowerCase()}.` : ORDERING[status])}
        </p>
      )}

      {all.length === 0 ? (
        <EmptyState icon="checkCircle" title={`No ${status.toLowerCase()} orders`} text="New orders will appear here automatically." />
      ) : list.length === 0 ? (
        <EmptyState icon="search" title="No matching orders" text={`Nothing here matches “${query.trim()}”.`}
          action={<button className="btn btn-outline btn-sm" onClick={() => setQuery("")}>Clear search</button>} />
      ) : (
        <div className="orders-list">
          {list.map((o, idx) => {
            const notes = o.items.filter((i) => i.note);
            const isFirst = idx === 0 && !query.trim() && firstBadge && serverOrder;
            return (
              <div className={`order-card ${status === "Completed" ? "completed" : ""} ${isFirst ? "is-next" : ""}`} key={o.id} onClick={() => openDetails(o)}>
                {isFirst && <span className="next-badge">{firstBadge}</span>}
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
