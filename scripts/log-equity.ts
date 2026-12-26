// npm run equity -- --date 2026-12-28 --equity 100000 --spy 600
import { parseArgs } from "node:util";
import { fail, loadEquity, positive, saveEquity } from "./lib.ts";

const s = { type: "string" } as const;
const { values: a } = parseArgs({ options: { date: s, equity: s, spy: s } });
if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date ?? "")) fail("--date debe ser AAAA-MM-DD");
const equity = Number(a.equity), spy = Number(a.spy), date = a.date!;
if (!positive(equity) || !positive(spy)) fail("--equity y --spy deben ser mayores que 0");
const rows = loadEquity();
if (rows.some((r) => r.date === date)) fail(`Ya hay un registro para ${date}`);
saveEquity([...rows, { date, equity, spy }].sort((x, y) => x.date.localeCompare(y.date)));
console.log(`Equity de ${date} guardado`);
