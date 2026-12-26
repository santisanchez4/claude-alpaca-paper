// Calcula promedio de 50 días y volumen relativo. Valores del más antiguo al más reciente.
// npm run signal -- --symbol SPY --closes c1,...,c50 --volumes v1,...,v21
import { rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { computeSignal, fail, loadRules, signalFile } from "./lib.ts";

const s = { type: "string" } as const;
const { values: a } = parseArgs({ options: { symbol: s, closes: s, volumes: s } });
const symbol = (a.symbol ?? "").toUpperCase();
if (!loadRules().symbols.includes(symbol)) fail(`${symbol || "(vacío)"} no está en la lista permitida`);
rmSync(signalFile(symbol), { force: true });
const list = (v?: string) => (v ?? "").split(",").map((x) => (x.trim() ? Number(x) : NaN));
try {
  const r = computeSignal(list(a.closes), list(a.volumes));
  writeFileSync(signalFile(symbol), JSON.stringify({ symbol, ...r, at: new Date().toISOString() }) + "\n");
  console.log(`${symbol}: promedio 50 días = ${r.sma50.toFixed(2)} | volumen relativo = ${r.volumeRatio.toFixed(2)}`);
} catch (e) { fail((e as Error).message); }
