import { readFileSync, writeFileSync } from "node:fs";

export type Rules = {
  symbols: string[]; maxPositionPct: number; maxStopPct: number;
  maxOpenPositions: number; maxDailyLossPct: number;
  minRewardRisk: number; minVolumeRatio: number; halfDays: string[];
};
export type Order = {
  symbol: string; qty: number; entry: number; stop: number; target: number;
  equity: number; dayStartEquity: number; openSymbols: string[];
  sma50: number; volumeRatio: number;
};
export type Trade = {
  id: number; symbol: string; qty: number; entry: number; stop: number; target: number;
  openedAt: string; reason: string; exit?: number; closedAt?: string; closeReason?: string;
};
export type Equity = { date: string; equity: number; spy: number };

const root = new URL("../", import.meta.url);
const TRADES = new URL("data/trades.json", root);
const EQUITY = new URL("data/equity.csv", root);

export const loadRules = (): Rules =>
  JSON.parse(readFileSync(new URL("config/rules.json", root), "utf8"));
export const loadTrades = (): Trade[] => JSON.parse(readFileSync(TRADES, "utf8"));
export const saveTrades = (t: Trade[]) => writeFileSync(TRADES, JSON.stringify(t, null, 2) + "\n");
export const loadEquity = (): Equity[] =>
  readFileSync(EQUITY, "utf8").trim().split(/\r?\n/).slice(1).filter(Boolean).map((l) => {
    const [date, equity, spy] = l.split(",");
    return { date, equity: Number(equity), spy: Number(spy) };
  });
export const saveEquity = (r: Equity[]) =>
  writeFileSync(EQUITY, ["date,equity,spy", ...r.map((e) => `${e.date},${e.equity},${e.spy}`)].join("\n") + "\n");

export const signalFile = (symbol: string) => new URL(`data/signal-${symbol}.json`, root);

export const positive = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

/** 50 cierres y 21 volúmenes diarios: el último volumen se compara con el promedio de los 20 anteriores. */
export function computeSignal(closes: number[], volumes: number[]) {
  if (closes.length !== 50) throw new Error(`Se necesitan 50 cierres, llegaron ${closes.length}`);
  if (volumes.length !== 21) throw new Error(`Se necesitan 21 volúmenes, llegaron ${volumes.length}`);
  if (![...closes, ...volumes].every(positive)) throw new Error("Hay valores vacíos o inválidos");
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  return { sma50: avg(closes), volumeRatio: volumes[20] / avg(volumes.slice(0, 20)) };
}

/** Devuelve los motivos de veto. Lista vacía = orden aprobada. Solo compras (long). */
export function checkOrder(o: Order, r: Rules): string[] {
  const bad = (["qty", "entry", "stop", "target", "equity", "dayStartEquity", "sma50", "volumeRatio"] as const)
    .filter((k) => !positive(o[k]));
  if (bad.length) return [`Datos faltantes o inválidos: ${bad.join(", ")}`];
  if (!Array.isArray(o.openSymbols)) return ["Falta openSymbols (lista de posiciones abiertas)"];

  const v: string[] = [];
  if (!Number.isInteger(o.qty)) v.push("La cantidad debe ser de acciones enteras");
  if (!r.symbols.includes(o.symbol)) v.push(`${o.symbol} no está en la lista permitida`);
  if (o.openSymbols.includes(o.symbol)) v.push(`Ya hay una posición abierta en ${o.symbol}`);
  if (o.openSymbols.length >= r.maxOpenPositions) v.push(`Máximo de ${r.maxOpenPositions} posiciones abiertas`);

  const size = (o.qty * o.entry * 100) / o.equity;
  if (size > r.maxPositionPct + 1e-9) v.push(`Posición de ${size.toFixed(2)}% > ${r.maxPositionPct}%`);

  if (o.stop >= o.entry) v.push("El stop debe estar por debajo de la entrada");
  const stop = ((o.entry - o.stop) * 100) / o.entry;
  if (stop > r.maxStopPct + 1e-9) v.push(`Stop a ${stop.toFixed(2)}% > ${r.maxStopPct}%`);
  if (o.target <= o.entry) v.push("El target debe estar por encima de la entrada");

  const rr = (o.target - o.entry) / (o.entry - o.stop);
  if (o.stop < o.entry && rr < r.minRewardRisk - 1e-9)
    v.push(`Ganancia/riesgo de ${rr.toFixed(2)} < ${r.minRewardRisk}`);
  if (o.entry <= o.sma50) v.push(`Entrada ${o.entry} no supera el promedio de 50 días (${o.sma50.toFixed(2)})`);
  if (o.volumeRatio <= r.minVolumeRatio)
    v.push(`Volumen relativo de ${o.volumeRatio.toFixed(2)}: debe superar ${r.minVolumeRatio}`);

  const loss = ((o.dayStartEquity - o.equity) * 100) / o.dayStartEquity;
  if (loss >= r.maxDailyLossPct - 1e-9) v.push(`Límite diario alcanzado (-${loss.toFixed(2)}%): no operar más hoy`);
  return v;
}

export function metrics(trades: Trade[], eq: Equity[]) {
  const pnl = trades.filter((t) => t.exit !== undefined).map((t) => (t.exit! - t.entry) * t.qty);
  const win = pnl.filter((p) => p > 0), lose = pnl.filter((p) => p < 0);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  let peak = 0, dd = 0;
  for (const e of eq) { peak = Math.max(peak, e.equity); dd = Math.max(dd, ((peak - e.equity) * 100) / peak); }
  const ret = (k: "equity" | "spy") =>
    eq.length < 2 ? null : (eq[eq.length - 1][k] / eq[0][k] - 1) * 100;
  return {
    closed: pnl.length, open: trades.length - pnl.length, pnl: sum(pnl),
    winRate: pnl.length ? (win.length * 100) / pnl.length : null,
    profitFactor: lose.length ? sum(win) / -sum(lose) : win.length ? Infinity : null,
    avgWin: win.length ? sum(win) / win.length : null,
    avgLoss: lose.length ? sum(lose) / lose.length : null,
    maxDrawdown: eq.length ? dd : null, ret: ret("equity"), spyRet: ret("spy"),
  };
}

export function fail(msg: string): never { console.error(`ERROR: ${msg}`); process.exit(1); }
