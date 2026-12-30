// Majoration des prix de vente appliquée uniquement à la boutique vitrine
// et aux commandes en ligne. Les prix internes (POS, ventes, etc.) restent inchangés.

export const BOUTIQUE_MARKUP_OPTIONS = Array.from({ length: 21 }, (_, index) => index * 5);

export function normalizeBoutiqueMarkup(value: unknown): number {
  const numeric = typeof value === 'number' ? value : parseFloat(String(value ?? 0));
  if (!Number.isFinite(numeric)) return 0;
  const clamped = Math.min(100, Math.max(0, numeric));
  return Math.round(clamped / 5) * 5;
}

/** Retourne le prix de vente majoré (arrondi à l'unité de devise). */
export function applyBoutiqueMarkup(prix: number | string | null | undefined, markupPercent: number): number {
  const base = typeof prix === 'number' ? prix : parseFloat(String(prix ?? 0));
  if (!Number.isFinite(base) || base <= 0) return 0;
  const percent = normalizeBoutiqueMarkup(markupPercent);
  return Math.round(base * (1 + percent / 100));
}
