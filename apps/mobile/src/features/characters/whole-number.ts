/** The number typed in a field, or `null` when it is not a whole number from `min` to 1000. */
export function wholeNumber(text: string, min: number): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= min && value <= 1000 ? value : null;
}
