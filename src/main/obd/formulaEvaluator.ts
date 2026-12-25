/**
 * Avaliador seguro de fórmulas simples de PIDs personalizados (RF07)
 * Suporta variáveis A, B e operações aritméticas básicas (+, -, *, /, parênteses),
 * sem usar eval() arbitrário.
 */
export function evaluatePidFormula(formula: string, bytes: number[]): number | null {
  const clean = formula.trim().toUpperCase();
  if (!clean || bytes.length === 0) return null;

  const a = bytes[0] ?? 0;
  const b = bytes[1] ?? 0;

  const substituted = clean
    .replace(/\bA\b/g, String(a))
    .replace(/\bB\b/g, String(b));

  if (!/^[0-9.+\-*/()\s]+$/.test(substituted)) {
    return null;
  }

  try {
    const fn = new Function(`"use strict"; return (${substituted});`) as () => unknown;
    const result = fn();
    if (typeof result !== 'number' || !Number.isFinite(result)) {
      return null;
    }
    return Math.round(result * 100) / 100;
  } catch {
    return null;
  }
}
