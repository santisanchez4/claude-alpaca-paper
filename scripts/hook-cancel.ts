// Solo permite cancelar la compra registrada con npm run order; nunca un stop o un target.
import { readFileSync } from "node:fs";
try {
  const { readJson } = await import("./auto-lib.ts");
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  const id = readJson<{ id?: string }>("data/last-order.json")?.id;
  if (!id || tool_input?.order_id !== id) throw new Error("solo se puede cancelar la última compra registrada");
} catch (e) {
  console.error(`CANCELACIÓN BLOQUEADA: ${(e as Error).message}`);
  process.exitCode = 2;
}
