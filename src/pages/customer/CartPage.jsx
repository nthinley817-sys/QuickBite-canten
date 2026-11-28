import { useState } from "react";
import SafeImg from "../../components/common/SafeImg.jsx";
import Modal from "../../components/common/Modal.jsx";
import Icon from "../../components/icons/Icon.jsx";
import { money } from "../../utils/format.js";

const TABLE_NUMBERS = Array.from({ length: 10 }, (_, i) => i + 1);

export default function CartPage({ cart, menuItems, updateQty, removeItem, go, placeOrder, tableNumber, setTableNumber, canteenName }) {
  const [confirming, setConfirming] = useState(false);
  const [placing, setPlacing] = useState(false);
  const items = cart.map((c) => ({ ...c, menuItem: menuItems.find((m) => m.id === c.id) })).filter((c) => c.menuItem);
  const subtotal = items.reduce((s, i) => s + i.menuItem.price * i.qty, 0);

  const itemCount = items.reduce((s, i) => s + i.qty, 0);
  // A table QR code can name a table beyond the usual list; keep it selectable.
  const tables = tableNumber && !TABLE_NUMBERS.includes(tableNumber) ? [...TABLE_NUMBERS, tableNumber] : TABLE_NUMBERS;

  // Placing an order goes through a confirmation step, and the button locks
  // while the request is in flight so a double tap can't send it twice.
  const confirmOrder = async () => {
    setPlacing(true);
    try {
      await placeOrder();
    } finally {
      setPlacing(false);
      setConfirming(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="wrap section-tight cart-empty">
        <img className="cart-empty-art" src="/hungry-panda.webp" alt="A hungry girl in a panda hoodie waiting for food" />
        <h2>Your cart is empty</h2>
        <p>Someone's hungry! Add something delicious from the menu.</p>
        <button className="btn btn-primary" onClick={() => go("canteens")}>Browse Menu <Icon name="chevronRight" size={17} /></button>
      </div>
    );
  }

  return (
    <div className="wrap section-tight cart-page">
      <h1 style={{ fontSize: 30, marginBottom: 6 }}>Your Cart</h1>
      <p style={{ color: "var(--text-secondary)", marginBottom: 26 }}>Ordering from <strong style={{ color: "var(--text)" }}>{canteenName}</strong></p>
      <div className="cart-layout">
        <div>
          {items.map((i) => (
            <div className="cart-item" key={i.id}>
              <SafeImg src={i.menuItem.image} alt={i.menuItem.name} />
              <div className="info">
                <h4>{i.menuItem.name}</h4>
                <div className="meta">{i.qty} × {money(i.menuItem.price)}</div>
                {i.note && <div className="meta" style={{ fontStyle: "italic", marginTop: 2 }}>Note: {i.note}</div>}
              </div>
              <div className="right">
                <span className="price" style={{ fontSize: 15 }}>{money(i.menuItem.price * i.qty)}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="qty-stepper" style={{ height: 32 }}>
                    <button onClick={() => updateQty(i.id, -1)} aria-label={`One less ${i.menuItem.name}`}><Icon name="minus" size={13} /></button>
                    <span style={{ fontSize: 13 }} aria-live="polite">{i.qty}</span>
                    <button onClick={() => updateQty(i.id, 1)} aria-label={`One more ${i.menuItem.name}`}><Icon name="plus" size={13} /></button>
                  </div>
                  <button className="remove-link" onClick={() => removeItem(i.id)}>Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div>
          <div className="summary-card desktop-only" style={{ display: "block" }}>
            <h3 style={{ fontSize: 18, marginBottom: 16 }}>Order Summary</h3>
            <div className="summary-row"><span>Items ({itemCount})</span><span>{money(subtotal)}</span></div>
            <div className="summary-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="summary-row total"><span>Total</span><span>{money(subtotal)}</span></div>
            <div className="field" style={{ marginTop: 16, marginBottom: 0 }}>
              <label htmlFor="tableNumber">Table Number</label>
              <select id="tableNumber" value={tableNumber || ""} onChange={(e) => setTableNumber(Number(e.target.value) || null)}>
                <option value="" disabled>Select your table</option>
                {tables.map((n) => <option key={n} value={n}>Table {n}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} disabled={!tableNumber} onClick={() => setConfirming(true)}>Place Order</button>
          </div>
        </div>
      </div>
      <div className="sticky-cta mobile-only" style={{ display: "none" }}>
        <div className="wrap" style={{ padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <select
              value={tableNumber || ""}
              onChange={(e) => setTableNumber(Number(e.target.value) || null)}
              aria-label="Table Number"
            >
              <option value="" disabled>Select your table</option>
              {tables.map((n) => <option key={n} value={n}>Table {n}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div><div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Total</div><div style={{ fontWeight: 800, fontSize: 19 }}>{money(subtotal)}</div></div>
            <button className="btn btn-primary" style={{ flex: 1 }} disabled={!tableNumber} onClick={() => setConfirming(true)}>Place Order</button>
          </div>
        </div>
      </div>

      {confirming && (
        <Modal onClose={() => !placing && setConfirming(false)} maxWidth={440}>
          <div style={{ padding: 28 }}>
            <h3 style={{ fontSize: 20, marginBottom: 6 }}>Place this order?</h3>
            <p style={{ color: "var(--text-secondary)", fontSize: 14, marginBottom: 18 }}>
              Please check your table and items. Once placed, the kitchen starts preparing it.
            </p>
            <div className="confirm-summary">
              <div className="detail-row"><span className="lbl">Canteen</span><span>{canteenName}</span></div>
              <div className="detail-row"><span className="lbl">Table</span><span style={{ fontWeight: 800 }}>Table {tableNumber}</span></div>
              {items.map((i) => (
                <div className="detail-row" key={i.id}><span className="lbl">{i.qty} × {i.menuItem.name}</span><span>{money(i.menuItem.price * i.qty)}</span></div>
              ))}
              <div className="detail-row"><span style={{ fontWeight: 800 }}>Total</span><span style={{ fontWeight: 800 }}>{money(subtotal)}</span></div>
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} disabled={placing} onClick={() => setConfirming(false)}>Go Back</button>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={placing} onClick={confirmOrder}>
                {placing ? "Placing…" : "Yes, Place Order"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
