import { loadStore } from '../lib/store';

/**
 * Ad slot placeholder. Ads are OFF by default; the admin enables a network and
 * pastes its code in Admin → Ads. Third-party ad scripts are NEVER executed
 * in this build — the slot shows a clearly labelled placeholder instead, so a
 * pasted code can never inject anything into the page. Live ad execution needs
 * a server-side review step (post-buildathon).
 */
export default function AdSlot({ placement, label }: { placement: string; label?: string }) {
  const store = loadStore();
  if (!store.admin.ads.enabled) return null;
  const active = store.admin.ads.networks.filter(
    (n) => n.enabled && n.placements.includes(placement)
  );
  if (active.length === 0) return null;
  return (
    <div className="bb-ad-slot" role="complementary" aria-label="Advertisement slot">
      <span className="bb-source-badge">Advertisement</span>
      <small>
        {label ?? 'Sponsored'} · {active.map((n) => n.name).join(', ')} (code saved — demo
        placeholder, no script executed)
      </small>
    </div>
  );
}
