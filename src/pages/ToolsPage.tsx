import { Link } from 'react-router-dom';

const TOOLS = [
  { to: '/upload', name: 'Check My Bill', desc: 'Photo ya units — exact NEPRA hisab + 6-agent explainer.' },
  { to: '/calculators', name: 'Bill Calculators', desc: 'Units × price, 200 vs 201 cliff, bill zyada kyun, solar payback.' },
  { to: '/guardian', name: 'Mid-Month Guardian', desc: 'Meter reading se pehle bata de — 200 cross to nahi ho raha.' },
  { to: '/plan', name: 'Savings Plan', desc: 'Unit target + appliance hours — agle month kitna bache ga.' },
  { to: '/solar', name: 'Solar 2026 Simulator', desc: 'Kitne kW, kitni bachat, grid-tied ya hybrid — payback ke saath.' },
  { to: '/complaints', name: 'Complaint Tracker', desc: '118 se NEPRA tak — complaint number + escalation ladder.' },
  { to: '/bills', name: 'My Bills', desc: 'Saari checked bills, history ke saath.' },
  { to: '/agent', name: 'BijliBuddy Agent', desc: 'Chat + voice — bill ka har sawal, verified jawab.' },
  { to: '/ask', name: 'Ask the Crew', desc: '44 verified Q&As + 6 real WAPDA call scenarios.' },
  { to: '/faq', name: 'FAQs', desc: 'Sab se zyada pooche gaye sawal, researched jawab.' },
  { to: '/blog', name: 'Tariff & Solar Blog', desc: '200-unit cliff, 300 vs 301, solar net billing — tafseel se.' },
  { to: '/sources', name: 'Verified Sources', desc: 'S.R.O. numbers aur official links — har figure ka saboot.' },
  { to: '/how-to-use', name: 'How to Use', desc: 'Website + agent kaise use karein — step by step.' },
  { to: '/invite', name: 'Invite & Pro Loop', desc: 'Dost ko invite karein — dono ko Pro unlock.' },
];

export default function ToolsPage() {
  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>🧰 Saare Tools</h1>
        <p>Bill se mutaliq har tool — ek jagah. Sab free, sab exact NEPRA hisab par.</p>
      </div>

      <div className="bb-qa-grid">
        {TOOLS.map((t) => (
          <Link key={t.to} to={t.to} className="bb-card bb-tool-card">
            <h3 style={{ margin: 0 }}>{t.name}</h3>
            <p style={{ margin: '0.35rem 0 0' }}>{t.desc}</p>
            <span className="bb-agent-suggest">Open →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
