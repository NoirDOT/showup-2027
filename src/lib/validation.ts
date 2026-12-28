export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function readText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\s+/g, " ");
  return text.length >= min && text.length <= max ? text : null;
}

export function readName(value: unknown): string | null {
  const name = readText(value, 2, 30);
  if (!name) return null;
  return /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(name) ? name : null;
}

export function readPin(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4,8}$/.test(value)) return null;
  return value;
}

export function readInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return null;
  return number;
}

export function readOptionalInt(
  value: unknown,
  min: number,
  max: number,
  label: string,
): Parsed<number | null> {
  if (value === null || value === undefined || value === "") {
    return { ok: true, value: null };
  }
  const number = readInt(value, min, max);
  if (number === null) {
    return { ok: false, error: `${label} must be a whole number from ${min} to ${max}.` };
  }
  return { ok: true, value: number };
}

export function readWeight(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 25 || number > 400) return null;
  return Math.round(number * 10) / 10;
}
