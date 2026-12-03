import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconBook } from '../components/Icons';

interface BlogPost {
  id: string;
  category: 'Slabs & Tariffs' | 'Solar 2026' | 'Consumer Rights';
  title: string;
  summary: string;
  readTime: string;
  date: string;
  image?: string;
  imageAlt?: string;
  paragraphs: string[];
  keyNumbers: string[];
  ctaTo: string;
  ctaLabel: string;
}

const BLOG_POSTS: BlogPost[] = [
  {
    id: 'protected-200-cliff',
    category: 'Slabs & Tariffs',
    title: 'The 200-Unit Cliff: Why 1 Extra Unit Costs Rs 5,798 (and Lasts 6 Months)',
    summary:
      'Crossing from 200 to 201 units ends telescopic protected billing and re-prices all units for 6 consecutive months.',
    readTime: '2 min read',
    date: '2026-12-01',
    image: './images/electric-meter.jpg',
    imageAlt: 'Household electricity meter on wall',
    paragraphs: [
      'Under NEPRA S.R.O. 279(I)/2026, a Protected domestic consumer (<=200 units in every single month of the last 6 months, non-ToU, <5 kW) pays telescopic rates: Rs 10.54/unit for units 1-100 and Rs 13.01/unit for units 101-200. At 200 units on a 1 kW single-phase meter (Nov 2026 rates), the total bill is Rs 3,916.',
      'At 201 units, protected status breaks immediately. All 201 units are re-priced at the unprotected 201-300 slab rate of Rs 33.10/unit, Debt Surcharge jumps from Rs 0.43 to Rs 3.23/unit, and the bill leaps to Rs 9,714 — a Rs 5,798 jump from 1 unit.',
      'Crucially, NEPRA checks 6 consecutive months — never an average. One month at 201 units disqualifies protected rates for the next 6 cycles until you log 6 straight months at <=200 units again.',
    ],
    keyNumbers: ['200 units protected: Rs 3,916', '201 units unprotected: Rs 9,714', '6 consecutive months <=200 required'],
    ctaTo: '/guardian',
    ctaLabel: 'Check Mid-Month Guardian',
  },
  {
    id: 'slab-300-301-and-removed-fees',
    category: 'Slabs & Tariffs',
    title: '300 vs 301 Units (Rs 14,296 vs Rs 15,594) & What Was Removed From Bills',
    summary:
      'Why 1 unit above 300 re-prices every unit at Rs 36.46, plus current FCA, QTA, zero Punjab duty, and no PTV fee.',
    readTime: '2 min read',
    date: '2026-11-28',
    paragraphs: [
      'Unprotected domestic slabs are non-telescopic: crossing 300 units moves the entire bill from Rs 33.10/unit (Rs 14,296 at 1 kW) to Rs 36.46/unit across all 301 units (Rs 15,594) — a Rs 1,298 jump for a single kWh.',
      'For November 2026, notified adjustments include FCA at Rs 2.3673/unit (S.R.O. 2094(I)/2026) and QTA at Rs 0.5194/unit (S.R.O. 1501(I)/2026), with 18% GST on the taxable subtotal and 7.5% s.235 income tax only if non-filer and pre-tax bill >= Rs 25,000.',
      'Many online calculators still add stale charges that were abolished in July 2025: PTV fee (Rs 35) is removed, and Punjab domestic Electricity Duty is Rs 0 (while K-Electric applies 1.5% Sindh duty).',
    ],
    keyNumbers: ['300 units: Rs 14,296', '301 units: Rs 15,594', 'FCA: Rs 2.3673/u · QTA: Rs 0.5194/u'],
    ctaTo: '/upload?tab=sample',
    ctaLabel: 'Test Sample Bills',
  },
  {
    id: 'solar-2026-net-billing',
    category: 'Solar 2026',
    title: '2026 Solar Net Billing: Why Daytime Self-Consumption Beats Exporting',
    summary:
      'Under S.R.O. 251(I)/2026, exports earn Rs 8.13/unit while grid imports cost Rs 37–55/unit. Size for self-use first.',
    readTime: '2 min read',
    date: '2026-11-22',
    image: './images/solar-home.jpg',
    imageAlt: 'Rooftop solar panels installed on a house',
    paragraphs: [
      'Under NEPRA Prosumer Regulations 2026 (S.R.O. 251(I)/2026), new net-billing contracts run for 5 years (down from 7), and system capacity cannot exceed your sanctioned load. Pre-9 Feb 2026 contracts keep legacy terms until expiry.',
      'Export credits are Rs 8.13/unit (NEPRA S.R.O. 1501(I)/2026 reference figure; press often cites Rs 10–11), whereas peak/slab grid imports cost Rs 37–55/unit. Every daytime unit you consume directly saves 4x to 6x more than exporting it.',
      'Running heavy daytime loads (inverter AC, water pump, washing machine, iron) during peak sun hours — or pairing a hybrid inverter with a LiFePO4 battery — delivers faster payback than oversizing for export.',
    ],
    keyNumbers: ['Export credit: Rs 8.13/unit', 'Grid import: Rs 37–55/unit', '5-year contract · capped at sanctioned load'],
    ctaTo: '/solar',
    ctaLabel: 'Open Solar 2026 Simulator',
  },
  {
    id: 'dispute-estimated-bill-118',
    category: 'Consumer Rights',
    title: 'Estimated ("E") or 35-Day Bill? How to Dispute via 118, CCMS & SDO',
    summary:
      'Know the 30-day billing cycle rule, the 15-working-day revision window, and the exact escalation ladder.',
    readTime: '2 min read',
    date: '2026-11-15',
    image: './images/sunny-rooftop.jpg',
    imageAlt: 'Sunny residential rooftop solar panels',
    paragraphs: [
      'If your bill is marked "E" (estimated) or covers more than 30 days (for example 35 days pushing you into a higher slab), you have grounds to request a revised bill.',
      'Step 1: Take a clear photo of your meter showing the reading and date, then file a complaint on 118 or ccms.pitc.com.pk and save your complaint number. Step 2: Submit a written application with your meter photo, CNIC, and 5–6 prior bills to your Sub-Division SDO — revised estimated bills are due within 15 working days.',
      'If unresolved, escalate to XEN / Head Q&A (QACCMS@PITC.COM.PK) and finally NEPRA Consumer Affairs (051-9207200) within 1 year of the billing error.',
    ],
    keyNumbers: ['<=30-day NEPRA billing rule', '15 working days for revised bill', 'NEPRA Helpline: 051-9207200'],
    ctaTo: '/complaints',
    ctaLabel: 'Open Complaint Tracker',
  },
];

const CATEGORIES = ['All', 'Slabs & Tariffs', 'Solar 2026', 'Consumer Rights'] as const;

function BlogThumb({ post, imgClass }: { post: BlogPost; imgClass: string }) {
  const [failed, setFailed] = useState(false);
  if (!post.image || failed) {
    return (
      <div className="bb-blog-visual" aria-label={post.imageAlt ?? post.title}>
        <div className="bb-stat-chip">{post.category}</div>
        <div style={{ fontSize: '1.05rem', fontWeight: 800, lineHeight: 1.3 }}>
          {post.keyNumbers[0]}
        </div>
        <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>
          {post.readTime} · {post.date}
        </div>
      </div>
    );
  }
  return (
    <img
      src={post.image}
      alt={post.imageAlt ?? post.title}
      className={imgClass}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function BlogPage() {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [activePostId, setActivePostId] = useState<string | null>(null);

  const visiblePosts =
    filter === 'All' ? BLOG_POSTS : BLOG_POSTS.filter((p) => p.category === filter);

  const activePost = BLOG_POSTS.find((p) => p.id === activePostId) ?? null;

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>
          <IconBook size={24} />
          <span>Tariff &amp; Solar Blog</span>
        </h1>
        <p>Short, verified guides built from NEPRA notifications and real bill math.</p>
      </div>

      <div className="bb-tabs" role="tablist" aria-label="Blog categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={filter === cat}
            onClick={() => {
              setFilter(cat);
              setActivePostId(null);
            }}
            className={`bb-tab-btn ${filter === cat ? 'is-active' : ''}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {activePost ? (
        <article className="bb-blog-article">
          <div className="bb-drawer-header">
            <div className="bb-blog-meta">
              <span className="bb-source-badge">{activePost.category}</span>
              <span>{activePost.readTime}</span>
              <span>{activePost.date}</span>
            </div>
            <button
              type="button"
              className="bb-btn bb-btn-outline bb-btn-sm"
              onClick={() => setActivePostId(null)}
            >
              Back to all posts
            </button>
          </div>

          <h2>{activePost.title}</h2>

          <BlogThumb post={activePost} imgClass="bb-hero-img" />

          <div className="bb-blog-article-body">
            {activePost.paragraphs.map((para, i) => (
              <p key={i} style={{ margin: 0 }}>
                {para}
              </p>
            ))}
          </div>

          <div className="bb-chips-wrap">
            {activePost.keyNumbers.map((num) => (
              <span key={num} className="bb-source-badge">
                {num}
              </span>
            ))}
          </div>

          <div className="bb-action-bar">
            <Link to={activePost.ctaTo} className="bb-btn bb-btn-primary">
              <span>{activePost.ctaLabel}</span>
              <IconArrowRight size={17} />
            </Link>
            <Link to="/sources" className="bb-btn bb-btn-outline">
              Verify Legal Sources
            </Link>
          </div>
        </article>
      ) : (
        <div className="bb-blog-grid">
          {visiblePosts.map((post) => (
            <article key={post.id} className="bb-blog-card">
              {post.image ? (
                <BlogThumb post={post} imgClass="bb-blog-img" />
              ) : (
                <div className="bb-blog-visual" aria-label="300 vs 301 unit bill jump chart">
                  <div className="bb-stat-chip">S.R.O. 279(I)/2026</div>
                  <div className="bb-blog-visual-bars">
                    <div className="bb-blog-visual-row">
                      <span>300u</span>
                      <div className="bb-blog-visual-bar" style={{ width: '68%' }} />
                      <span className="bb-money">Rs 14,296</span>
                    </div>
                    <div className="bb-blog-visual-row">
                      <span>301u</span>
                      <div
                        className="bb-blog-visual-bar"
                        style={{ width: '82%', background: '#fde047' }}
                      />
                      <span className="bb-money">Rs 15,594</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="bb-blog-body">
                <div className="bb-blog-meta">
                  <span className="bb-source-badge">{post.category}</span>
                  <span>{post.readTime}</span>
                  <span>{post.date}</span>
                </div>
                <h2>{post.title}</h2>
                <p>{post.summary}</p>
                <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="bb-btn bb-btn-outline bb-btn-sm"
                    onClick={() => setActivePostId(post.id)}
                  >
                    <span>Read guide</span>
                    <IconArrowRight size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
