// Hook PostToolUse: guarda lo que respondió Alpaca. Si no reconoce el formato, borra la captura anterior.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { path } from "./auto-lib.ts";
import { parseAccount, parseBars, parseList } from "./capture-lib.ts";

const { tool_name = "", tool_input: i = {}, tool_response: r } = JSON.parse(readFileSync(0, "utf8"));
const tool = tool_name.split("__").pop();
const put = (name: string, data: unknown) => {
  const f = path(`data/snap-${name}.json`);
  if (data === null) rmSync(f, { force: true });
  else writeFileSync(f, JSON.stringify({ at: new Date().toISOString(), data }) + "\n");
};
if (tool === "get_account_info") put("account", parseAccount(r));
if (tool === "get_all_positions") put("positions", parseList(r, "qty")?.map((p) => p.symbol) ?? null);
// Solo sirve la lista completa de órdenes abiertas, sin otros filtros.
if (tool === "get_orders" && (i.status ?? "open") === "open" && !i.symbols && !i.side && !i.after && !i.until && !i.asset_class)
  put("orders", parseList(r, "side")?.filter((o) => o.side === "buy").map((o) => o.symbol) ?? null);
if (tool === "get_stock_bars" && i.timeframe === "1Day" && i.adjustment === "split")
  for (const s of String(i.symbols ?? i.symbol ?? "").split(",").map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z.]+$/.test(x))) {
    const bars = parseBars(r, s);
    put(`bars-${s}`, bars.length ? bars : null);
  }
