import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { downloadReminderIcs } from '../lib/ics';
import {
  loadStore,
  redeemReferralCode,
  saveStore,
  type ReminderItem,
} from '../lib/store';

export default function InvitePage() {
  const [store, setStore] = useState(() => loadStore());
  const [friendCode, setFriendCode] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const ownCode = store.users.referralCode || 'BB-PK-200';
  const latestBill = store.bills[0] ?? store.admin.sampleBills[0];

  const handleRedeem = (e: FormEvent) => {
    e.preventDefault();
    const res = redeemReferralCode(store, friendCode);
    setStore(res.store);
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) setFriendCode('');
  };

  const handleCopyInvite = async () => {
    const msg = `⚡ Check your LESCO bill in plain Urdu/Punjabi with BijliBuddy! Use my referral code ${ownCode} so we both unlock the Pro Savings Plan: ${window.location.origin}/#/invite`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleAddDueReminder = () => {
    const current = loadStore();
    const due = latestBill?.dueDate ?? '2026-12-15';
    const nextRem: ReminderItem = {
      id: `rem-due-${Date.now()}`,
      billId: latestBill?.id ?? 'manual',
      dueDate: due,
      readingDate: '20th of month',
      done: false,
      label: `Monthly bill check + due date (${due})`,
    };
    const nextStore = { ...current, reminders: [nextRem, ...current.reminders] };
    saveStore(nextStore);
    setStore(nextStore);
  };

  const toggleReminderDone = (id: string) => {
    const nextStore = {
      ...store,
      reminders: store.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)),
    };
    saveStore(nextStore);
    setStore(nextStore);
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>🤝 Invite &amp; Monthly Loop</h1>
        <p>
          Invite a friend to unlock the Pro Savings Plan for both sides (local demo of the growth loop), track streaks, and manage due-date reminders.
        </p>
      </div>

      <section className="bb-kpi-grid-3">
        <div className="bb-card bb-kpi-box">
          <span>Your Referral Code</span>
          <strong>{ownCode}</strong>
          <small>Share with family or neighbours</small>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Pro Savings Plan</span>
          <strong className="bb-slab-num">
            {store.users.proUnlocked ? '🔓 Unlocked' : '🔒 Locked'}
          </strong>
          <small>Referrals redeemed: {store.users.referrals.length}</small>
        </div>
        <div className="bb-card bb-kpi-box">
          <span>Monthly Check Streak</span>
          <strong>🔥 {store.users.streakMonths} month(s)</strong>
          <small>Active reminders: {store.reminders.filter((r) => !r.done).length}</small>
        </div>
      </section>

      <div className="bb-two-col">
        <section className="bb-card bb-form-stack">
          <h2>📲 Invite a Friend</h2>
          <p>
            Share your code <strong>{ownCode}</strong>. When a friend enters your code (or you enter theirs below, e.g. <code>BB-FRIEND-01</code>), both unlock Pro savings tracking.
          </p>
          <div className="bb-action-bar">
            <button type="button" className="bb-btn bb-btn-primary" onClick={() => void handleCopyInvite()}>
              📋 {copied ? 'Invite Copied!' : 'Copy Invite Message'}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`⚡ BijliBuddy se apna LESCO bill check karein! Code: ${ownCode}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bb-btn bb-btn-teal"
            >
              WhatsApp Invite
            </a>
          </div>
        </section>

        <form onSubmit={handleRedeem} className="bb-card bb-form-stack">
          <h2>🎟️ Enter a Friend&apos;s Code</h2>
          <label className="bb-field">
            <span>Friend Referral Code (local demo)</span>
            <input
              type="text"
              value={friendCode}
              onChange={(e) => setFriendCode(e.target.value)}
              placeholder="e.g. BB-FRIEND-01"
              className="bb-input"
            />
          </label>
          <button type="submit" className="bb-btn bb-btn-amber">
            🔓 Unlock Pro Savings Plan
          </button>
          {feedback && (
            <div className={`bb-alert ${feedback.ok ? 'bb-alert-green' : 'bb-alert-danger'}`}>
              {feedback.msg}
            </div>
          )}
        </form>
      </div>

      <section className="bb-card bb-form-stack">
        <div className="bb-drawer-header">
          <h2>⏰ Monthly Bill &amp; Due-Date Reminders</h2>
          <div className="bb-action-bar">
            <button type="button" className="bb-btn bb-btn-outline" onClick={handleAddDueReminder}>
              + Add Reminder ({latestBill?.dueDate ?? '2026-12-15'})
            </button>
            {latestBill && (
              <button
                type="button"
                className="bb-btn bb-btn-teal"
                onClick={() => downloadReminderIcs(latestBill)}
              >
                📅 Download reminder (.ics)
              </button>
            )}
          </div>
        </div>

        {store.reminders.length === 0 ? (
          <p>
            No reminders yet. Add a monthly reminder or check a bill on <Link to="/upload">Upload</Link>.
          </p>
        ) : (
          <div className="bb-qa-grid">
            {store.reminders.map((rem) => (
              <label key={rem.id} className="bb-checkbox-row bb-qa-border">
                <input
                  type="checkbox"
                  checked={rem.done}
                  onChange={() => toggleReminderDone(rem.id)}
                />
                <span style={{ textDecoration: rem.done ? 'line-through' : 'none' }}>
                  <strong>{rem.label}</strong> — Due: {rem.dueDate}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
