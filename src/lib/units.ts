export type UnitSystem = "metric" | "imperial";

interface UnitDef {
  kind: "mass" | "volume" | "temperature";
  // multiplier to convert this unit into the base unit of its kind
  // mass base: grams; volume base: milliliters; temperature handled separately
  toBase: number;
  system: UnitSystem;
  aliases: string[];
}

const UNITS: Record<string, UnitDef> = {
  g: { kind: "mass", toBase: 1, system: "metric", aliases: ["g", "gram", "grams"] },
  kg: { kind: "mass", toBase: 1000, system: "metric", aliases: ["kg", "kilogram", "kilograms"] },
  oz: { kind: "mass", toBase: 28.3495, system: "imperial", aliases: ["oz", "ounce", "ounces"] },
  lb: { kind: "mass", toBase: 453.592, system: "imperial", aliases: ["lb", "lbs", "pound", "pounds"] },
  ml: { kind: "volume", toBase: 1, system: "metric", aliases: ["ml", "milliliter", "milliliters", "millilitre", "millilitres"] },
  l: { kind: "volume", toBase: 1000, system: "metric", aliases: ["l", "liter", "liters", "litre", "litres"] },
  tsp: { kind: "volume", toBase: 4.92892, system: "imperial", aliases: ["tsp", "teaspoon", "teaspoons"] },
  tbsp: { kind: "volume", toBase: 14.7868, system: "imperial", aliases: ["tbsp", "tablespoon", "tablespoons"] },
  cup: { kind: "volume", toBase: 236.588, system: "imperial", aliases: ["cup", "cups"] },
  floz: { kind: "volume", toBase: 29.5735, system: "imperial", aliases: ["fl oz", "floz", "fluid ounce", "fluid ounces"] },
  pint: { kind: "volume", toBase: 473.176, system: "imperial", aliases: ["pint", "pints"] },
};

const ALIAS_TO_UNIT: Record<string, string> = {};
for (const [unit, def] of Object.entries(UNITS)) {
  for (const alias of def.aliases) ALIAS_TO_UNIT[alias] = unit;
}

// Preferred display units per kind+system, tried in order
const MASS_METRIC = ["kg", "g"];
const MASS_IMPERIAL = ["lb", "oz"];
const VOLUME_METRIC = ["l", "ml"];
const VOLUME_IMPERIAL = ["cup", "tbsp", "tsp", "floz"];

function round(value: number): number {
  if (value >= 100) return Math.round(value);
  if (value >= 10) return Math.round(value * 10) / 10;
  return Math.round(value * 100) / 100;
}

function pickDisplayUnit(base: number, candidates: string[]): string {
  // choose the largest candidate whose base value is >= 1 unit worth
  for (const unit of candidates) {
    if (base / UNITS[unit].toBase >= 0.25) return unit;
  }
  return candidates[candidates.length - 1];
}

export function normalizeUnit(unit: string | null): string | null {
  if (!unit) return null;
  return ALIAS_TO_UNIT[unit.toLowerCase().trim().replace(/\.$/, "")] ?? null;
}

export function convertQuantity(
  quantity: number | null,
  unit: string | null,
  target: UnitSystem
): { quantity: number | null; unit: string | null; converted: boolean } {
  if (quantity == null || !unit) return { quantity, unit, converted: false };
  const canonical = normalizeUnit(unit);
  if (!canonical) return { quantity, unit, converted: false };

  const def = UNITS[canonical];
  if (def.system === target) return { quantity, unit: canonical, converted: false };

  const base = quantity * def.toBase;
  const candidates =
    def.kind === "mass"
      ? target === "metric"
        ? MASS_METRIC
        : MASS_IMPERIAL
      : target === "metric"
        ? VOLUME_METRIC
        : VOLUME_IMPERIAL;

  const displayUnit = pickDisplayUnit(base, candidates);
  const converted = base / UNITS[displayUnit].toBase;
  return { quantity: round(converted), unit: displayUnit, converted: true };
}

export function formatQuantity(q: number | null): string {
  if (q == null) return "";
  // render common fractions nicely
  const whole = Math.floor(q);
  const frac = q - whole;
  const fractions: [number, string][] = [
    [0.25, "¼"],
    [0.33, "⅓"],
    [0.5, "½"],
    [0.67, "⅔"],
    [0.75, "¾"],
  ];
  for (const [v, s] of fractions) {
    if (Math.abs(frac - v) < 0.04) return whole ? `${whole}${s}` : s;
  }
  return String(round(q));
}

export function convertTemperature(
  value: number,
  from: "C" | "F",
  to: "C" | "F"
): number {
  if (from === to) return value;
  const result = from === "C" ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
  return Math.round(result);
}
