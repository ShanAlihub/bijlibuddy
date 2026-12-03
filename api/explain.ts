interface ExplainRequestBody {
  lang?: string;
  disco?: string;
  units?: number;
  effectiveCategory?: string;
  total?: number;
  energy?: number;
  fca?: number;
  qta?: number;
  debtSurcharge?: number;
  fixedCharge?: number;
  gst?: number;
  causes?: string[];
}

/**
 * Vercel Serverless Function: /api/explain
 * Reads GEMINI_API_KEY from server environment ONLY (never in client bundle or repo).
 * Narrates deterministic engine numbers in plain Urdu/Roman/English without inventing figures.
 */
export default async function handler(req: {
  method?: string;
  body?: ExplainRequestBody;
}, res: {
  status: (code: number) => { json: (data: unknown) => void };
}) {
  if (req.method !== 'POST') {
    res.status(405).json({ available: false, reason: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(200).json({
      available: false,
      reason: 'GEMINI_API_KEY not configured in Vercel environment',
    });
    return;
  }

  const body = req.body ?? {};
  const prompt = [
    'You are BijliBuddy Explainer. Narrate this electricity bill summary in 2-3 short plain sentences.',
    `Language: ${body.lang || 'ro'} (Urdu / Roman Urdu / Punjabi / English).`,
    'CRITICAL RULE: Do NOT invent, recalculate, or alter any rupee figure. Only explain the exact facts provided below.',
    `Facts: DISCO=${body.disco || 'LESCO'}, units=${body.units ?? 0}, category=${body.effectiveCategory || 'unprotected'}, total=Rs ${body.total ?? 0}, energy=Rs ${body.energy ?? 0}, FCA=Rs ${body.fca ?? 0}, QTA=Rs ${body.qta ?? 0}, debt=Rs ${body.debtSurcharge ?? 0}, fixed=Rs ${body.fixedCharge ?? 0}, GST=Rs ${body.gst ?? 0}.`,
    `Detected issues: ${(body.causes ?? []).join('; ') || 'None'}.`,
  ].join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 220, temperature: 0.2 },
      }),
    });

    if (!response.ok) {
      res.status(200).json({ available: false, reason: `Upstream HTTP ${response.status}` });
      return;
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const narration = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

    if (!narration) {
      res.status(200).json({ available: false, reason: 'Empty model response' });
      return;
    }

    res.status(200).json({
      available: true,
      narration,
    });
  } catch {
    res.status(200).json({ available: false, reason: 'Network error calling Gemini API' });
  }
}
