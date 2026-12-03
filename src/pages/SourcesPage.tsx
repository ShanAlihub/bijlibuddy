export default function SourcesPage() {
  const sources = [
    {
      name: 'NEPRA (National Electric Power Regulatory Authority)',
      url: 'https://www.nepra.org.pk/',
      proves:
        'Official tariff notifications — search tariff notifications for S.R.O. 279(I)/2026 (12 Feb 2026), S.R.O. 2094(I)/2026 (FCA), S.R.O. 1501(I)/2026 (QTA), and S.R.O. 251(I)/2026 (Prosumer Regulations 2026).',
      checked: '2026-12-03',
    },
    {
      name: 'UrduPoint — Why Your Electricity Bill Is So High',
      url: 'https://www.urdupoint.com/business/explained/why-electricity-bill-is-so-high.html',
      proves:
        'Nov 2026 FCA (Rs 2.3673/unit, S.R.O. 2094(I)/2026), FC/debt surcharge (Rs 3.23/unit), electricity duty removal (July 2025), PTV fee removal, and 6-month consecutive ≤200 protected consumer rule.',
      checked: '2026-12-03',
    },
    {
      name: 'Oraan — Electricity Bill Calculator & Breakdown',
      url: 'https://www.oraan.com/blog/electricity-bill-calculator',
      proves:
        'S.R.O. 279(I)/2026 slab rates, QTA (Rs 0.5194/unit), 18% GST, 7.5% non-filer s.235 tax (≥ Rs 25,000), ToU rates (46.85 / 34.53), and minimum bill rules (Rs 75 / Rs 150). (Note: Oraan example totals used stale July FCA, duty & PTV.)',
      checked: '2026-12-03',
    },
    {
      name: 'Pakera — Electricity Unit Price & Slab Rates Pakistan 2026',
      url: 'https://pakera.pk/electricity-unit-price-slab-rates-pakistan-2026/',
      proves:
        'Full S.R.O. 279(I)/2026 fixed-charge schedule (lifeline exempt, protected 200/300, unprotected 275–675/kW), ToU ≥5 kW fixed charge (Rs 675/kW on max(50% load, MDI)), and lifeline FCA/QTA exemption.',
      checked: '2026-12-03',
    },
    {
      name: 'PowerPost — Net Metering & Net Billing Pakistan Guide',
      url: 'https://www.powerpost.pk/guides/net-metering-pakistan',
      proves:
        '2026 NEPRA Prosumer Regulations (S.R.O. 251(I)/2026): 5-year contract term, system size capped at sanctioned load, and legacy pre-9 Feb 2026 contract grandfathering.',
      checked: '2026-12-03',
    },
    {
      name: 'PITC / LESCO Official Duplicate Bill Portal',
      url: 'https://bill.pitc.com.pk/lescobill',
      proves:
        'Official 14-digit reference-number duplicate bill lookup portal hosted by Power Information Technology Company (PITC) for LESCO.',
      checked: '2026-12-03',
    },
    {
      name: 'Dawn — Net Billing 2026 Coverage',
      url: 'https://www.dawn.com/news/1972203',
      proves:
        'Import vs export rate gap (Rs 37–55/unit grid import vs ~Rs 10–11 press-quoted / Rs 8.13 NEPRA reference export credit) driving self-consumption + hybrid battery economics.',
      checked: '2026-12-03',
    },
  ];

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>📚 Verified Tariff &amp; Regulatory Sources</h1>
        <p>
          Every rate, rule, and legal citation in BijliBuddy comes from public NEPRA notifications and verified Pakistani energy references — never invented by an AI model.
        </p>
      </div>

      <div className="bb-qa-grid">
        {sources.map((src) => (
          <article key={src.url} className="bb-card bb-form-stack">
            <div className="bb-sample-top">
              <span className="bb-source-badge">Last checked: {src.checked}</span>
            </div>
            <h3>{src.name}</h3>
            <p style={{ margin: 0 }}>{src.proves}</p>
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bb-btn bb-btn-outline"
            >
              🔗 Open Source
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}
