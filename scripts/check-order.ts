// npm run check -- --symbol SPY --qty 10 --entry 600 --stop 588 --target 624
// Equity, posiciones y órdenes salen de lo que el hook capturó de Alpaca en los últimos 10 minutos.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { path, snapshot } from "./auto-lib.ts";
import { checkOrder, loadRules, signalFile } from "./lib.ts";

const APPROVAL = path("data/approval.json");
rmSync(APPROVAL, { force: true }); // un control nuevo anula el anterior
const veto = (m: string[]): never => { console.error("VETADA\n- " + m.join("\n- ")); process.exit(1); };

const s = { type: "string" } as const;
const { values: a } = parseArgs({ options: { symbol: s, qty: s, entry: s, stop: s, target: s } });
const symbol = (a.symbol ?? "").toUpperCase();
let signal = { sma50: NaN, volumeRatio: NaN };
try {
  const f = JSON.parse(readFileSync(signalFile(symbol), "utf8"));
  const min = (Date.now() - Date.parse(f.at)) / 60000;
  if (min >= 0 && min <= 120) signal = f;
} catch { /* sin señal */ }
if (Number.isNaN(signal.sma50)) veto([`Falta la señal de ${symbol} o tiene más de 2 horas: ejecuta npm run signal`]);

try {
  const acc = snapshot<{ equity: number; lastEquity: number }>("account", 10);
  const openSymbols = [...new Set([...snapshot<string[]>("positions", 10), ...snapshot<string[]>("orders", 10)])];
  const order = { symbol, qty: Number(a.qty), entry: Number(a.entry), stop: Number(a.stop), target: Number(a.target),
    equity: acc.equity, dayStartEquity: acc.lastEquity, openSymbols, sma50: signal.sma50, volumeRatio: signal.volumeRatio };
  const vetoes = checkOrder(order, loadRules());
  if (vetoes.length) veto(vetoes);
  writeFileSync(APPROVAL, JSON.stringify({ order, approvedAt: new Date().toISOString() }, null, 2) + "\n");
  console.log(`APROBADA (vale 10 minutos y una sola orden) | equity ${acc.equity} | abiertos: ${openSymbols.join(", ") || "ninguno"}`);
} catch (e) { veto([(e as Error).message]); }
