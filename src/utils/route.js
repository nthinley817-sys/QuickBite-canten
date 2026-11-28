// Maps the app's views to URL hashes, so the browser's Back/Forward buttons,
// refreshing the page and shared links all land on the right screen:
//   #/  #/canteens  #/menu/upper  #/cart  #/confirmation  #/track
//   #/staff  #/staff/pending  #/staff/processing  #/staff/completed
//   #/staff/menu  #/staff/settings  #/staff/login

const PATHS = {
  landing: "",
  canteens: "canteens",
  cart: "cart",
  confirmation: "confirmation",
  tracking: "track",
  staffLogin: "staff/login",
  staffDashboard: "staff",
  staffPending: "staff/pending",
  staffProcessing: "staff/processing",
  staffCompleted: "staff/completed",
  staffMenu: "staff/menu",
  staffSettings: "staff/settings",
};
const VIEWS = Object.fromEntries(Object.entries(PATHS).map(([view, path]) => [path, view]));

export function hashFor(view, canteenId) {
  if (view === "menu") return `#/menu/${canteenId}`;
  return `#/${PATHS[view] ?? ""}`;
}

/** Returns { view, canteen? }. Unknown paths fall back to the home page. */
export function parseHash(hash, canteenIds) {
  const path = (hash || "").replace(/^#\/?/, "").replace(/\/+$/, "");
  const menu = path.match(/^menu\/([\w-]+)$/);
  if (menu) return canteenIds.includes(menu[1]) ? { view: "menu", canteen: menu[1] } : { view: "canteens" };
  return { view: VIEWS[path] ?? "landing" };
}

/**
 * The QR code on each table opens the site with ?canteen=upper&table=5, which
 * goes straight to that canteen's menu with the table already chosen.
 * Returns null when the link has no valid canteen.
 */
export function parseQrLink(search, canteenIds, maxTable) {
  const params = new URLSearchParams(search);
  const canteen = params.get("canteen");
  if (!canteen || !canteenIds.includes(canteen)) return null;
  const table = Number(params.get("table"));
  return { canteen, table: Number.isInteger(table) && table >= 1 && table <= maxTable ? table : null };
}
