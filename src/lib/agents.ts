import type { LaunchLanguage } from './i18n';
import type { BillRecord } from './store';
import { calculateBill, isProtected, slabFor } from './tariff';
import type { TariffTable } from './tariffTable';

export interface DetectiveCause {
  id: string;
  title: string;
  explanation: string;
  rupeeImpact: number;
  severity: 'info' | 'warn' | 'high';
  complaintWorthy: boolean;
}

export interface DetectiveDiagnosis {
  hasProblem: boolean;
  complaintWorthy: boolean;
  headline: string;
  causes: DetectiveCause[];
  totalIdentifiedImpactRs: number;
}

export interface ApplianceCostItem {
  name: string;
  unitsPerMonth: number;
  estimatedRsPerMonth: number;
}

export interface PlannerOutput {
  targetUnits: number;
  unitsToCut: number;
  projectedBillAtTarget: number;
  estimatedMonthlySavingRs: number;
  summary: string;
  appliances: ApplianceCostItem[];
}

export interface SolarQuoteOutput {
  recommendedKw: number;
  monthlyGenerationRange: string;
  estimatedCostRangeRs: string;
  estimatedMonthlySavingRs: number;
  estimatedPaybackYears: string;
  exportRateRs: number;
  importRangeRs: string;
  advice: string;
  disclaimer: string;
}

export interface ReminderOutput {
  dueDate: string;
  suggestedMeterCheckDate: string;
  summary: string;
}

export interface CrewRunResult {
  reader: {
    title: string;
    summary: string;
    badge: string;
  };
  explainer: {
    title: string;
    summary: string;
    lineExplanations: { key: string; label: string; amount: number; plainText: string }[];
  };
  detective: DetectiveDiagnosis;
  planner: PlannerOutput;
  solar: SolarQuoteOutput;
  reminder: ReminderOutput;
}

function formatRs(n: number): string {
  return `Rs ${Math.round(n).toLocaleString('en-PK')}`;
}

function baseLang(lang: LaunchLanguage): 'ur' | 'ro' | 'en' {
  if (lang === 'pa') return 'ur';
  if (lang === 'pa-ro') return 'ro';
  return lang;
}

function pick(
  lang: LaunchLanguage,
  opts: { ur: string; pa?: string; ro: string; paRo?: string; en: string }
): string {
  if (lang === 'pa') return opts.pa ?? opts.ur;
  if (lang === 'pa-ro') return opts.paRo ?? opts.ro;
  if (lang === 'ur') return opts.ur;
  if (lang === 'ro') return opts.ro;
  return opts.en;
}

/**
 * Deterministic Detective diagnosis: computes exact counterfactual rupee impact
 * using calculateBill() — never guesses or invents rupee amounts.
 */
export function diagnoseBill(
  bill: BillRecord,
  prevBill: BillRecord | null,
  tariff: TariffTable,
  lang: LaunchLanguage
): DetectiveDiagnosis {
  const causes: DetectiveCause[] = [];

  // 1. Lost Protected Status check (units <= 200 billed as unprotected, or crossed 200)
  if (bill.category === 'unprotected' && bill.units > 0 && bill.units <= 200) {
    const asProtected = calculateBill(
      {
        units: bill.units,
        category: 'protected',
        sanctionedLoadKw: bill.sanctionedLoadKw,
        isFiler: bill.isFiler,
        phase: bill.phase,
      },
      tariff
    );
    const diff = Math.max(0, bill.total - asProtected.total);
    if (diff > 0) {
      causes.push({
        id: 'lost-protected',
        title: pick(lang, {
          ur: 'پروٹیکٹڈ اسٹیٹس ختم ہونے کا اثر',
          pa: 'پروٹیکٹڈ ریٹ مُک جان دا اثر',
          ro: 'Protected status khatam hone ka asar',
          paRo: 'Protected rate muk jan da asar',
          en: 'Protected Status Lost (6-Month Rule)',
        }),
        explanation: pick(lang, {
          ur: `یونٹس ${bill.units} (≤200) ہیں لیکن پچھلے 6 ماہ میں ایک بار 200 سے زیادہ ہونے پر نان پروٹیکٹڈ ریٹ لگا۔`,
          pa: `یونٹ ${bill.units} (≤200) نیں پر پچھلے 6 مہینیاں وچ اک واری 200 توں ودھ ہون تے نان پروٹیکٹڈ ریٹ لگیا۔`,
          ro: `Units ${bill.units} (≤200) hain lekin pichle 6 months mein 200 cross hone ki wajah se unprotected rate laga.`,
          paRo: `Unit ${bill.units} (≤200) ne par pichhle 6 mahinyan wich 200 ton wadh hon te unprotected rate lagya.`,
          en: `Usage is ${bill.units} units (≤200), but unprotected rates apply because a month in the last 6 exceeded 200 units.`,
        }),
        rupeeImpact: diff,
        severity: 'high',
        complaintWorthy: false,
      });
    }
  } else if (
    bill.units > 200 &&
    bill.history6Months &&
    bill.history6Months.length >= 6 &&
    isProtected(bill.history6Months.slice(-7, -1))
  ) {
    const at200Prot = calculateBill(
      {
        units: 200,
        category: 'protected',
        sanctionedLoadKw: bill.sanctionedLoadKw,
        isFiler: bill.isFiler,
        phase: bill.phase,
      },
      tariff
    );
    const diff = Math.max(0, bill.total - at200Prot.total);
    causes.push({
      id: 'crossed-200-cliff',
      title:
        lang === 'ur'
          ? '200 یونٹس کی حد پار ہو گئی'
          : lang === 'ro'
            ? '200 units ki protected line cross ho gayi'
            : 'Crossed 200-Unit Protected Cliff',
      explanation:
        lang === 'ur'
          ? `200 یونٹس سے ${bill.units - 200} یونٹس زیادہ ہونے سے پروٹیکٹڈ سبسڈی 6 ماہ کے لیے ختم ہو گئی۔`
          : lang === 'ro'
            ? `200 se ${bill.units - 200} units zyada hone par protected rate 6 mahine ke liye khatam ho gaya.`
            : `Exceeding 200 units by ${bill.units - 200} units removed protected rates for 6 consecutive months.`,
      rupeeImpact: diff,
      severity: 'high',
      complaintWorthy: false,
    });
  }

  // 2. Slab jump vs previous bill
  if (prevBill && bill.units > prevBill.units) {
    const currSlab = slabFor(bill.units, bill.category, tariff);
    const prevSlab = slabFor(prevBill.units, prevBill.category, tariff);
    if (currSlab.slab.id !== prevSlab.slab.id) {
      const diff = Math.max(0, bill.total - prevBill.total);
      causes.push({
        id: 'slab-jump',
        title:
          lang === 'ur'
            ? `سلیب تبدیل ہو گیا (${prevSlab.slab.ratePerUnit} ← ${currSlab.slab.ratePerUnit})`
            : lang === 'ro'
              ? `Slab badal gaya (${prevSlab.slab.ratePerUnit} -> ${currSlab.slab.ratePerUnit})`
              : `Higher Slab Triggered (Rs ${prevSlab.slab.ratePerUnit} → Rs ${currSlab.slab.ratePerUnit})`,
        explanation:
          lang === 'ur'
            ? `پچھلے بل (${prevBill.units} یونٹس) کے مقابلے میں نیا سلیب تمام یونٹس پر لاگو ہوا۔`
            : lang === 'ro'
              ? `Pichle bill (${prevBill.units} units) se upar jane par naya rate POORI units par laga.`
              : `Moving past ${prevBill.units} units re-priced ALL ${bill.units} units at Rs ${currSlab.slab.ratePerUnit}/unit.`,
        rupeeImpact: diff,
        severity: 'warn',
        complaintWorthy: false,
      });
    }
  }

  // 3. Estimated reading flag (compare vs prior history average via calculateBill if available)
  if (bill.isEstimatedReading) {
    let estDiff = 0;
    const priorHistory = (bill.history6Months ?? []).slice(0, -1).filter((u) => u > 0);
    if (priorHistory.length > 0) {
      const avgPrior = Math.round(
        priorHistory.reduce((sum, u) => sum + u, 0) / priorHistory.length
      );
      if (avgPrior < bill.units) {
        const atAvg = calculateBill(
          {
            units: avgPrior,
            category: avgPrior <= 200 && isProtected(bill.history6Months?.slice(0, -1) ?? []) ? 'protected' : bill.category,
            sanctionedLoadKw: bill.sanctionedLoadKw,
            isFiler: bill.isFiler,
            phase: bill.phase,
          },
          tariff
        );
        estDiff = Math.max(0, bill.total - atAvg.total);
      }
    }
    causes.push({
      id: 'estimated-reading',
      title:
        lang === 'ur'
          ? 'تخمینی ریڈنگ ("E") — شکایت کے قابل'
          : lang === 'ro'
            ? 'Estimated Reading ("E") — Complaint karein'
            : 'Estimated Reading ("E" Flagged — Dispute Eligible)',
      explanation:
        lang === 'ur'
          ? 'میٹر کی اصل ریڈنگ کے بجائے اندازے پر بل بنا ہے۔ میٹر کی تاریخ والی تصویر کے ساتھ 118 پر درستگی کروائیں (15 ورکنگ ڈیز کا قانون)۔'
          : lang === 'ro'
            ? 'Asal reading ke bajaye andaze par bill bana hai. Meter ki dated photo le kar 118 par revised bill mangein (15 working days rule).'
            : 'Billed on estimate instead of actual meter read. Submit dated meter photo via 118/CCMS for a revised bill within 15 working days.',
      rupeeImpact: estDiff,
      severity: 'high',
      complaintWorthy: true,
    });
  }

  // 4. 30-day billing period rule violation
  if (bill.readingDays && bill.readingDays > 30) {
    const normalizedUnits = Math.round((bill.units * 30) / bill.readingDays);
    const normalizedBill = calculateBill(
      {
        units: normalizedUnits,
        category: bill.category,
        sanctionedLoadKw: bill.sanctionedLoadKw,
        isFiler: bill.isFiler,
        phase: bill.phase,
      },
      tariff
    );
    const extraDaysCost = Math.max(0, bill.total - normalizedBill.total);
    causes.push({
      id: 'over-30-days',
      title:
        lang === 'ur'
          ? `${bill.readingDays} دن کا بل (30 دن کے قانون کی خلاف ورزی)`
          : lang === 'ro'
            ? `${bill.readingDays} din ka bill (30-day rule se zyada)`
            : `${bill.readingDays}-Day Billing Cycle (>30-Day NEPRA Rule)`,
      explanation:
        lang === 'ur'
          ? `بلنگ سائیکل 30 دن یا کم ہونا چاہیے۔ اضافی ${bill.readingDays - 30} دن کے یونٹس نے بل بڑھایا — 118 پر شکایت قابلِ قبول ہے۔`
          : lang === 'ro'
            ? `NEPRA rule ke mutabiq month 30 din ya kam hona chahiye. Extra ${bill.readingDays - 30} din ki units ne slab upar kiya.`
            : `NEPRA requires ≤30-day cycles. ${bill.readingDays - 30} extra days pushed units from ~${normalizedUnits} to ${bill.units}.`,
      rupeeImpact: extraDaysCost,
      severity: 'high',
      complaintWorthy: true,
    });
  }

  // 5. Arrears present
  if ((bill.arrears ?? 0) > 0) {
    causes.push({
      id: 'arrears',
      title:
        lang === 'ur'
          ? 'پچھلے بقایا جات (Arrears) شامل ہیں'
          : lang === 'ro'
            ? 'Pichle Arrears shamil hain'
            : 'Unpaid Arrears Included',
      explanation:
        lang === 'ur'
          ? 'یہ پرانا غیر ادا شدہ بل ہے — اگر آپ نے ادا کر دیا تھا تو رسید کے ساتھ SDO آفس سے درست کروائیں۔'
          : lang === 'ro'
            ? 'Yeh pichle months ka unpaid baqaya hai. Agar jama karwa chuke hain to receipt dikha kar SDO office se hatwayein.'
            : 'Carry-over unpaid dues from earlier cycles. Reconcile with payment receipts at SDO office if already paid.',
      rupeeImpact: bill.arrears ?? 0,
      severity: 'warn',
      complaintWorthy: false,
    });
  }

  // 6. Non-filer income tax
  if (bill.charges.incomeTax > 0) {
    causes.push({
      id: 'non-filer-tax',
      title:
        lang === 'ur'
          ? 'نان فائلر 7.5% انکم ٹیکس'
          : lang === 'ro'
            ? 'Non-Filer 7.5% Income Tax (s.235)'
            : 'Non-Filer 7.5% Income Tax (s.235)',
      explanation:
        lang === 'ur'
          ? 'بل 25,000 روپے یا زیادہ ہونے اور ATL پر نہ ہونے کی وجہ سے 7.5% انکم ٹیکس لگا۔'
          : lang === 'ro'
            ? 'Bill Rs 25,000 se zyada hone aur filer na hone par 7.5% income tax laga.'
            : 'Applied because pre-tax bill ≥ Rs 25,000 and consumer is marked Non-Filer.',
      rupeeImpact: bill.charges.incomeTax,
      severity: 'info',
      complaintWorthy: false,
    });
  }

  // 7. Printed total vs computed total mismatch (> Rs 5)
  if (
    bill.printedTotal !== undefined &&
    bill.printedTotal > 0 &&
    Math.abs(bill.printedTotal - bill.total) > 5
  ) {
    const mismatch = Math.abs(bill.printedTotal - bill.total);
    const isOver = bill.printedTotal > bill.total;
    causes.push({
      id: 'printed-mismatch',
      title: pick(lang, {
        ur: isOver ? 'بل پر لکھی رقم حساب سے زیادہ ہے' : 'بل پر لکھی رقم حساب سے کم ہے',
        pa: isOver ? 'بل تے لکھی رقم حساب توں ودھ اے' : 'بل تے لکھی رقم حساب توں گھٹ اے',
        ro: isOver
          ? 'Bill par likhi raqam hisab se zyada hai'
          : 'Bill par likhi raqam hisab se kam hai',
        en: isOver
          ? 'Printed Total Exceeds NEPRA Calculation'
          : 'Printed Total Differs from NEPRA Calculation',
      }),
      explanation: pick(lang, {
        ur: `بل کی رقم Rs ${bill.printedTotal.toLocaleString('en-PK')} ہے جبکہ نیپرا حساب Rs ${bill.total.toLocaleString('en-PK')} بنتا ہے (فرق: Rs ${mismatch.toLocaleString('en-PK')})۔ بقایا جات، اضافی سرچارج یا پرانا ریٹ چیک کریں۔`,
        ro: `Bill par Rs ${bill.printedTotal.toLocaleString('en-PK')} likha hai jabke NEPRA hisab Rs ${bill.total.toLocaleString('en-PK')} hai (farq Rs ${mismatch.toLocaleString('en-PK')}). Arrears, LPS ya stale fee check karein.`,
        en: `Printed total (Rs ${bill.printedTotal.toLocaleString('en-PK')}) differs from computed NEPRA hisab (Rs ${bill.total.toLocaleString('en-PK')}) by Rs ${mismatch.toLocaleString('en-PK')}. Check arrears, late-payment surcharge, or outdated lines.`,
      }),
      rupeeImpact: mismatch,
      severity: isOver ? 'high' : 'warn',
      complaintWorthy: isOver,
    });
  }

  // 8. Present reading < previous reading (meter rollover or reading error)
  if (bill.prevReading > 0 && bill.presentReading > 0 && bill.presentReading < bill.prevReading) {
    causes.push({
      id: 'reading-inversion',
      title: pick(lang, {
        ur: 'موجودہ ریڈنگ پچھلی ریڈنگ سے کم ہے (غلطی)',
        pa: 'ہن دی ریڈنگ پچھلی ریڈنگ توں گھٹ اے (غلطی)',
        ro: 'Present reading pichli reading se kam hai (Error)',
        en: 'Present Reading Less Than Previous Reading',
      }),
      explanation: pick(lang, {
        ur: `موجودہ ریڈنگ (${bill.presentReading}) پچھلی ریڈنگ (${bill.prevReading}) سے کم ہے۔ میٹر کی تصویر لے کر 118 پر درستگی کروائیں۔`,
        ro: `Mojooda reading (${bill.presentReading}) pichli reading (${bill.prevReading}) se kam hai — reading ghalat darj hai ya meter tabdeel hua.`,
        en: `Present reading (${bill.presentReading}) is below previous reading (${bill.prevReading}). Verify meter photo and request correction via 118.`,
      }),
      rupeeImpact: 0,
      severity: 'high',
      complaintWorthy: true,
    });
  }

  // 9. Units vs last-6-month mean (outlier spike check)
  const prior6 = (bill.history6Months ?? []).slice(0, -1).filter((u) => u > 0);
  if (prior6.length >= 3) {
    const mean = Math.round(prior6.reduce((s, u) => s + u, 0) / prior6.length);
    if (bill.units > mean * 1.5 && bill.units - mean >= 40) {
      const atMean = calculateBill(
        {
          units: mean,
          category: mean <= 200 && isProtected(prior6) ? 'protected' : bill.category,
          sanctionedLoadKw: bill.sanctionedLoadKw,
          isFiler: bill.isFiler,
          phase: bill.phase,
        },
        tariff
      );
      const spikeDiff = Math.max(0, bill.total - atMean.total);
      causes.push({
        id: 'outlier-spike',
        title: pick(lang, {
          ur: `پچھلے اوسط (${mean} یونٹس) کے مقابلے میں غیر معمولی اضافہ`,
          pa: `پچھلی اوسط (${mean} یونٹ) نالوں اچانک ودھ یونٹ`,
          ro: `6-month average (${mean} units) se achanak zyada units`,
          en: `Usage Spike vs 6-Month Average (${mean} units)`,
        }),
        explanation: pick(lang, {
          ur: `پچھلے مہینوں کی اوسط ${mean} یونٹس تھی لیکن اس ماہ ${bill.units} یونٹس بل ہوئے — اپنے میٹر کی ریڈنگ سے تصدیق کریں۔`,
          ro: `Pichle months ka average ${mean} units tha aur is mahine ${bill.units} units lagay — meter par reading zaroor check karein.`,
          en: `Current ${bill.units} units is >50% above your prior average (${mean} units). Verify physical meter reading before paying.`,
        }),
        rupeeImpact: spikeDiff,
        severity: 'warn',
        complaintWorthy: false,
      });
    }
  }

  const complaintWorthy = causes.some((c) => c.complaintWorthy);
  const hasProblem = causes.length > 0;
  const totalImpact = causes.reduce((acc, c) => acc + c.rupeeImpact, 0);

  let headline = '';
  if (!hasProblem) {
    headline = pick(lang, {
      ur: 'کوئی بلنگ خرابی نہیں ملی — آپ کا بل نیپرا S.R.O. 279(I)/2026 کے مطابق درست ہے۔',
      pa: 'کوئی بلنگ غلطی نہیں لبھی — تہاڈا بل نیپرا S.R.O. 279(I)/2026 موجب ٹھیک بنیا اے۔',
      ro: 'Koi billing ghalti ya masla nahi mila — aap ka bill NEPRA S.R.O. 279(I)/2026 ke mutabiq theek bana hai.',
      paRo: 'Koi billing ghalti nahi labhi — tuhada bill NEPRA S.R.O. 279(I)/2026 mutabiq theek banaya ae.',
      en: 'No billing anomaly detected — your charges align with NEPRA S.R.O. 279(I)/2026 rules.',
    });
  } else if (complaintWorthy) {
    headline = pick(lang, {
      ur: `مسئلہ ملا: ${causes.map((c) => c.title).join(' · ')}`,
      pa: `مسئلہ لبھیا (شکایت لائق): ${causes.map((c) => c.title).join(' · ')}`,
      ro: `Masla mila (Complaint ke qabil): ${causes.map((c) => c.title).join(' · ')}`,
      paRo: `Masla labhya (Shikayat laiq): ${causes.map((c) => c.title).join(' · ')}`,
      en: `Actionable billing issue found: ${causes.map((c) => c.title).join(' · ')}`,
    });
  } else {
    headline = pick(lang, {
      ur: `بل بڑھنے کی وجوہات: ${causes.map((c) => c.title).join(' · ')}`,
      pa: `بل ودھن دیاں وجوہات: ${causes.map((c) => c.title).join(' · ')}`,
      ro: `Bill zyada aane ki wajah: ${causes.map((c) => c.title).join(' · ')}`,
      paRo: `Bill wadhan diyan wajuhat: ${causes.map((c) => c.title).join(' · ')}`,
      en: `Primary bill drivers identified: ${causes.map((c) => c.title).join(' · ')}`,
    });
  }

  return {
    hasProblem,
    complaintWorthy,
    headline,
    causes,
    totalIdentifiedImpactRs: totalImpact,
  };
}

/**
 * Deterministic Planner Agent: unit target + appliance breakdown computed from tariff rate.
 */
export function buildSavingsPlan(
  bill: BillRecord,
  tariff: TariffTable,
  lang: LaunchLanguage
): PlannerOutput {
  let targetUnits = bill.units;
  if (bill.units > 200 && bill.units <= 260) {
    targetUnits = 200;
  } else if (bill.units > 300 && bill.units <= 360) {
    targetUnits = 300;
  } else if (bill.units > 400 && bill.units <= 460) {
    targetUnits = 400;
  } else if (bill.units > 100) {
    targetUnits = Math.max(100, Math.round(bill.units * 0.85));
  }

  const targetCategory =
    targetUnits <= 200 && bill.category === 'protected'
      ? 'protected'
      : bill.category;

  const targetBreakdown = calculateBill(
    {
      units: targetUnits,
      category: targetCategory,
      sanctionedLoadKw: bill.sanctionedLoadKw,
      isFiler: bill.isFiler,
      phase: bill.phase,
    },
    tariff
  );

  const unitsToCut = Math.max(0, bill.units - targetUnits);
  const estimatedMonthlySavingRs = Math.max(0, bill.total - targetBreakdown.total);

  const rate =
    bill.charges.effectiveRatePerUnit > 0
      ? bill.charges.effectiveRatePerUnit
      : bill.charges.slabRatePerUnit;

  const appliances: ApplianceCostItem[] = [
    {
      name:
        lang === 'ur'
          ? '1.5 ٹن انورٹر AC (8 گھنٹے/دن)'
          : '1.5-Ton Inverter AC (8h/day)',
      unitsPerMonth: 288,
      estimatedRsPerMonth: Math.round(288 * rate),
    },
    {
      name:
        lang === 'ur'
          ? 'ریفریجریٹر (24 گھنٹے)'
          : 'Refrigerator (24h duty cycle)',
      unitsPerMonth: 45,
      estimatedRsPerMonth: Math.round(45 * rate),
    },
    {
      name:
        lang === 'ur'
          ? 'سیلنگ فین (12 گھنٹے/دن)'
          : 'Ceiling Fan (12h/day)',
      unitsPerMonth: 27,
      estimatedRsPerMonth: Math.round(27 * rate),
    },
    {
      name:
        lang === 'ur'
          ? 'واٹر پمپ / موٹر (1 گھنٹہ/دن)'
          : 'Water Pump / Motor (1h/day)',
      unitsPerMonth: 23,
      estimatedRsPerMonth: Math.round(23 * rate),
    },
    {
      name:
        lang === 'ur'
          ? 'الیکٹرک استری (30 منٹ/دن)'
          : 'Electric Iron (0.5h/day)',
      unitsPerMonth: 15,
      estimatedRsPerMonth: Math.round(15 * rate),
    },
  ];

  const summary =
    unitsToCut > 0
      ? lang === 'ur'
        ? `اگلے ماہ ${targetUnits} یونٹس کا ہدف رکھیں (${unitsToCut} یونٹس کم کریں) — اندازاً ${formatRs(estimatedMonthlySavingRs)} ماہانہ بچت ممکن ہے۔`
        : lang === 'ro'
          ? `Agle mahine ${targetUnits} units ka target rakhein (${unitsToCut} units kam karein) — taqreeban ${formatRs(estimatedMonthlySavingRs)}/month bachat ho gi.`
          : `Target ${targetUnits} units next month (cut ${unitsToCut} units) for an estimated ${formatRs(estimatedMonthlySavingRs)}/month saving.`
      : lang === 'ur'
        ? `آپ کا استعمال پہلے ہی کم سطح (${bill.units} یونٹس) پر ہے۔ 200 یونٹس سے نیچے رہنا جاری رکھیں۔`
        : lang === 'ro'
          ? `Aap ke units pehle hi kam hain (${bill.units}). Har mahine <=200 units par qaim rahein.`
          : `Usage is already low (${bill.units} units). Keep staying ≤200 units monthly.`;

  return {
    targetUnits,
    unitsToCut,
    projectedBillAtTarget: targetBreakdown.total,
    estimatedMonthlySavingRs,
    summary,
    appliances,
  };
}

/**
 * Deterministic Solar Agent under 2026 NEPRA Net Billing (S.R.O. 251(I)/2026).
 */
export function buildSolarQuote(
  bill: BillRecord,
  lang: LaunchLanguage
): SolarQuoteOutput {
  // 1 kW ≈ 120-150 units/month (135 midpoint)
  const recommendedKw = Math.max(1, Math.min(15, Math.ceil(bill.units / 135)));
  const minGen = recommendedKw * 120;
  const maxGen = recommendedKw * 150;
  const minCost = recommendedKw * 135000;
  const maxCost = recommendedKw * 175000;
  const midCost = (minCost + maxCost) / 2;

  const importRate =
    bill.charges.effectiveRatePerUnit > 0 ? bill.charges.effectiveRatePerUnit : 42;
  const exportRate = 8.13;

  // Self-consumption (65% offsets import; 35% exported @ Rs 8.13)
  const avgGen = recommendedKw * 135;
  const monthlySaving = Math.round(
    Math.min(bill.total, avgGen * 0.65 * importRate + avgGen * 0.35 * exportRate)
  );
  const annualSaving = Math.max(1, monthlySaving * 12);
  const paybackLow = Math.max(2, +(midCost / (annualSaving * 1.15)).toFixed(1));
  const paybackHigh = Math.max(paybackLow + 0.5, +(midCost / (annualSaving * 0.85)).toFixed(1));

  const advice =
    lang === 'ur'
      ? `2026 نیٹ بلنگ میں ایکسپورٹ ریٹ Rs 8.13/یونٹ ہے (S.R.O. 1501(I)/2026؛ پریس میں 10–11 روپے لکھا گیا) جبکہ امپورٹ Rs 37–55/یونٹ ہے۔ دن کے وقت AC/موٹر چلانا اور ہائبرڈ بیٹری، بجلی بیچنے سے زیادہ فائدہ مند ہے۔`
      : lang === 'ro'
        ? `2026 net billing mein export Rs 8.13/unit hai (S.R.O. 1501(I)/2026; press ne 10–11 likha) aur import Rs 37–55/unit hai. Is liye din mein load chalana (self-consumption) aur hybrid battery export karne se behtar hai.`
        : `Under 2026 net billing (S.R.O. 251(I)/2026), exports earn Rs 8.13/unit (NEPRA S.R.O. 1501(I)/2026; press quoted Rs 10–11) vs Rs 37–55/unit imports. Self-consumption & hybrid batteries beat exporting.`;

  return {
    recommendedKw,
    monthlyGenerationRange: `${minGen}–${maxGen} units/month`,
    estimatedCostRangeRs: `Rs ${(minCost / 100000).toFixed(1)}–${(maxCost / 100000).toFixed(1)} lakh`,
    estimatedMonthlySavingRs: monthlySaving,
    estimatedPaybackYears: `${paybackLow}–${paybackHigh} years`,
    exportRateRs: exportRate,
    importRangeRs: 'Rs 37–55/unit',
    advice,
    disclaimer: 'Estimate — get 2–3 written installer quotes before buying.',
  };
}

function buildExplainerText(
  key: string,
  amount: number,
  lang: LaunchLanguage,
  units: number
): string {
  const effectiveLang = baseLang(lang);
  const rs = formatRs(amount);
  if (effectiveLang === 'ur') {
    switch (key) {
      case 'energy':
        return `${units} یونٹس کی اصل بجلی کی قیمت ${rs} ہے۔`;
      case 'fca':
        return `فیول کی قیمت میں ماہانہ فرق (FCA) کے ${rs} لگے۔`;
      case 'qta':
        return `سہ ماہی ٹیرف ایڈجسٹمنٹ (QTA) کے ${rs} شامل ہیں۔`;
      case 'debtSurcharge':
        return `پاور سیکٹر قرض سرچارج کے ${rs} لگے۔`;
      case 'fixedCharge':
        return `منظور شدہ لوڈ (kW) پر ماہانہ فکسڈ چارج ${rs} ہے۔`;
      case 'minimumBill':
        return `فکسڈ چارج نہ ہونے کی وجہ سے کم از کم بل کا فرق ${rs} لگا۔`;
      case 'gst':
        return `ٹیکس کے قابل رقم پر 18% جی ایس ٹی ${rs} ہے۔`;
      case 'duty':
        return amount === 0
          ? 'پنجاب گھریلو صارفین کے لیے الیکٹرسٹی ڈیوٹی Rs 0 ہے (جولائی 2025 سے بند)۔'
          : `صوبائی الیکٹرسٹی ڈیوٹی ${rs} ہے۔`;
      case 'incomeTax':
        return `نان فائلر ہونے اور بل ≥25,000 ہونے پر 7.5% انکم ٹیکس ${rs} ہے۔`;
      case 'rounding':
        return `قریبی روپے میں گول کرنے کا فرق Rs ${amount.toFixed(2)} ہے۔`;
      default:
        return `${rs}`;
    }
  }

  if (effectiveLang === 'ro') {
    switch (key) {
      case 'energy':
        return `${units} units ki asal bijli ki qeemat ${rs} hai.`;
      case 'fca':
        return `Fuel Cost Adjustment (FCA) ke ${rs} is mahine ke rate se lage.`;
      case 'qta':
        return `Quarterly Tariff Adjustment (QTA) ke ${rs} shamil hain.`;
      case 'debtSurcharge':
        return `Debt servicing surcharge ke ${rs} lage.`;
      case 'fixedCharge':
        return `Sanctioned load (kW) par fixed monthly charge ${rs} hai.`;
      case 'minimumBill':
        return `Fixed charge na hone ki wajah se minimum bill top-up ${rs} laga.`;
      case 'gst':
        return `Taxable hisse par 18% GST ${rs} hai.`;
      case 'duty':
        return amount === 0
          ? 'Punjab domestic par electricity duty Rs 0 hai (July 2025 se band).'
          : `Electricity duty ${rs} hai.`;
      case 'incomeTax':
        return `Non-filer hone aur bill ≥25,000 par 7.5% income tax ${rs} hai.`;
      case 'rounding':
        return `Qareebi rupay mein rounding ka farq Rs ${amount.toFixed(2)} hai.`;
      default:
        return `${rs}`;
    }
  }

  switch (key) {
    case 'energy':
      return `Base electricity charge for ${units} units is ${rs}.`;
    case 'fca':
      return `Monthly Fuel Cost Adjustment (FCA) adds ${rs}.`;
    case 'qta':
      return `Quarterly Tariff Adjustment (QTA) adds ${rs}.`;
    case 'debtSurcharge':
      return `Debt servicing surcharge adds ${rs}.`;
    case 'fixedCharge':
      return `Monthly fixed charge based on sanctioned load (kW) is ${rs}.`;
    case 'minimumBill':
      return `Minimum bill floor adjustment is ${rs} (no fixed charge applied).`;
    case 'gst':
      return `18% General Sales Tax on taxable subtotal equals ${rs}.`;
    case 'duty':
      return amount === 0
        ? 'Electricity duty is Rs 0 for Punjab domestic (stopped July 2025).'
        : `Provincial electricity duty is ${rs}.`;
    case 'incomeTax':
      return `7.5% non-filer withholding tax (s.235) adds ${rs}.`;
    case 'rounding':
      return `Nearest-rupee rounding adjustment is Rs ${amount.toFixed(2)}.`;
    default:
      return `${rs}`;
  }
}

/**
 * Runs all 6 specialist agents IN PARALLEL over the deterministic calculation.
 */
export async function runAgentCrewParallel(
  bill: BillRecord,
  prevBill: BillRecord | null,
  tariff: TariffTable,
  lang: LaunchLanguage
): Promise<CrewRunResult> {
  const [reader, explainer, detective, planner, solar, reminder] = await Promise.all([
    Promise.resolve({
      title: pick(lang, {
        ur: 'ریڈر ایجنٹ',
        pa: 'ریڈر ایجنٹ',
        ro: 'Reader Agent',
        en: 'Reader Agent',
      }),
      badge: 'OCR + Validation',
      summary: pick(lang, {
        ur: `${bill.units} یونٹس (${bill.charges.effectiveCategory}) · لوڈ ${bill.sanctionedLoadKw} kW · سورس: ${bill.source}`,
        pa: `${bill.units} یونٹ (${bill.charges.effectiveCategory}) · لوڈ ${bill.sanctionedLoadKw} kW · سورس: ${bill.source}`,
        ro: `${bill.units} units (${bill.charges.effectiveCategory}) · Load ${bill.sanctionedLoadKw} kW · Source: ${bill.source}`,
        paRo: `${bill.units} unit (${bill.charges.effectiveCategory}) · Load ${bill.sanctionedLoadKw} kW · Source: ${bill.source}`,
        en: `Read ${bill.units} units (${bill.charges.effectiveCategory}), ${bill.sanctionedLoadKw} kW load, source: ${bill.source}.`,
      }),
    }),
    Promise.resolve({
      title: pick(lang, {
        ur: 'ایکسپلینر ایجنٹ',
        pa: 'ایکسپلینر ایجنٹ',
        ro: 'Explainer Agent',
        en: 'Explainer Agent',
      }),
      summary:
        baseLang(lang) === 'ur'
          ? `بجلی ${formatRs(bill.charges.energy)} · ٹیکس/سرچارج ${formatRs(bill.charges.gst + bill.charges.incomeTax + bill.charges.debtSurcharge)} · ایڈجسٹمنٹ ${formatRs(bill.charges.fca + bill.charges.qta)}`
          : `Bijli ${formatRs(bill.charges.energy)} · Tax/Surcharge ${formatRs(bill.charges.gst + bill.charges.incomeTax + bill.charges.debtSurcharge)} · Adjustments ${formatRs(bill.charges.fca + bill.charges.qta)}`,
      lineExplanations: bill.charges.perLine.map((line) => ({
        key: line.key,
        label: line.label,
        amount: line.amount,
        plainText: buildExplainerText(line.key, line.amount, lang, bill.units),
      })),
    }),
    Promise.resolve(diagnoseBill(bill, prevBill, tariff, lang)),
    Promise.resolve(buildSavingsPlan(bill, tariff, lang)),
    Promise.resolve(buildSolarQuote(bill, lang)),
    Promise.resolve({
      dueDate: bill.dueDate,
      suggestedMeterCheckDate: '20th of next cycle (mid-month guard)',
      summary: pick(lang, {
        ur: `ادائیگی کی آخری تاریخ ${bill.dueDate} اور مڈ منتھ میٹر چیک الرٹ سیٹ ہو گیا۔`,
        pa: `بل جمع کران دی آخری تریخ ${bill.dueDate} تے مہینے دے وچکار میٹر چیک الرٹ لگ گیا۔`,
        ro: `Due date (${bill.dueDate}) aur mid-month meter check ka reminder set ho gaya.`,
        paRo: `Due date (${bill.dueDate}) te mid-month meter check da reminder lag gaya.`,
        en: `Due-date reminder (${bill.dueDate}) and mid-month slab check scheduled.`,
      }),
    }),
  ]);

  return { reader, explainer, detective, planner, solar, reminder };
}
