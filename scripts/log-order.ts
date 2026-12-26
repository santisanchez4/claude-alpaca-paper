// npm run order -- --id UUID   (id de la orden de COMPRA que devolvió Alpaca)
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { path, readJson } from "./auto-lib.ts";
import { fail } from "./lib.ts";
const { values: a } = parseArgs({ options: { id: { type: "string" } } });
if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(a.id ?? "")) fail("--id debe ser el id de la orden");
const last = readJson<{ date: string; symbol: string; id?: string }>("data/last-order.json") ?? fail("No hay una compra enviada");
if (last.id) fail(`La compra ya está registrada con el id ${last.id}`);
writeFileSync(path("data/last-order.json"), JSON.stringify({ ...last, id: a.id }) + "\n");
console.log(`Orden de ${last.symbol} registrada`);
