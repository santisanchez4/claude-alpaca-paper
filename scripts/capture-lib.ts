// Datos tomados directamente de las respuestas de Alpaca, sin que Claude los copie a mano.
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

/** Recorre la respuesta (objeto, bloques de contenido o texto JSON) y devuelve todos los valores. */
export function* values(x: unknown, depth = 0): Generator<unknown> {
  if (depth > 12) return;
  if (typeof x === "string") {
    const i = x.search(/[[{]/), j = Math.max(x.lastIndexOf("}"), x.lastIndexOf("]"));
    if (i < 0 || j <= i) return;
    try { x = JSON.parse(x.slice(i, j + 1)); } catch { return; }
  }
  yield x;
  for (const v of Array.isArray(x) ? x : isObj(x) ? Object.values(x) : [])
    if (typeof v === "object" || typeof v === "string") yield* values(v, depth + 1);
}

export function parseAccount(r: unknown) {
  for (const v of values(r))
    if (isObj(v) && Number(v.equity) > 0 && Number(v.last_equity) > 0)
      return { equity: Number(v.equity), lastEquity: Number(v.last_equity) };
  return null;
}

/** Lista de posiciones u órdenes. null = respuesta no reconocida, que no es lo mismo que una lista vacía. */
export function parseList(r: unknown, field: "qty" | "side"): Obj[] | null {
  let empty = false;
  for (const v of values(r)) {
    if (isObj(v) && typeof v.symbol === "string" && field in v) return collect(r, field);
    if (Array.isArray(v) && v.length === 0) empty = true;
    if (isObj(v) && ("error" in v || "message" in v)) return null;
  }
  return empty ? [] : null;
}
function collect(r: unknown, field: string): Obj[] {
  const out = new Map<string, Obj>();
  for (const v of values(r))
    if (isObj(v) && typeof v.symbol === "string" && field in v) out.set(String(v.id ?? v.asset_id ?? v.symbol), v);
  return [...out.values()];
}

export type Bar = { date: string; close: number; volume: number };
export function parseBars(r: unknown, symbol: string): Bar[] {
  const out = new Map<string, Bar>();
  for (const v of values(r)) {
    if (!isObj(v)) continue;
    const list = isObj(v.bars) ? v.bars[symbol] : undefined;
    for (const b of Array.isArray(list) ? list : []) {
      const date = String(b.t ?? b.timestamp ?? "").slice(0, 10), close = Number(b.c ?? b.close), volume = Number(b.v ?? b.volume);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && close > 0 && volume > 0) out.set(date, { date, close, volume });
    }
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Elige las ruedas para la señal: nunca la de hoy; las medias ruedas no cuentan para el volumen. */
export function signalInputs(bars: Bar[], today: string, halfDays: string[]) {
  const done = bars.filter((b) => b.date < today);
  const full = done.filter((b) => !halfDays.includes(b.date));
  if (done.length < 50 || full.length < 21) throw new Error(`Faltan barras diarias: hay ${done.length}, se necesitan 50`);
  const last = done[done.length - 1].date;
  if (Date.parse(today) - Date.parse(last) > 5 * 86400000) throw new Error(`Las barras están atrasadas: la última es del ${last}`);
  return { closes: done.slice(-50).map((b) => b.close), volumes: full.slice(-21).map((b) => b.volume), last, lastVolume: full[full.length - 1].date };
}
