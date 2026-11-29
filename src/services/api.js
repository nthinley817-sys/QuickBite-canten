// Service layer that talks to the Java (Spring Boot) + MySQL backend in
// ../backend. Every function here returns a Promise, and no component code
// needs to change — components only ever call these.
// Unset in development: /api on the site's own address, which the Vite dev
// server forwards to the backend (see vite.config.js), so the app also works
// through a port-forward link. Production builds set the real backend URL.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

// Token from POST /staff/login. Staff-only endpoints reject requests without it.
let staffToken = null;
export const setStaffToken = (token) => { staffToken = token; };

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (staffToken) headers.Authorization = `Bearer ${staffToken}`;
  const res = await fetch(`${BASE_URL}${path}`, { headers, ...options });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // The backend sends {"error": "..."} for validation failures; surface that
    // message so the UI can show it instead of a generic one.
    let message = "";
    try { message = JSON.parse(body).error || ""; } catch { /* not JSON */ }
    const err = new Error(message || `API ${path} failed (${res.status}): ${body || res.statusText}`);
    err.status = res.status;
    err.userMessage = message || null;
    throw err;
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const Api = {
  getMenu: (canteenId) => request(canteenId ? `/menu?canteen=${encodeURIComponent(canteenId)}` : "/menu"),
  // Staff only: returns the signed-in staff member's canteen orders.
  getOrders: () => request("/orders"),
  // Public: customers track their own order by id.
  getOrderById: (id) => request(`/orders/${encodeURIComponent(id)}`),
  createOrder: (order) => request("/orders", { method: "POST", body: JSON.stringify(order) }),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  // Hides the order from the lists; money already received still counts.
  deleteOrder: (id) => request(`/orders/${id}`, { method: "DELETE" }),
  // Staff only: record (or undo) that the customer has paid.
  setOrderPayment: (id, paid) =>
    request(`/orders/${id}/payment`, { method: "PATCH", body: JSON.stringify({ paid }) }),
  // Staff only: today's orders and money for the signed-in canteen.
  getOrderSummary: () => request("/orders/summary"),
  // Staff only: QuickBite's own Java data structures (backend com.quickbite.dsa),
  // used by the real order pages.
  dsaPriority: () => request("/dsa/priority"),                              // Pending: binary heap serve order
  dsaStartNext: () => request("/dsa/priority/start-next", { method: "POST" }), // heap poll() -> Processing
  dsaProcessingQueue: () => request("/dsa/processing"),                     // Processing: FIFO queue
  dsaCompleteNext: () => request("/dsa/processing/complete-next", { method: "POST" }), // dequeue() -> Completed
  dsaSorted: (by, dir) => request(`/dsa/orders/sorted?by=${encodeURIComponent(by)}&dir=${encodeURIComponent(dir)}`), // merge sort
  dsaSearch: (q) => request(`/dsa/orders/search?q=${encodeURIComponent(q)}`), // binary search by order number
  dsaTable: (n) => request(`/dsa/table?number=${encodeURIComponent(n)}`),     // hash table by table number
  updateOrderPriority: (id, priority) =>
    request(`/orders/${id}/priority`, { method: "PATCH", body: JSON.stringify({ priority }) }),
  createMenuItem: (item) => request("/menu", { method: "POST", body: JSON.stringify(item) }),
  updateMenuItem: (item) => request(`/menu/${item.id}`, { method: "PUT", body: JSON.stringify(item) }),
  deleteMenuItem: (id) => request(`/menu/${id}`, { method: "DELETE" }),
  staffLogin: (staffId, password) =>
    request("/staff/login", { method: "POST", body: JSON.stringify({ staffId, password }) }),
  // Staff only: the signed-in staff member's own account.
  staffProfile: () => request("/staff/me"),
  updateStaffProfile: (displayName) =>
    request("/staff/me", { method: "PUT", body: JSON.stringify({ displayName }) }),
  changeStaffPassword: (currentPassword, newPassword) =>
    request("/staff/me/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }),
};
