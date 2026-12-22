export const MAX_ITEMS = 16;
export const MAX_VALUE = 99;

export type ParseResult = { ok: true; values: number[] } | { ok: false; error: string };

/** Reads "5, 3 8" into numbers, with errors a person can act on. */
export function parseNumbers(text: string, maxValue = MAX_VALUE): ParseResult {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length < 2) return { ok: false, error: "Enter at least 2 numbers, like 5, 3, 8." };
  if (parts.length > MAX_ITEMS) return { ok: false, error: `Use at most ${MAX_ITEMS} numbers. You entered ${parts.length}.` };
  const values: number[] = [];
  for (const part of parts) {
    const value = Number(part);
    if (!/^\d+$/.test(part) || value < 1 || value > maxValue) {
      return { ok: false, error: `"${part}" won't work. Use whole numbers from 1 to ${maxValue}.` };
    }
    values.push(value);
  }
  return { ok: true, values };
}

export type TargetResult = { ok: true; value: number } | { ok: false; error: string };

/** Reads the one number a search looks for. */
export function parseTarget(text: string): TargetResult {
  const part = text.trim();
  if (!part) return { ok: false, error: "Enter a number to find." };
  const value = Number(part);
  if (!/^\d+$/.test(part) || value < 1 || value > MAX_VALUE) {
    return { ok: false, error: `"${part}" won't work as the number to find. Use a whole number from 1 to ${MAX_VALUE}.` };
  }
  return { ok: true, value };
}
