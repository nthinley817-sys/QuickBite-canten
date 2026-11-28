import { useEffect, useState } from "react";
import Icon from "../../components/icons/Icon.jsx";
import { Api } from "../../services/api.js";

const MIN_PASSWORD = 8; // matches StaffService.MIN_PASSWORD_LENGTH
const MAX_NAME = 40;    // matches StaffService.MAX_DISPLAY_NAME_LENGTH

const initialsOf = (text) =>
  (text || "").split(/[\s_]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "QB";

const formatWhen = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

function Section({ icon, title, hint, children }) {
  return (
    <section className="settings-card">
      <header className="settings-card-head">
        <span className="settings-icon"><Icon name={icon} size={18} /></span>
        <div>
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function ProfileSection({ profile, canteenName, onProfileChange, push, onActionFailed }) {
  const [name, setName] = useState(profile?.displayName || "");
  const [saving, setSaving] = useState(false);
  useEffect(() => { setName(profile?.displayName || ""); }, [profile?.displayName]);

  const dirty = name.trim() !== (profile?.displayName || "");
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      onProfileChange(await Api.updateStaffProfile(name.trim()));
      push("Profile saved.", "success");
    } catch (err) {
      onActionFailed(err, "Couldn't save your profile. Please try again.");
    }
    setSaving(false);
  };

  return (
    <Section icon="user" title="Profile" hint="How you appear in the staff console.">
      <div className="settings-identity">
        <span className="settings-avatar">{initialsOf(profile?.displayName || profile?.staffId)}</span>
        <div>
          <strong>{profile?.displayName || "Canteen Team"}</strong>
          <span>{canteenName || "Canteen"} · {profile?.staffId || "…"}</span>
        </div>
      </div>
      <form onSubmit={save}>
        <div className="field">
          <label htmlFor="displayName">Display name</label>
          <input id="displayName" value={name} maxLength={MAX_NAME} placeholder="e.g. Pema, Upper Canteen"
            onChange={(e) => setName(e.target.value)} disabled={!profile} />
          <small className="settings-help">Used in the dashboard greeting. Leave empty to show “Canteen Team”.</small>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="staffIdRo">Staff ID</label>
            <input id="staffIdRo" value={profile?.staffId || ""} readOnly className="is-readonly" />
          </div>
          <div className="field">
            <label htmlFor="canteenRo">Canteen</label>
            <input id="canteenRo" value={canteenName || ""} readOnly className="is-readonly" />
          </div>
        </div>
        <div className="settings-actions">
          <button className="btn btn-primary btn-sm" disabled={!dirty || saving}>{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </Section>
  );
}

function PasswordSection({ profile, onProfileChange, push, onActionFailed }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const checks = [
    { ok: next.length >= MIN_PASSWORD, label: `At least ${MIN_PASSWORD} characters` },
    { ok: next.length > 0 && next === confirm, label: "Both new passwords match" },
    { ok: next.length > 0 && next !== current, label: "Different from your current password" },
  ];
  const ready = current && checks.every((c) => c.ok);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    setError(null);
    try {
      onProfileChange(await Api.changeStaffPassword(current, next));
      setCurrent(""); setNext(""); setConfirm(""); setShow(false);
      push("Password changed. Use your new password next time you sign in.", "success");
    } catch (err) {
      // 400s (wrong current password, too short…) are shown next to the form;
      // an expired session is handled like everywhere else.
      if (err.status === 400 && err.userMessage) setError(err.userMessage);
      else onActionFailed(err, "Couldn't change your password. Please try again.");
    }
    setSaving(false);
  };

  const type = show ? "text" : "password";
  return (
    <Section icon="lock" title="Password"
      hint={profile?.passwordChangedAt ? `Last changed ${formatWhen(profile.passwordChangedAt)}.` : "You're still using the starting password. Change it to something only you know."}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="pwCurrent">Current password</label>
          <div className="pw-wrap">
            <input id="pwCurrent" type={type} value={current} autoComplete="current-password"
              onChange={(e) => { setCurrent(e.target.value); setError(null); }} />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide passwords" : "Show passwords"}>
              <Icon name={show ? "eyeOff" : "eye"} size={17} />
            </button>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="pwNew">New password</label>
            <input id="pwNew" type={type} value={next} autoComplete="new-password"
              onChange={(e) => { setNext(e.target.value); setError(null); }} />
          </div>
          <div className="field">
            <label htmlFor="pwConfirm">Confirm new password</label>
            <input id="pwConfirm" type={type} value={confirm} autoComplete="new-password"
              onChange={(e) => { setConfirm(e.target.value); setError(null); }} />
          </div>
        </div>
        <ul className="pw-checks">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? "ok" : ""}><Icon name={c.ok ? "checkCircle" : "check"} size={14} /> {c.label}</li>
          ))}
        </ul>
        {error && <p className="settings-error" role="alert">{error}</p>}
        <div className="settings-actions">
          <button className="btn btn-primary btn-sm" disabled={!ready || saving}>{saving ? "Changing…" : "Change password"}</button>
        </div>
      </form>
    </Section>
  );
}

function NotificationsSection({ alertsOn, onToggleAlerts, notifyPermission }) {
  const permissionNote = {
    granted: "Desktop notifications are allowed in this browser.",
    denied: "Desktop notifications are blocked in this browser's site settings; you'll still hear the sound.",
    default: "Your browser will ask to allow desktop notifications when you turn alerts on.",
  }[notifyPermission] || "This browser doesn't support desktop notifications; you'll still hear the sound.";

  return (
    <Section icon="bell" title="Order alerts" hint="Applies to this device only.">
      <div className="settings-row">
        <div>
          <strong>New-order sound and notification</strong>
          <span>Plays a chime for each new order and repeats every 30 seconds until it's started.</span>
        </div>
        <button type="button" role="switch" aria-checked={alertsOn} className={`switch ${alertsOn ? "on" : ""}`}
          onClick={onToggleAlerts} aria-label="New-order alerts">
          <span />
        </button>
      </div>
      <p className="settings-note">{permissionNote}</p>
    </Section>
  );
}

export default function StaffSettings({ profile, canteenName, onProfileChange, push, onActionFailed, onLogout, alertsOn, onToggleAlerts, notifyPermission }) {
  return (
    <div className="settings-page">
      <div className="dash-header">
        <div>
          <h1 style={{ fontSize: 28 }}>Settings</h1>
          <p style={{ color: "var(--text-secondary)", marginTop: 6 }}>Manage your profile, password and alerts.</p>
        </div>
      </div>

      <ProfileSection profile={profile} canteenName={canteenName} onProfileChange={onProfileChange} push={push} onActionFailed={onActionFailed} />
      <PasswordSection profile={profile} onProfileChange={onProfileChange} push={push} onActionFailed={onActionFailed} />
      <NotificationsSection alertsOn={alertsOn} onToggleAlerts={onToggleAlerts} notifyPermission={notifyPermission} />

      <Section icon="logout" title="Session" hint="You stay signed in on this device until you log out.">
        <div className="settings-actions" style={{ justifyContent: "flex-start" }}>
          <button className="btn btn-outline btn-sm" onClick={onLogout}><Icon name="logout" size={16} /> Log out</button>
        </div>
      </Section>
    </div>
  );
}
