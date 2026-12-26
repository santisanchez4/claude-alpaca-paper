// npm run equity -- --date 2026-12-28 --equity 100000 --spy 600
import { parseArgs } from "node:util";
import { newYork, snapshot } from "./auto-lib.ts";
import { fail, loadEquity, positive, saveEquity } from "./lib.ts";

const s = { type: "string" } as const;
const { values: a } = parseArgs({ options: { date: s, equity: s, spy: s } });
if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date ?? "")) fail("--date debe ser AAAA-MM-DD");
if (new Date(`${a.date}T00:00:00Z`).toJSON()?.slice(0, 10) !== a.date) fail("La fecha no existe");
if (a.date! > newYork().date) fail("La fecha es futura");
const equity = Number(a.equity), spy = Number(a.spy), date = a.date!;
if (!positive(equity) || !positive(spy)) fail("--equity y --spy deben ser mayores que 0");
const rows = loadEquity();
if (rows.some((r) => r.date === date)) fail(`Ya hay un registro para ${date}`);
if (rows.length && date < rows[rows.length - 1].date) fail(`La fecha es anterior al último registro (${rows[rows.length - 1].date})`);
try {
  const real = snapshot<{ equity: number }>("account", 30).equity;
  if (Math.abs(equity / real - 1) > 0.005) fail(`El equity no coincide con Alpaca (${real})`);
} catch (e) { fail((e as Error).message); }
saveEquity([...rows, { date, equity, spy }]);
console.log(`Equity de ${date} guardado`);
