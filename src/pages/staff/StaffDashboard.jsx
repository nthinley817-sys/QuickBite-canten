import OrderCardMini from "../../components/staff/OrderCardMini.jsx";
import Icon from "../../components/icons/Icon.jsx";
import { money } from "../../utils/format.js";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

// "Today" in the viewer's local time. Old orders saved without a timestamp
// can't be dated, so they never count as today's.
const isToday = (order) => {
  if (!order.placedAt) return false;
  const d = new Date(order.placedAt);
  return !Number.isNaN(d.getTime()) && d.toDateString() === new Date().toDateString();
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// summary is the server's count of today's orders and money (GET /orders/summary).
// It includes removed orders, so removing an order never lowers the money received.
export default function StaffDashboard({ orders, summary, go, displayName }) {
  // Pending and Processing are the live queue, whatever day they came in.
  const pending = orders.filter((o) => o.status === "Pending").length;
  const processing = orders.filter((o) => o.status === "Processing").length;
  const completedToday = orders.filter((o) => isToday(o) && o.status === "Completed").length;
  const stats = [
    { label: "Pending Orders", value: pending, icon: "clock", color: "#F59E0B", bg: "#FFF8EB", trend: "Needs action", tcolor: "#92400E", tbg: "#FFF3D6", view: "staffPending" },
    { label: "Processing", value: processing, icon: "refresh", color: "#3B82F6", bg: "#EAF1FF", trend: "In kitchen", tcolor: "#1E40AF", tbg: "#DCE9FF", view: "staffProcessing" },
    { label: "Completed Today", value: completedToday, icon: "checkCircle", color: "#16A34A", bg: "#EFFCF3", trend: "Served", tcolor: "#166534", tbg: "#DFF6E6", view: "staffCompleted" },
    { label: "Orders Today", value: summary ? summary.ordersToday : "–", icon: "receipt", color: "#171717", bg: "#F1F1EE", trend: "Placed today", tcolor: "#404040", tbg: "#EDEDED", view: "staffDashboard" },
  ];
  return (
    <div>
      <div className="dash-header">
        <div>
          <h1 style={{ fontSize: 28 }}>{greeting()}, {displayName || "Canteen Team"}</h1>
          <p style={{ color: "var(--text-secondary)", marginTop: 6 }}>Here's what's happening with today's orders.</p>
        </div>
      </div>
      <div className="money-grid">
        <div className="money-card received">
          <div className="money-label"><Icon name="checkCircle" size={17} /> Money received today</div>
          <div className="money-value">{summary ? money(summary.amountReceivedToday) : "–"}</div>
          <div className="money-sub">
            {summary ? `${plural(summary.paidOrdersToday, "paid order")} · ${plural(summary.ordersToday, "order")} placed today` : "Loading…"}
          </div>
        </div>
        <div className="money-card awaiting">
          <div className="money-label"><Icon name="clock" size={17} /> Waiting for payment</div>
          <div className="money-value">{summary ? money(summary.amountAwaitingPayment) : "–"}</div>
          <div className="money-sub">
            {summary ? (summary.awaitingPaymentCount === 0 ? "Every order is paid" : `${plural(summary.awaitingPaymentCount, "order")} not paid yet`) : "Loading…"}
          </div>
        </div>
      </div>
      <p className="money-note">Tap <strong>Payment received</strong> on an order when the customer pays. Removing an order later doesn't change these totals.</p>

      <div className="stat-grid" style={{ marginBottom: 36 }}>
        {stats.map((s) => (
          <div className="stat-card" key={s.label} style={{ cursor: "pointer" }} onClick={() => go(s.view)}>
            <div className="stat-top">
              <span className="stat-icon" style={{ background: s.bg, color: s.color }}>
                <Icon name={s.icon} size={19} />
              </span>
              <span className="stat-trend" style={{ background: s.tbg, color: s.tcolor }}>{s.trend}</span>
            </div>
            <div className="stat-num">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <h3 style={{ fontSize: 19 }}>Needs attention</h3>
        <a onClick={() => go("staffPending")} style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: "var(--primary-deep)" }}>View all pending →</a>
      </div>
      <div className="orders-list">
        {orders.filter((o) => o.status === "Pending").slice(0, 3).map((o) => (
          <OrderCardMini key={o.id} order={o} onClick={() => go("staffPending")} />
        ))}
        {pending === 0 && <p style={{ color: "var(--text-secondary)" }}>No pending orders right now — nice work!</p>}
      </div>
    </div>
  );
}
