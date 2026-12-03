import { Link } from 'react-router-dom';

export default function HowToUsePage() {
  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📖 Website Kaise Use Karein?</h1>
        <p>3 steps mein bill samjhein, phir agle month ka bill ghataein.</p>
      </div>

      <section className="bb-form-stack">
        <article className="bb-card">
          <h2>Step 1 — Bill check karein</h2>
          <p>
            <Link to="/upload">Check My Bill</Link> par bill ki photo upload karein — ya units
            haath se likhein, ya Sample A (150 units) try karein. Bill ki photo aap ke browser
            mein rehti hai, kahin upload nahi hoti.
          </p>
        </article>

        <article className="bb-card">
          <h2>Step 2 — 6 agents se samjhein</h2>
          <p>
            Result page par 6 agents batate hain: bill kyun zyada aaya, kis line mein kitne
            paise, slab ka farq, aur agle month kitne units bachane hain. Har figure NEPRA
            S.R.O. 279(I)/2026 ke mutabiq — andaza nahi.
          </p>
        </article>

        <article className="bb-card">
          <h2>Step 3 — Plan + Guardian</h2>
          <p>
            <Link to="/plan">Savings Plan</Link> se unit target set karein, aur{' '}
            <Link to="/guardian">Guardian</Link> se mid-month meter check karein taake 200
            units cross na hoon — 1 extra unit 6 months ka protected rate tor deta hai.
          </p>
        </article>

        <article className="bb-card">
          <h2>Agent kaise use karein?</h2>
          <ul>
            <li>
              Neeche right side par <strong>Agent</strong> button dabayein — chat khul jaye ga.
            </li>
            <li>Sawal likhein, ya units daal kar foran hisab lein (misal: 250 units).</li>
            <li>Jawab sunne ke liye 🔊 button — agent bol kar bhi batata hai.</li>
            <li>
              Poora agent page: <Link to="/agent">/agent</Link> — wahan quick questions bhi
              hain.
            </li>
            <li>
              Agent pehli dafa khud poochta hai: “Aap ki kya problem hai?” — jawab dein, woh
              guide kare ga.
            </li>
          </ul>
        </article>

        <article className="bb-card">
          <h2>Aur tools</h2>
          <ul>
            <li>
              <Link to="/calculators">Calculators</Link> — units × price, 200 vs 201 cliff,
              bill zyada kyun, solar payback.
            </li>
            <li>
              <Link to="/solar">Solar Simulator</Link> — kitne kW, kitni bachat, kitne saal
              mein wapas.
            </li>
            <li>
              <Link to="/complaints">Complaint Tracker</Link> — 118 se NEPRA tak escalation.
            </li>
            <li>
              <Link to="/faq">FAQs</Link> — sab se zyada pooche gaye sawal.
            </li>
            <li>
              <Link to="/blog">Blog</Link> — tariff aur solar ki tafseel.
            </li>
          </ul>
        </article>

        <article className="bb-card">
          <h2>App kaise install karein?</h2>
          <p>
            Home page par <strong>Install App</strong> button — BijliBuddy aap ke phone par app
            ki tarah install ho jata hai (PWA), offline tariff ke saath. APK file wala version
            buildathon ke baad aaye ga.
          </p>
        </article>
      </section>
    </div>
  );
}
