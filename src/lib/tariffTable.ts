export interface SlabRate {
  id: string;
  label: string;
  minUnits: number;
  maxUnits: number | null;
  ratePerUnit: number;
  fixedChargePerKw: number;
}

export interface TariffTable {
  version: string;
  sourceLabel: string;
  updatedAt: string;
  protectedSlabs: SlabRate[];
  unprotectedSlabs: SlabRate[];
  lifelineSlabs: SlabRate[];
  fca: {
    ratePerUnit: number;
    label: string;
    sroRef: string;
    validFrom: string;
    validTo: string;
  };
  qta: {
    ratePerUnit: number;
    label: string;
    sroRef: string;
    validFrom: string;
    validTo: string;
  };
  debtSurcharge: {
    protected: number;
    unprotected: number;
    lifeline: number;
    sroRef: string;
  };
  gstRate: number;
  incomeTaxRate: number;
  incomeTaxThreshold: number;
  electricityDutyRate: number;
  keElectricityDutyRate: number;
  electricityDutyNote: string;
  minimumBill: {
    singlePhase: number;
    threePhase: number;
  };
  touRates: {
    peak: number;
    offPeak: number;
    fixedChargePerKw?: number;
    sroRef: string;
  };
}

/**
 * NEPRA S.R.O. 279(I)/2026 (Feb 2026), residential under 5 kW + ToU >= 5 kW.
 * Nov 2026 FCA: S.R.O. 2094(I)/2026 (6 Nov 2026).
 * Sept–Nov 2026 QTA: S.R.O. 1501(I)/2026.
 * Punjab DISCOs electricity duty = Rs 0 (collection stopped July 2025); K-Electric = 1.5%.
 * PTV fee removed July 2025 (excluded from tariff table).
 */
export const DEFAULT_TARIFF_TABLE: TariffTable = {
  version: '2026.11.06-sro279',
  sourceLabel: 'NEPRA S.R.O. 279(I)/2026 (Feb 2026)',
  updatedAt: '2026-11-06',
  protectedSlabs: [
    {
      id: 'prot-1-100',
      label: '1–100 units (Protected)',
      minUnits: 0,
      maxUnits: 100,
      ratePerUnit: 10.54,
      fixedChargePerKw: 200,
    },
    {
      id: 'prot-101-200',
      label: '101–200 units (Protected)',
      minUnits: 101,
      maxUnits: 200,
      ratePerUnit: 13.01,
      fixedChargePerKw: 300,
    },
  ],
  unprotectedSlabs: [
    {
      id: 'unprot-1-100',
      label: '1–100 units (Unprotected)',
      minUnits: 0,
      maxUnits: 100,
      ratePerUnit: 22.44,
      fixedChargePerKw: 275,
    },
    {
      id: 'unprot-101-200',
      label: '101–200 units (Unprotected)',
      minUnits: 101,
      maxUnits: 200,
      ratePerUnit: 28.91,
      fixedChargePerKw: 300,
    },
    {
      id: 'unprot-201-300',
      label: '201–300 units (Unprotected)',
      minUnits: 201,
      maxUnits: 300,
      ratePerUnit: 33.10,
      fixedChargePerKw: 350,
    },
    {
      id: 'unprot-301-400',
      label: '301–400 units (Unprotected)',
      minUnits: 301,
      maxUnits: 400,
      ratePerUnit: 36.46,
      fixedChargePerKw: 400,
    },
    {
      id: 'unprot-401-500',
      label: '401–500 units (Unprotected)',
      minUnits: 401,
      maxUnits: 500,
      ratePerUnit: 38.95,
      fixedChargePerKw: 500,
    },
    {
      id: 'unprot-501-600',
      label: '501–600 units (Unprotected)',
      minUnits: 501,
      maxUnits: 600,
      ratePerUnit: 40.22,
      fixedChargePerKw: 675,
    },
    {
      id: 'unprot-601-700',
      label: '601–700 units (Unprotected)',
      minUnits: 601,
      maxUnits: 700,
      ratePerUnit: 41.85,
      fixedChargePerKw: 675,
    },
    {
      id: 'unprot-701-plus',
      label: '700+ units (Unprotected)',
      minUnits: 701,
      maxUnits: null,
      ratePerUnit: 47.20,
      fixedChargePerKw: 675,
    },
  ],
  lifelineSlabs: [
    {
      id: 'life-1-50',
      label: '1–50 units (Lifeline)',
      minUnits: 0,
      maxUnits: 50,
      ratePerUnit: 3.95,
      fixedChargePerKw: 0,
    },
    {
      id: 'life-51-100',
      label: '51–100 units (Lifeline)',
      minUnits: 51,
      maxUnits: 100,
      ratePerUnit: 7.74,
      fixedChargePerKw: 0,
    },
  ],
  fca: {
    ratePerUnit: 2.3673,
    label: 'Nov 2026 bills (Sept 2026 fuel)',
    sroRef: 'S.R.O. 2094(I)/2026 (6 Nov 2026)',
    validFrom: '2026-11',
    validTo: '2026-11',
  },
  qta: {
    ratePerUnit: 0.5194,
    label: 'Sept–Nov 2026 quarter',
    sroRef: 'S.R.O. 1501(I)/2026',
    validFrom: '2026-09',
    validTo: '2026-11',
  },
  debtSurcharge: {
    protected: 0.43,
    unprotected: 3.23,
    lifeline: 0,
    sroRef:
      'FC / financing-cost surcharge — Rs 3.23 unprotected, Rs 0.43 protected, lifeline exempt; separate from the NEPRA rate table (does not appear in Annex A-1). Sources: UrduPoint bill explainer (24 Nov 2026); qaaf.com.pk calculator; InsightPakistan calculator.',
  },
  gstRate: 0.18,
  incomeTaxRate: 0.075,
  incomeTaxThreshold: 25000,
  electricityDutyRate: 0,
  keElectricityDutyRate: 0.015,
  electricityDutyNote:
    'Rs 0 for Punjab DISCOs (bill collection stopped July 2025; K-Electric = 1.5%; admin-editable)',
  minimumBill: {
    singlePhase: 75,
    threePhase: 150,
  },
  touRates: {
    peak: 46.85,
    offPeak: 34.53,
    fixedChargePerKw: 675,
    sroRef: 'NEPRA S.R.O. 279(I)/2026 — Residential ToU (≥5 kW)',
  },
};
