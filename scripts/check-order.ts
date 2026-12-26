// npm run check -- --symbol SPY --qty 10 --entry 600 --stop 588 --target 624 --equity 100000 --day-start 100000 --open AAPL,MSFT
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkOrder, loadRules, signalFile } from "./lib.ts";

const APPROVAL = new URL("../data/approval.json", import.meta.url);
rmSync(APPROVAL, { force: true }); // un control nuevo anula el anterior

const s = { type: "string" } as const;
const { values: a } = parseArgs({ options: {
  symbol: s, qty: s, entry: s, stop: s, target: s, equity: s, "day-start": s, open: s } });
if (a.open === undefined) {
  console.error('VETADA\n- Falta --open (usa --open "none" si no hay posiciones)');
  process.exit(1);
}
const symbol = (a.symbol ?? "").toUpperCase();
let signal = { sma50: NaN, volumeRatio: NaN };
try {
  const f = JSON.parse(readFileSync(signalFile(symbol), "utf8"));
  const min = (Date.now() - Date.parse(f.at)) / 60000;
  if (min >= 0 && min <= 120) signal = f;
} catch { /* sin señal */ }
if (Number.isNaN(signal.sma50)) {
  console.error(`VETADA\n- Falta la señal de ${symbol} o tiene más de 2 horas: ejecuta npm run signal`);
  process.exit(1);
}
const order = {
  sma50: signal.sma50, volumeRatio: signal.volumeRatio, symbol, qty: Number(a.qty), entry: Number(a.entry), stop: Number(a.stop),
  target: Number(a.target), equity: Number(a.equity), dayStartEquity: Number(a["day-start"]),
  openSymbols: a.open === "none" ? [] : a.open.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean),
};
const vetoes = checkOrder(order, loadRules());
if (vetoes.length) { console.error("VETADA\n- " + vetoes.join("\n- ")); process.exit(1); }
writeFileSync(APPROVAL, JSON.stringify({ order, approvedAt: new Date().toISOString() }, null, 2) + "\n");
console.log("APROBADA (vale 10 minutos y una sola orden)");
