export type Rules = { symbols: string[]; lookbackDays: number; parts: number; capital: number; costPerSide: number; minOrderUsd: number };
export type Book = { cash: number; units: Record<string, number> };
/** parts[k] = parte que se revisa el día k de la semana (0 = domingo UTC recién cerrado). */
export type State = { firstDay: string; lastDay: string; parts: Book[]; hold: Book[] };
export type Prices = Record<string, number>;
export type Trade = { symbol: string; side: "buy" | "sell"; qty: number };

const DAY = 86400000;
export const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const value = (b: Book, p: Prices) => b.cash + Object.entries(b.units).reduce((x, [s, n]) => x + n * p[s], 0);

export function newState(r: Rules, day: string): State {
  const books = () => Array.from({ length: r.parts }, (): Book => ({ cash: r.capital / r.parts, units: Object.fromEntries(r.symbols.map((s) => [s, 0])) }));
  return { firstDay: day, lastDay: addDays(day, -1), parts: books(), hold: books() };
}

/** Días cerrados sin procesar; como máximo una vuelta completa de partes. */
export function dueDays(s: State, day: string, parts: number): string[] {
  const n = Math.min(daysBetween(s.lastDay, day), parts);
  return Array.from({ length: Math.max(n, 0) }, (_, i) => addDays(day, i - n + 1));
}
export const partOf = (day: string, parts: number) => daysBetween("1970-01-04", day) % parts;

/** Mantener la moneda si su cierre supera al de hace lookbackDays días. */
export const signals = (now: Prices, past: Prices): Record<string, boolean> =>
  Object.fromEntries(Object.keys(now).map((s) => [s, now[s] > past[s]]));

/** Órdenes para llevar una parte a su objetivo. Ventas primero. */
export function plan(b: Book, on: Record<string, boolean>, p: Prices, r: Rules): Trade[] {
  const eq = value(b, p);
  const t = r.symbols.map((symbol): Trade => {
    const diff = (on[symbol] ? eq / r.symbols.length : 0) - b.units[symbol] * p[symbol];
    return { symbol, side: diff > 0 ? "buy" : "sell", qty: on[symbol] ? Math.abs(diff) / p[symbol] : b.units[symbol] };
  });
  return t.filter((x) => x.qty * p[x.symbol] >= r.minOrderUsd).sort((a) => (a.side === "sell" ? -1 : 1));
}

/** Anota lo ejecutado con costo: en la compra se reciben menos unidades, en la venta menos dólares. */
export function apply(b: Book, t: Trade, price: number, cost: number): void {
  if (t.side === "buy") { b.units[t.symbol] += t.qty * (1 - cost); b.cash -= t.qty * price; }
  else { b.units[t.symbol] = Math.max(0, b.units[t.symbol] - t.qty); b.cash += t.qty * price * (1 - cost); }
}

/** Dólares a gastar: el objetivo, sin pasar el efectivo de la parte ni el de la cuenta. Deja 5 centavos por redondeos. */
export const buyUsd = (target: number, bookCash: number, realCash: number): number =>
  Math.max(0, Math.floor(Math.min(target, bookCash - 0.05, realCash - 0.05) * 100 + 1e-6) / 100);

const MIN_DAYS = 30;
/** Sharpe anualizado (365 días) de retornos diarios, sin tasa libre de riesgo. null si faltan datos. */
export function sharpe(values: number[]): number | null {
  const r = values.slice(1).map((v, i) => v / values[i] - 1);
  if (r.length < MIN_DAYS) return null;
  const mean = r.reduce((x, y) => x + y, 0) / r.length;
  const sd = Math.sqrt(r.reduce((x, y) => x + (y - mean) ** 2, 0) / (r.length - 1));
  return sd > 1e-12 ? (mean / sd) * Math.sqrt(365) : null;
}

export function summary(rows: { bot: number; hold: number }[], capital: number) {
  const one = (k: "bot" | "hold") => {
    let peak = capital, dd = 0;
    for (const x of rows) { peak = Math.max(peak, x[k]); dd = Math.max(dd, 1 - x[k] / peak); }
    return { total: rows.length ? rows[rows.length - 1][k] / capital - 1 : 0, dd, sharpe: sharpe([capital, ...rows.map((x) => x[k])]) };
  };
  return { bot: one("bot"), hold: one("hold") };
}
