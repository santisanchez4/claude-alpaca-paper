// Hook PreToolUse de Claude Code. Salida 2 = orden bloqueada. Ante cualquier error, bloquea.
import { readFileSync, rmSync, writeFileSync } from "node:fs";

try {
  const { checkOrder, loadRules } = await import("./lib.ts");
  const { guardOrder } = await import("./guard.ts");
  const a = await import("./auto-lib.ts");
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  const approval = a.readJson<import("./guard.ts").Approval>("data/approval.json");
  const now = new Date(), cfg = a.loadConfig();
  let vetoes = guardOrder(tool_input ?? {}, approval, loadRules(), now.getTime(), checkOrder);
  const changed = a.tampered();
  if (changed) vetoes.push(`Hay reglas o código sin guardar en Git:\n${changed}`);
  if (!vetoes.length) vetoes = a.autoVetoes({ cfg, now, paused: a.paused(), order: approval?.order ?? null,
    lastOrder: a.readJson("data/last-order.json"), proposal: a.readJson("data/proposal.json"),
    fetchIssue: a.github(cfg).fetchIssue });
  if (vetoes.length) {
    console.error("ORDEN BLOQUEADA\n- " + vetoes.join("\n- "));
    process.exitCode = 2;
  } else {
    // Se marca antes de enviar: aunque Alpaca falle, no hay segundo intento hoy.
    writeFileSync(a.path("data/last-order.json"), JSON.stringify({ date: a.newYork(now).date, symbol: approval!.order.symbol }) + "\n");
    rmSync(a.path("data/approval.json"));
  }
} catch (e) {
  console.error(`ORDEN BLOQUEADA: falló el control (${(e as Error).message})`);
  process.exitCode = 2;
}
