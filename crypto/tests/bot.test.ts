// Corre el bot completo contra un Alpaca simulado en esta máquina. No usa claves ni red externa.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, type State } from "../src/strategy.ts";

const BOT = fileURLToPath(new URL("../src/bot.ts", import.meta.url));
const CLOSE: Record<string, number> = { "BTC/USD": 90000, "ETH/USD": 3000 };
type Sent = { symbol: string; side: string; qty?: string; notional?: string; client_order_id: string };

/** slip: cuánto sube el precio entre el cierre y la orden. on: señal encendida o apagada. */
async function setup(t: TestContext, { cash = 100000, slip = 0 } = {}) {
  const w = { cash, slip, on: true, pos: { BTCUSD: 0, ETHUSD: 0 } as Record<string, number>, sent: [] as Sent[], orders: new Map<string, object>() };
  let today = "";
  const server = createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const u = new URL(req.url!, "http://x"), path = decodeURIComponent(u.pathname);
    const send = (o: unknown, code = 200) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (path === "/v2/account") return send({ equity: "100000", cash: String(w.cash), non_marginable_buying_power: String(w.cash), crypto_status: "ACTIVE" });
    if (path === "/v2/positions") return send(Object.entries(w.pos).filter(([, q]) => q > 0).map(([symbol, q]) => ({ symbol, qty: String(q) })));
    if (path.startsWith("/v2/assets/")) return send({ tradable: true, min_order_size: "0.00002", min_trade_increment: "0.000000001" });
    if (path === "/v1beta3/crypto/us/bars") {
      const f = u.searchParams.get("start")!.startsWith(today) ? 1 : w.on ? 0.9 : 1.1;
      return send({ bars: Object.fromEntries(Object.entries(CLOSE).map(([s, c]) => [s, [{ c: c * f }]])) });
    }
    if (path === "/v2/orders:by_client_order_id") { const o = w.orders.get(u.searchParams.get("client_order_id")!); return o ? send(o) : send({}, 404); }
    if (path === "/v2/orders" && req.method === "POST") {
      const o: Sent = JSON.parse(body), price = CLOSE[o.symbol] * (1 + w.slip), k = o.symbol.replace("/", "");
      w.sent.push(o);
      const qty = o.notional ? Math.floor(Number(o.notional) / price * 1e9) / 1e9 : Number(o.qty);
      if (o.side === "buy" && qty * price > w.cash) return send({ message: "insufficient balance" }, 403);
      w.cash += (o.side === "buy" ? -1 : 1) * qty * price; w.pos[k] += (o.side === "buy" ? 1 : -1) * qty;
      const done = { id: o.client_order_id, status: "filled", side: o.side, filled_qty: String(qty), filled_avg_price: String(price) };
      w.orders.set(o.client_order_id, done);
      return send(done);
    }
    send({ message: `ruta inesperada ${path}` }, 400);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const dir = mkdtempSync(join(tmpdir(), "bot-")); mkdirSync(join(dir, "data"));
  t.after(() => { server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true }); });
  const run = (day: string) => new Promise<{ code: number; out: string }>((resolve) => {
    today = day;
    const env = { ...process.env, TEST_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, TEST_DIR: dir.replaceAll("\\", "/"), TEST_WAIT: "1",
      TEST_NOW: `${addDays(day, 1)}T00:17:00Z`, ALPACA_KEY: "falsa", ALPACA_SECRET: "falsa" };
    execFile(process.execPath, [BOT, "operar"], { env }, (e, so, se) => resolve({ code: e ? 1 : 0, out: so + se }));
  });
  const read = (p: string) => readFileSync(join(dir, p), "utf8");
  return { w, dir, run, read, state: (): State => JSON.parse(read("data/state.json")) };
}
const ok = (r: { code: number; out: string }) => assert.equal(r.code, 0, r.out);

test("bot: compra por notional y nunca deja efectivo negativo, aunque el precio suba 3%", async (t) => {
  const { w, run, state } = await setup(t, { slip: 0.03 });
  for (let i = 0; i < 7; i++) ok(await run(addDays("2026-12-28", i)));
  assert.equal(w.sent.length, 14);
  for (const o of w.sent) { assert.match(o.notional ?? "", /^\d+\.\d\d$/); assert.equal(o.qty, undefined); }
  for (const b of state().parts) assert.ok(b.cash >= 0, `efectivo ${b.cash}`);
  assert.ok(w.cash >= 0);
});

test("bot: la compra se limita al efectivo real de Alpaca y queda anotado", async (t) => {
  const { w, run, read } = await setup(t, { cash: 9000 });
  ok(await run("2026-12-28"));
  assert.ok(w.sent.reduce((x, o) => x + Number(o.notional), 0) <= 9000);
  assert.equal(w.sent.length, 2);
  assert.match(read("data/trades.csv"), /ETH\/USD,buy,.*,filled limitada por efectivo\n/);
});

test("bot: sin efectivo real no envía compras ni falla", async (t) => {
  const { w, run, read } = await setup(t, { cash: 0 });
  ok(await run("2026-12-28"));
  assert.equal(w.sent.length, 0);
  assert.match(read("data/trades.csv"), /BTC\/USD,buy,0,,omitida por falta de efectivo\n/);
});

test("bot: vende por cantidad; el sobrante se informa sin alerta", async (t) => {
  const { w, run, read, state } = await setup(t);
  ok(await run("2026-12-28"));
  w.on = false;
  ok(await run("2027-01-04")); // misma parte, una semana después
  const sells = w.sent.filter((o) => o.side === "sell");
  assert.equal(sells.length, 2);
  for (const o of sells) { assert.ok(Number(o.qty) > 0); assert.equal(o.notional, undefined); }
  assert.ok(state().parts.every((b) => b.units["BTC/USD"] < 1e-8));
  const md = read("RESULTADOS.md");
  assert.match(md, /Equity real de la cuenta: 100000\.00 USD/);
  assert.match(md, /BTC\/USD \+0\.0002\d+/); // 0,30% de unos 0,079 BTC
  assert.match(md, /spread/);
  assert.match(md, /\| Sharpe anualizado \| sin datos \| sin datos \|/);
});

test("bot: PAUSA anota una sola fila por fecha y al reanudar procesa lo pendiente", async (t) => {
  const { w, dir, run, read } = await setup(t);
  writeFileSync(join(dir, "PAUSA"), "");
  for (const d of ["2026-12-28", "2026-12-28", "2026-12-29"]) ok(await run(d));
  const lines = () => read("data/trades.csv").trim().split("\n");
  assert.deepEqual(lines().slice(1), ["2026-12-28,,,PAUSA,,,", "2026-12-29,,,PAUSA,,,"]);
  assert.equal(w.sent.length, 0); assert.ok(existsSync(join(dir, "data/state.json")));
  rmSync(join(dir, "PAUSA"));
  ok(await run("2026-12-29"));
  assert.equal(w.sent.length, 4); assert.equal(lines().length, 7);
});
