import Icon from "../icons/Icon.jsx";

export default function ToastHost({ toasts }) {
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`} role={t.type === "error" ? "alert" : "status"}>
          <span className="tick">
            <Icon name={t.type === "error" ? "close" : "check"} size={12} stroke="#fff" />
          </span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
