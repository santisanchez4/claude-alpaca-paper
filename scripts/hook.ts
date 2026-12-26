// Hook PreToolUse de Claude Code. Salida 2 = orden bloqueada. Ante cualquier error, bloquea.
import { readFileSync, rmSync } from "node:fs";

try {
  const { checkOrder, loadRules } = await import("./lib.ts");
  const { guardOrder } = await import("./guard.ts");
  const file = new URL("../data/approval.json", import.meta.url);
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  let approval = null;
  try { approval = JSON.parse(readFileSync(file, "utf8")); } catch { /* sin aprobación */ }
  const vetoes = guardOrder(tool_input ?? {}, approval, loadRules(), Date.now(), checkOrder);
  if (vetoes.length) {
    console.error("ORDEN BLOQUEADA\n- " + vetoes.join("\n- "));
    process.exitCode = 2;
  } else {
    rmSync(file); // cada aprobación sirve una sola vez
  }
} catch (e) {
  console.error(`ORDEN BLOQUEADA: falló el control (${(e as Error).message})`);
  process.exitCode = 2;
}
