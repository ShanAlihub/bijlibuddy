import { searchKnowledgeBase } from './knowledge';
import type { AppStore } from './store';
import { calculateBill, cliffWarning } from './tariff';

export const AGENT_GREETING =
  'Welcome to BijliBuddy — hamari website par aane ka bahut shukriya! Aaj main aap ko aap ke bijli ke bill ke baare mein bataoon ga. Apna masla likhein, ya units bata dein — main exact NEPRA hisab nikaal kar doon ga.';

export const AGENT_AUTO_PROMPT =
  'Assalam-o-Alaikum! Main BijliBuddy agent hoon. Aap ki kya problem hai — bill zyada aaya, units samajh nahi aaye, ya solar ke baare mein poochna hai? Bill ki photo upload karein ya units likh dein.';

export const AGENT_QUICK_CHIPS = [
  '301 units ka bill 300 se zyada kyun?',
  'Mera bill 250 units ka kitna hoga?',
  'Protected 200 vs 201 units cliff',
  'Bill zyada hai — kya qist karwa sakta hoon?',
  'Solar lagwa loon to bill ZERO ho jaye ga?',
  'Website kaise use karoon?',
];

export interface AgentReply {
  text: string;
  source: string;
  suggestion?: string;
}

/** Parses a units number from free text ("250 units", "mera bill 320 ka"). */
export function parseUnits(text: string): number | null {
  const m = text.match(/(\d{1,4})\s*(?:units?|unit|u\b|یونٹ)/i) ?? text.match(/(\d{1,4})\s*(?:ka|ki|ka bill)/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n < 0 || n > 5000) return null;
  return n;
}

function formatRs(n: number): string {
  return `Rs ${Math.round(n).toLocaleString('en-PK')}`;
}

/**
 * Deterministic agent reply: greeting / how-to / units estimate (exact tariff
 * math, assumptions labelled) / verified knowledge base. Never invents a figure.
 */
export function getAgentReply(input: string, store: AppStore): AgentReply {
  const q = input.trim();
  const lower = q.toLowerCase();

  if (!q) {
    return { text: AGENT_AUTO_PROMPT, source: 'BijliBuddy Agent' };
  }

  if (/^(salam|assalam|hello|hi|aoa|welcome)\b/.test(lower) || lower.includes('welcome')) {
    return { text: AGENT_GREETING, source: 'BijliBuddy Agent' };
  }

  if (
    lower.includes('kaise use') ||
    lower.includes('how to use') ||
    lower.includes('website kaise') ||
    lower.includes('agent kaise') ||
    lower.includes('use karoon')
  ) {
    return {
      text: 'Website use karna asaan hai: (1) "Check My Bill" par bill ki photo upload karein ya units likhein. (2) 6 agents aap ka poora hisab, wajah aur savings plan batayein ge. (3) "Guardian" se mid-month meter check karein taake 200 units cross na hoon. Mujh se yahin chat mein sawal pooch sakte hain — ya /how-to-use page par poora guide hai.',
      source: 'BijliBuddy Agent',
      suggestion: '/how-to-use',
    };
  }

  const units = parseUnits(q);
  const isEstimateQuestion =
    lower.includes('kitna') ||
    lower.includes('hoga') ||
    lower.includes('hisab') ||
    lower.includes('price') ||
    lower.includes('cost') ||
    lower.includes('total') ||
    lower.includes('bane') ||
    lower.includes('banega');
  const isWhyQuestion = lower.includes('kyun') || lower.includes('why');
  if (units !== null && isEstimateQuestion && !isWhyQuestion) {
    const unprotected = calculateBill(
      { units, category: 'unprotected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
      store.tariff
    );
    const isProtectedEligible = units <= 200;
    const protectedTotal = isProtectedEligible
      ? calculateBill(
          { units, category: 'protected', sanctionedLoadKw: 1, isFiler: true, phase: 'single' },
          store.tariff
        ).total
      : null;
    const cliff = cliffWarning(units, 'unprotected', false, store.tariff, 1);
    let text = `${units} units ka bill (unprotected, 1 kW, filer): ${formatRs(unprotected.total)} — bijli ${formatRs(unprotected.energy)}, FCA ${formatRs(unprotected.fca)}, QTA ${formatRs(unprotected.qta)}, surcharge ${formatRs(unprotected.debtSurcharge)}, fixed ${formatRs(unprotected.fixedCharge)}, GST 18% ${formatRs(unprotected.gst)}.`;
    if (protectedTotal !== null) {
      text += ` Agar aap protected hain (pichle 6 months har month ≤ 200 units) to sirf ${formatRs(protectedTotal)} bane ga.`;
    }
    if (cliff && cliff.level !== 'safe') {
      text += ` ${cliff.message}`;
    }
    text += ' Poora line-by-line hisab ke liye bill upload karein ya /calculators kholein.';
    return { text, source: 'NEPRA tariff engine (S.R.O. 279(I)/2026)', suggestion: '/calculators' };
  }

  const kb = searchKnowledgeBase(q);
  if (kb.matched && kb.topMatch) {
    return {
      text: kb.topMatch.answer,
      source: `${kb.topMatch.id} · ${kb.topMatch.topic} — ${kb.topMatch.source}`,
      suggestion: '/ask',
    };
  }

  return {
    text: kb.fallbackMessage ??
      'Is sawal ka jawab mere paas nahi — 118 par poochhein ya bill ki photo dobara check karein.',
    source: 'BijliBuddy Agent',
    suggestion: '/ask',
  };
}
