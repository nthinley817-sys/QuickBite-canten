import { useState, useEffect, useCallback } from "react";

import { Api, setStaffToken } from "./services/api.js";
import { CANTEENS } from "./data/canteens.js";
import { useToasts } from "./hooks/useToasts.js";
import { useOrderAlerts, useOrderStatusAlerts, unlockAudio } from "./hooks/useOrderAlerts.js";
import { money, nextStatus } from "./utils/format.js";
import { hashFor, parseHash, parseQrLink } from "./utils/route.js";
import useScrollReveal from "./hooks/useReveal.js";

import Navbar from "./components/layout/Navbar.jsx";
import Footer from "./components/layout/Footer.jsx";
import ToastHost from "./components/common/ToastHost.jsx";
import Modal from "./components/common/Modal.jsx";
import Icon from "./components/icons/Icon.jsx";
import FoodDetailModal from "./components/customer/FoodDetailModal.jsx";
import StaffShell from "./components/staff/StaffShell.jsx";
import OrderDetailsModal from "./components/staff/OrderDetailsModal.jsx";
import NewOrderAlerts from "./components/staff/NewOrderAlerts.jsx";

import Landing from "./pages/customer/Landing.jsx";
import CanteenSelect from "./pages/customer/CanteenSelect.jsx";
import MenuPage from "./pages/customer/MenuPage.jsx";
import CartPage from "./pages/customer/CartPage.jsx";
import OrderConfirmation from "./pages/customer/OrderConfirmation.jsx";
import OrderTracking from "./pages/customer/OrderTracking.jsx";

import StaffLogin from "./pages/staff/StaffLogin.jsx";
import StaffDashboard from "./pages/staff/StaffDashboard.jsx";
import OrderListPage from "./pages/staff/OrderListPage.jsx";
import MenuManagement from "./pages/staff/MenuManagement.jsx";
import StaffSettings from "./pages/staff/StaffSettings.jsx";

const STAFF_VIEWS = ["staffDashboard", "staffPending", "staffProcessing", "staffCompleted", "staffMenu", "staffSettings"];

const ORDER_POLL_MS = 8000;

const STAFF_SESSION_KEY = "qb_staff_session";
const savedStaffSession = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(STAFF_SESSION_KEY));
    // Sessions saved before staff tokens existed can't call the API; treat them as signed out.
    return s && s.token ? s : null;
  } catch {
    return null;
  }
})();
setStaffToken(savedStaffSession?.token ?? null);

// The customer's canteen, cart, last order and QR table survive a refresh, so
// someone waiting for food never loses track of their order.
const CUSTOMER_KEY = "qb_customer";
const savedCustomer = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(CUSTOMER_KEY));
    return s && typeof s === "object" ? s : {};
  } catch {
    return {};
  }
})();

const CANTEEN_IDS = CANTEENS.map((c) => c.id);
const MAX_TABLE_NUMBER = 100; // matches OrderService.MAX_TABLE_NUMBER

// Where the app opens: a table's QR link, else the page named in the URL,
// else the customer home page, even on a device where staff are signed in
// (they reach their console from the footer's Staff link or a #/staff link).
// Staff pages need a session.
const qrLink = parseQrLink(window.location.search, CANTEEN_IDS, MAX_TABLE_NUMBER);
const initialRoute = (() => {
  if (qrLink) return { view: "menu", canteen: qrLink.canteen };
  const r = parseHash(window.location.hash, CANTEEN_IDS);
  if (STAFF_VIEWS.includes(r.view) && !savedStaffSession) return { view: "staffLogin" };
  if (r.view === "staffLogin" && savedStaffSession) return { view: "staffDashboard" };
  return r;
})();
const initialCanteen = initialRoute.canteen ?? (CANTEEN_IDS.includes(savedCustomer.canteenId) ? savedCustomer.canteenId : "upper");
// A QR code for a different canteen starts a fresh cart (the old items can't be ordered there).
const initialCart = Array.isArray(savedCustomer.cart) && initialCanteen === savedCustomer.canteenId ? savedCustomer.cart : [];
const initialQrTable = qrLink ? qrLink.table : (savedCustomer.qrTable ?? null);

export default function App() {
  const [view, setView] = useState(initialRoute.view);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [orders, setOrders] = useState([]);
  const [canteenId, setCanteenId] = useState(initialCanteen);
  const [cart, setCart] = useState(initialCart); // { id, qty, note }
  // The table from the QR code the customer scanned, if any; it stays chosen
  // for their next order too, since they're still sitting there.
  const [qrTable] = useState(initialQrTable);
  const [tableNumber, setTableNumber] = useState(initialQrTable);
  const [detailItem, setDetailItem] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(savedCustomer.currentOrder ?? null); // last placed order id
  const [staffOrderDetail, setStaffOrderDetail] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(null);
  const [staffAuthed, setStaffAuthed] = useState(!!savedStaffSession);
  const [staffCanteenId, setStaffCanteenId] = useState(savedStaffSession?.canteenId ?? null);
  const [staffOrdersLoaded, setStaffOrdersLoaded] = useState(false);
  const [staffProfile, setStaffProfile] = useState(null); // { staffId, canteenId, displayName, passwordChangedAt }
  const [staffSummary, setStaffSummary] = useState(null); // today's orders and money, from GET /orders/summary
  const { toasts, push } = useToasts();
  useScrollReveal();

  const activeCanteenId = staffAuthed ? staffCanteenId : canteenId;

  // menuAttempt bumps on "Try again", re-running the fetch below.
  const [menuError, setMenuError] = useState(false);
  const [menuAttempt, setMenuAttempt] = useState(0);
  useEffect(() => {
    if (!activeCanteenId) return;
    setLoadingMenu(true);
    setMenuError(false);
    Api.getMenu(activeCanteenId)
      .then((d) => {
        setTimeout(() => { setMenuItems(d); setLoadingMenu(false); }, 500);
      })
      .catch((err) => {
        console.error(err);
        setMenuItems([]);
        setMenuError(true);
        setLoadingMenu(false);
        push("Couldn't reach the server to load the menu.", "error");
      });
  }, [activeCanteenId, menuAttempt]);

  // Staff get their canteen's order list; customers only ever see the order
  // they placed, fetched by id.
  // The day's money comes from the server, which also counts removed orders,
  // so removing an order never lowers what was received.
  const loadStaffSummary = () => Api.getOrderSummary().then(setStaffSummary).catch(() => { /* next poll retries */ });
  const loadStaffOrders = () =>
    Api.getOrders().then((d) => { setOrders(d); setStaffOrdersLoaded(true); loadStaffSummary(); }).catch((err) => {
      if (err.status === 401) endStaffSession("Your session has expired. Please log in again.");
    });
  const loadTrackedOrder = () => {
    if (!currentOrder) return Promise.resolve();
    return Api.getOrderById(currentOrder).then((o) =>
      setOrders((list) => [o, ...list.filter((x) => x.id !== o.id)]));
  };

  useEffect(() => {
    if (!staffAuthed) return;
    loadStaffOrders();
    // The profile only personalises the console (name in greeting/sidebar),
    // so a failure other than an expired session is ignored.
    Api.staffProfile().then(setStaffProfile).catch((err) => {
      if (err.status === 401) endStaffSession("Your session has expired. Please log in again.");
    });
  }, [staffAuthed]);

  // Keep orders live while someone is watching them: staff see new orders
  // arrive, customers see their status change, without reloading the page.
  // Customers keep getting updates on any page until their order is done,
  // so they can be alerted the moment staff start or finish it.
  const trackedDone = orders.find((o) => o.id === currentOrder)?.status === "Completed";
  const watching = STAFF_VIEWS.includes(view) ? "staff"
    : view !== "staffLogin" && currentOrder && !trackedDone ? "customer" : null;
  useEffect(() => {
    if (!watching) return;
    const id = setInterval(() => {
      // Both keep polling in a background tab so alerts still arrive
      // (browsers slow this down, but don't stop it while the tab is open).
      if (watching === "staff") loadStaffOrders();
      else loadTrackedOrder().catch(() => { /* try again next tick */ });
    }, ORDER_POLL_MS);
    return () => clearInterval(id);
  }, [watching, currentOrder]);

  // Switching canteen empties the cart: its items belong to the other
  // canteen's menu and that order would be refused.
  const switchCanteen = (id) => {
    if (id === canteenId) return;
    if (cart.length > 0) push(`Your cart was cleared because you switched to ${CANTEENS.find((c) => c.id === id)?.name ?? "another canteen"}.`);
    setCart([]);
    setCanteenId(id);
  };

  const showView = (v, scrollTo) => {
    setView(v);
    if (scrollTo) setTimeout(() => document.getElementById(scrollTo)?.scrollIntoView({ behavior: "smooth" }), 60);
    else window.scrollTo({ top: 0, behavior: "instant" });
  };

  const go = (target, opts = {}) => {
    // Already signed in: any link to the sign-in page opens the console.
    const v = target === "staffLogin" && staffAuthed ? "staffDashboard" : target;
    if (opts.canteen) switchCanteen(opts.canteen);
    showView(v, opts.scrollTo);
    const hash = hashFor(v, opts.canteen ?? canteenId);
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
  };

  // Browser Back/Forward: show whatever page the URL now names.
  useEffect(() => {
    const onPop = () => {
      const r = parseHash(window.location.hash, CANTEEN_IDS);
      let v = r.view;
      if (STAFF_VIEWS.includes(v) && !staffAuthed) v = "staffLogin";
      else if (v === "staffLogin" && staffAuthed) v = "staffDashboard";
      if (r.canteen) switchCanteen(r.canteen);
      showView(v);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  });

  // Put the opening page in the address bar (and drop a QR link's ?canteen=…&table=…).
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname + hashFor(initialRoute.view, initialCanteen));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ canteenId, cart, currentOrder, qrTable }));
    } catch { /* storage unavailable: the app still works, it just won't remember */ }
  }, [canteenId, cart, currentOrder, qrTable]);

  // After a refresh only the order id is remembered; fetch the order itself.
  // A 404 means staff removed it, so stop tracking it.
  useEffect(() => {
    if (!currentOrder) return;
    loadTrackedOrder().catch((err) => {
      if (err.status === 404) setCurrentOrder(null);
    });
  }, [currentOrder]);

  const addToCart = (item, qty = 1, note = "") => {
    setCart((c) => {
      const existing = c.find((x) => x.id === item.id);
      if (existing) return c.map((x) => (x.id === item.id ? { ...x, qty: x.qty + qty, note: note || x.note } : x));
      return [...c, { id: item.id, qty, note }];
    });
    push(`Added ${item.name} to cart.`);
  };
  const updateQty = (id, delta) => {
    setCart((c) => c.map((x) => (x.id === id ? { ...x, qty: x.qty + delta } : x)).filter((x) => x.qty > 0));
  };
  const removeItem = (id) => setCart((c) => c.filter((x) => x.id !== id));
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  const placeOrder = async () => {
    // This runs from the "Yes, Place Order" tap, which lets the browser play
    // the status chime later without another tap.
    unlockAudio();
    if (!tableNumber) {
      push("Please select your table number.", "error");
      return;
    }
    // The backend assigns the order id, looks up names/prices and works out
    // the total itself - we only say what was ordered and where.
    const newOrder = {
      canteenId,
      tableNumber,
      items: cart.map((c) => ({ menuItemId: c.id, qty: c.qty, note: c.note || null })),
    };
    try {
      const saved = await Api.createOrder(newOrder);
      setOrders((o) => [saved, ...o]);
      setCurrentOrder(saved.id);
      setCart([]);
      setTableNumber(qrTable);
      push("Order placed successfully.", "success");
      go("confirmation");
    } catch (err) {
      push(err.userMessage || "Failed to place order. Please try again.", "error");
    }
  };

  // Returns null on success, or a message saying what went wrong, so the page
  // never blames the password when the real problem is the network.
  const staffLogin = async (staffId, password) => {
    let res;
    try {
      res = await Api.staffLogin(staffId.trim(), password);
    } catch {
      return "Couldn't reach the server. It may be waking up (this can take up to a minute on the free plan). Please wait a moment and try again.";
    }
    if (!res || !res.success) return "Incorrect staff ID or password.";
    setStaffToken(res.token);
    setStaffAuthed(true);
    setStaffCanteenId(res.canteenId);
    // Remembering the login is a convenience: if the browser blocks storage
    // (some private modes do), staff are still logged in for this visit.
    try {
      localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify({ canteenId: res.canteenId, token: res.token }));
    } catch { /* storage unavailable */ }
    go("staffDashboard");
    push("Welcome back!", "success");
    return null;
  };
  function endStaffSession(message) {
    setStaffToken(null);
    setStaffAuthed(false);
    setStaffCanteenId(null);
    setStaffProfile(null);
    setStaffSummary(null);
    setOrders([]);
    setStaffOrdersLoaded(false);
    try { localStorage.removeItem(STAFF_SESSION_KEY); } catch { /* storage unavailable */ }
    // Not go(): staffAuthed is still true until this render finishes, and go()
    // would bounce a signed-in user from the sign-in page to the dashboard.
    showView("staffLogin");
    window.history.pushState(null, "", hashFor("staffLogin"));
    push(message);
  }
  const staffLogout = () => endStaffSession("Signed out.");
  // Any staff action that comes back 401 means the token expired or is invalid.
  const staffActionFailed = (err, fallback) => {
    if (err.status === 401) endStaffSession("Your session has expired. Please log in again.");
    else push(err.userMessage || fallback, "error");
  };

  const advanceOrderStatus = async (id) => {
    const order = orders.find((o) => o.id === id);
    if (!order) return;
    const newStatus = nextStatus[order.status];
    try {
      await Api.updateOrderStatus(id, newStatus);
      setOrders((list) => list.map((o) => (o.id === id ? { ...o, status: newStatus } : o)));
      push(`Order marked as ${newStatus}.`, "success");
    } catch (err) {
      staffActionFailed(err, "Failed to update order status.");
    }
  };

  // Staff can bump a pending order to High priority so the priority queue serves it first.
  const setOrderPriority = async (order, priority) => {
    try {
      const saved = await Api.updateOrderPriority(order.id, priority);
      setOrders((list) => list.map((o) => (o.id === saved.id ? saved : o)));
      setStaffOrderDetail((d) => (d && d.id === saved.id ? saved : d));
      push(priority === "High" ? `${saved.id} marked High priority.` : `${saved.id} set back to Normal.`, "success");
    } catch (err) {
      staffActionFailed(err, "Failed to change priority.");
    }
  };

  // Record (or undo) that the customer paid; the dashboard's money updates at once.
  const setOrderPaid = async (order, paid) => {
    try {
      const saved = await Api.setOrderPayment(order.id, paid);
      setOrders((list) => list.map((o) => (o.id === saved.id ? saved : o)));
      setStaffOrderDetail((d) => (d && d.id === saved.id ? saved : d));
      loadStaffSummary();
      push(paid ? `Payment of ${money(saved.total)} received for ${saved.id}.` : `${saved.id} marked as not paid.`, "success");
    } catch (err) {
      staffActionFailed(err, "Failed to update the payment.");
    }
  };

  const refreshOrders = async () => {
    try {
      await loadTrackedOrder();
    } catch {
      push("Failed to refresh order status.", "error");
    }
  };

  const deleteOrder = async (id) => {
    try {
      await Api.deleteOrder(id);
      setOrders((list) => list.filter((o) => o.id !== id));
      setDeletingOrder(null);
      setStaffOrderDetail(null);
      loadStaffSummary();
      push("Order removed from the list.", "success");
    } catch (err) {
      staffActionFailed(err, "Failed to remove order.");
    }
  };

  const trackedOrder = orders.find((o) => o.id === currentOrder);
  const statusAlerts = useOrderStatusAlerts(STAFF_VIEWS.includes(view) ? null : trackedOrder);
  const isStaff = STAFF_VIEWS.includes(view);
  const isStaffLogin = view === "staffLogin";
  const staffOrders = orders.filter((o) => o.canteenId === staffCanteenId);

  // Clicking a new-order alert (card or system notification) opens that order.
  const openAlertedOrder = useCallback((order) => {
    setView("staffPending");
    if (window.location.hash !== hashFor("staffPending")) window.history.pushState(null, "", hashFor("staffPending"));
    setStaffOrderDetail(order);
  }, []);
  const alerts = useOrderAlerts(staffOrders, staffAuthed && staffOrdersLoaded, openAlertedOrder);

  let body;
  if (isStaffLogin) {
    body = <StaffLogin go={go} onLogin={staffLogin} />;
  } else if (isStaff) {
    const staffCanteenName = CANTEENS.find((c) => c.id === staffCanteenId)?.name;
    body = (
      <StaffShell view={view} go={go} orders={staffOrders} onLogout={staffLogout}
        alertsOn={alerts.enabled} onToggleAlerts={alerts.toggle} notifyPermission={alerts.permission}>
        {view === "staffDashboard" && <StaffDashboard orders={staffOrders} summary={staffSummary} go={go} displayName={staffProfile?.displayName} />}
        {view === "staffSettings" && (
          <StaffSettings profile={staffProfile} canteenName={staffCanteenName} onProfileChange={setStaffProfile}
            push={push} onActionFailed={staffActionFailed} onLogout={staffLogout}
            alertsOn={alerts.enabled} onToggleAlerts={alerts.toggle} notifyPermission={alerts.permission} />
        )}
        {view === "staffPending" && (
          <OrderListPage title="Pending Orders" subtitle="New orders waiting to be started." orders={staffOrders} status="Pending"
            advance={advanceOrderStatus} actionLabel="Start Preparing" openDetails={setStaffOrderDetail} onSetPaid={setOrderPaid}
            onChanged={loadStaffOrders} push={push} onActionFailed={staffActionFailed} />
        )}
        {view === "staffProcessing" && (
          <OrderListPage title="Processing Orders" subtitle="Orders currently being prepared." orders={staffOrders} status="Processing"
            advance={advanceOrderStatus} actionLabel="Mark Completed" openDetails={setStaffOrderDetail} onSetPaid={setOrderPaid}
            onChanged={loadStaffOrders} push={push} onActionFailed={staffActionFailed} />
        )}
        {view === "staffCompleted" && (
          <OrderListPage title="Completed Orders" subtitle="Orders ready and served to the table." orders={staffOrders} status="Completed"
            advance={advanceOrderStatus} actionLabel={null} openDetails={setStaffOrderDetail} onDelete={setDeletingOrder} onSetPaid={setOrderPaid}
            onChanged={loadStaffOrders} push={push} onActionFailed={staffActionFailed} />
        )}
        {view === "staffMenu" && (
          <MenuManagement menuItems={menuItems} setMenuItems={setMenuItems} push={push} canteenId={staffCanteenId}
            onActionFailed={staffActionFailed} />
        )}
      </StaffShell>
    );
  } else {
    body = (
      <div>
        <Navbar cartCount={cartCount} go={go} view={view} onOpenCart={() => go("cart")} />
        {view === "landing" && <Landing go={go} />}
        {view === "canteens" && (
          <>
            <CanteenSelect go={go} />
            <Footer go={go} staffAuthed={staffAuthed} />
          </>
        )}
        {view === "menu" && (
          <>
            <MenuPage menuItems={menuItems} canteenId={canteenId} cart={cart} addToCart={addToCart} updateQty={updateQty}
              go={go} openDetail={setDetailItem} loading={loadingMenu}
              loadError={menuError} onRetry={() => setMenuAttempt((n) => n + 1)} />
            <Footer go={go} staffAuthed={staffAuthed} />
          </>
        )}
        {view === "cart" && (
          <>
            <CartPage cart={cart} menuItems={menuItems} updateQty={updateQty} removeItem={removeItem} go={go} placeOrder={placeOrder}
              tableNumber={tableNumber} setTableNumber={setTableNumber}
              canteenName={CANTEENS.find((c) => c.id === canteenId)?.name} />
            <Footer go={go} staffAuthed={staffAuthed} />
          </>
        )}
        {view === "confirmation" && (
          <>
            <OrderConfirmation order={trackedOrder} loading={!!currentOrder && !trackedOrder} go={go} notifyPermission={statusAlerts.permission} onEnableNotify={statusAlerts.requestNotify} />
            <Footer go={go} staffAuthed={staffAuthed} />
          </>
        )}
        {view === "tracking" && (
          <>
            <OrderTracking order={trackedOrder} loading={!!currentOrder && !trackedOrder} onRefresh={refreshOrders} go={go} notifyPermission={statusAlerts.permission} onEnableNotify={statusAlerts.requestNotify} />
            <Footer go={go} staffAuthed={staffAuthed} />
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      {body}
      {detailItem && <FoodDetailModal item={detailItem} onClose={() => setDetailItem(null)} onAdd={addToCart} />}
      {staffOrderDetail && (
        <OrderDetailsModal
          order={staffOrderDetail}
          onClose={() => setStaffOrderDetail(null)}
          advance={(id) => { advanceOrderStatus(id); setStaffOrderDetail(null); }}
          onDelete={(order) => { setStaffOrderDetail(null); setDeletingOrder(order); }}
          onSetPriority={setOrderPriority}
          onSetPaid={setOrderPaid}
        />
      )}
      {deletingOrder && (
        <Modal onClose={() => setDeletingOrder(null)} maxWidth={420}>
          <div style={{ padding: 28, textAlign: "center" }}>
            <div className="empty-state" style={{ padding: 0 }}>
              <div className="glyph" style={{ background: "var(--error-bg)", color: "var(--error)" }}><Icon name="trash" size={30} /></div>
              <h3>Remove order for Table {deletingOrder.tableNumber}?</h3>
              <p>It disappears from the order lists. Money already received stays in today's takings.</p>
              {!deletingOrder.paid && (
                <p className="settings-error" style={{ marginTop: 12 }}>
                  This order isn't marked as paid ({money(deletingOrder.total)}). Record the payment first if the customer has paid.
                </p>
              )}
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDeletingOrder(null)}>Cancel</button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => deleteOrder(deletingOrder.id)}>Remove</button>
            </div>
          </div>
        </Modal>
      )}
      {isStaff && <NewOrderAlerts cards={alerts.cards} onOpen={(o) => { alerts.dismiss(o.key); openAlertedOrder(o.order); }} onDismiss={alerts.dismiss} />}
      {!isStaff && statusAlerts.notice && (
        <div className="order-alerts" aria-live="assertive">
          <div className={`order-alert ${statusAlerts.notice.status === "Completed" ? "ready" : ""}`} role="alert">
            <button className="order-alert-body" onClick={() => { statusAlerts.dismiss(); go("tracking"); }}>
              <span className="order-alert-icon"><Icon name={statusAlerts.notice.status === "Completed" ? "checkCircle" : "bell"} size={18} /></span>
              <span className="order-alert-text">
                <span className="order-alert-title">{statusAlerts.notice.title}</span>
                <span className="order-alert-meta">{statusAlerts.notice.body}</span>
              </span>
            </button>
            <button className="order-alert-close" onClick={statusAlerts.dismiss} aria-label="Dismiss"><Icon name="close" size={14} /></button>
          </div>
        </div>
      )}
      <ToastHost toasts={toasts} />
    </div>
  );
}
