// Abrir:  npm run trade -- open --symbol SPY --qty 10 --entry 600 --stop 588 --target 624 --reason "..."
// Cerrar: npm run trade -- close --id 1 --exit 610 --reason "target"
import { parseArgs } from "node:util";
import { fail, loadTrades, positive, saveTrades } from "./lib.ts";

const s = { type: "string" } as const;
const { values: a, positionals: [cmd] } = parseArgs({ allowPositionals: true, options: {
  symbol: s, qty: s, entry: s, stop: s, target: s, reason: s, id: s, exit: s } });
const num = (k: "qty" | "entry" | "stop" | "target" | "exit") => {
  const n = Number(a[k]);
  return positive(n) ? n : fail(`--${k} debe ser un número mayor que 0`);
};
if (!a.reason?.trim()) fail("--reason es obligatorio");
const reason = a.reason!.trim(), now = new Date().toISOString(), trades = loadTrades();

if (cmd === "open") {
  if (!a.symbol) fail("--symbol es obligatorio");
  const id = Math.max(0, ...trades.map((t) => t.id)) + 1;
  trades.push({ id, symbol: a.symbol!.toUpperCase(), qty: num("qty"), entry: num("entry"),
    stop: num("stop"), target: num("target"), openedAt: now, reason });
  saveTrades(trades);
  console.log(`Trade ${id} abierto`);
} else if (cmd === "close") {
  const t = trades.find((x) => x.id === Number(a.id)) ?? fail(`No existe el trade ${a.id}`);
  if (t.exit !== undefined) fail(`El trade ${t.id} ya está cerrado`);
  Object.assign(t, { exit: num("exit"), closedAt: now, closeReason: reason });
  saveTrades(trades);
  console.log(`Trade ${t.id} cerrado: ${((t.exit! - t.entry) * t.qty).toFixed(2)} USD`);
} else fail("Usa open o close");
