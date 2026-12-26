// npm run signal -- --symbol SPY
// Usa las barras diarias que el hook capturó de Alpaca (get_stock_bars, 1Day, adjustment split).
import { rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { newYork, snapshot } from "./auto-lib.ts";
import { signalInputs, type Bar } from "./capture-lib.ts";
import { computeSignal, fail, loadRules, signalFile } from "./lib.ts";

const { values: a } = parseArgs({ options: { symbol: { type: "string" } } });
const rules = loadRules(), symbol = (a.symbol ?? "").toUpperCase();
if (!rules.symbols.includes(symbol)) fail(`${symbol || "(vacío)"} no está en la lista permitida`);
rmSync(signalFile(symbol), { force: true });
try {
  const x = signalInputs(snapshot<Bar[]>(`bars-${symbol}`, 120), newYork().date, rules.halfDays);
  const r = computeSignal(x.closes, x.volumes);
  writeFileSync(signalFile(symbol), JSON.stringify({ symbol, ...r, at: new Date().toISOString() }) + "\n");
  console.log(`${symbol}: promedio 50 días = ${r.sma50.toFixed(2)} (hasta ${x.last}) | volumen relativo = ${r.volumeRatio.toFixed(2)} (del ${x.lastVolume})`);
} catch (e) { fail((e as Error).message); }
