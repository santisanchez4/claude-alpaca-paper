import test from "node:test";
import assert from "node:assert/strict";
import { guardOrder, type Approval } from "../scripts/guard.ts";
import { checkOrder, type Rules } from "../scripts/lib.ts";

const R: Rules = { symbols: ["SPY"], maxPositionPct: 10, maxStopPct: 3, maxOpenPositions: 5, maxDailyLossPct: 2, minRewardRisk: 2, minVolumeRatio: 1, halfDays: [] };
const now = Date.parse("2026-12-28T15:00:00Z");
const A: Approval = { approvedAt: "2026-12-28T14:55:00Z", order: { symbol: "SPY", qty: 10, entry: 600, stop: 588,
  target: 624, equity: 100000, dayStartEquity: 100000, openSymbols: [], sma50: 590, volumeRatio: 1.2 } };
const I = { symbol: "SPY", side: "buy", qty: "10", type: "limit", time_in_force: "gtc", limit_price: "600.00",
  order_class: "bracket", stop_loss_stop_price: "588", take_profit_limit_price: "624" };
const run = (i: object = {}, a: Approval | null = A, t = now) => guardOrder({ ...I, ...i }, a, R, t, checkOrder);
const blocks = (i: object, re: RegExp) => assert.match(run(i).join("|"), re);

test("hook: deja pasar la orden idéntica a la aprobada", () => assert.deepEqual(run(), []));
test("hook: bloquea sin aprobación", () => assert.equal(run({}, null).length, 1));
test("hook: bloquea aprobación vencida", () => assert.match(run({}, A, now + 6 * 60000).join(), /venció/));
test("hook: bloquea cantidad cambiada", () => blocks({ qty: "11" }, /qty/));
test("hook: bloquea precio cambiado", () => blocks({ limit_price: "601" }, /limit_price/));
test("hook: bloquea si falta el stop", () => blocks({ stop_loss_stop_price: undefined }, /stop_loss_stop_price/));
test("hook: bloquea otro símbolo", () => blocks({ symbol: "NVDA" }, /Símbolo/));
test("hook: bloquea venta en corto", () => blocks({ side: "sell" }, /side/));
test("hook: bloquea orden de mercado", () => blocks({ type: "market" }, /type/));
test("hook: bloquea stop que vence al cierre", () => blocks({ time_in_force: "day" }, /time_in_force/));
test("hook: bloquea compra por monto", () => blocks({ notional: "50000" }, /notional/));
test("hook: vuelve a aplicar las reglas", () =>
  assert.match(run({ qty: "50" }, { ...A, order: { ...A.order, qty: 50 } }).join(), /Posición/));
