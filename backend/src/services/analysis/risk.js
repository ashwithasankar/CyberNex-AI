const weights = { LOW: 8, MEDIUM: 18, HIGH: 30, CRITICAL: 42 };
export function assessRisk(findings, urlIndicators = []) {
  const unique = new Map();
  for (const item of [...findings, ...urlIndicators]) {
    const key = `${item.title ?? item.code}:${item.evidence ?? item.label ?? ''}`.toLowerCase();
    if (!unique.has(key)) unique.set(key, item);
  }
  const score = Math.min(100, [...unique.values()].reduce((sum, item) => sum + (item.score ?? weights[item.severity] ?? 0), 0));
  const riskLevel = score >= 75 ? 'CRITICAL' : score >= 50 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW';
  return { riskScore: score, riskLevel, scoringNote:'Explainable heuristic score; not a calibrated probability. No indicators means unknown, not verified safe.' };
}
