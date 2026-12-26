import test from "node:test";
import assert from "node:assert/strict";
import { checkOrder, metrics, type Order, type Rules, type Trade } from "../scripts/lib.ts";

const R: Rules = { symbols: ["SPY", "AAPL"], maxPositionPct: 10, maxStopPct: 3, maxOpenPositions: 5, maxDailyLossPct: 2 };
const ok: Order = { symbol: "SPY", qty: 20, entry: 500, stop: 485, target: 530, equity: 100000, dayStartEquity: 100000, openSymbols: [] };
const veto = (o: Partial<Order>, re: RegExp) => assert.match(checkOrder({ ...ok, ...o }, R).join("|"), re);

test("aprueba justo en los límites (10% y stop 3%)", () => assert.deepEqual(checkOrder(ok, R), []));
test("veta posición mayor al 10%", () => veto({ qty: 21 }, /Posición/));
test("veta stop mayor al 3%", () => veto({ stop: 484 }, /Stop a/));
test("veta stop por encima de la entrada", () => veto({ stop: 501 }, /por debajo/));
test("veta target por debajo de la entrada", () => veto({ target: 499 }, /target/));
test("veta símbolo no permitido", () => veto({ symbol: "WAZZLE" }, /lista permitida/));
test("veta símbolo ya abierto", () => veto({ openSymbols: ["SPY"] }, /Ya hay/));
test("veta la sexta posición", () => veto({ openSymbols: ["A", "B", "C", "D", "E"] }, /Máximo/));
test("veta al llegar a -2% diario", () => veto({ qty: 1, equity: 98000 }, /Límite diario/));
test("veta si falta el stop", () => veto({ stop: NaN }, /inválidos: stop/));

test("métricas con ganador, perdedor y abierto", () => {
  const b = { symbol: "SPY", stop: 1, target: 1, openedAt: "", reason: "x" };
  const t: Trade[] = [
    { ...b, id: 1, qty: 10, entry: 100, exit: 110 },
    { ...b, id: 2, qty: 10, entry: 100, exit: 95 },
    { ...b, id: 3, qty: 10, entry: 100 }];
  const m = metrics(t, [
    { date: "1", equity: 1000, spy: 100 }, { date: "2", equity: 900, spy: 101 }, { date: "3", equity: 1050, spy: 102 }]);
  assert.equal(m.pnl, 50); assert.equal(m.winRate, 50); assert.equal(m.profitFactor, 2);
  assert.equal(m.open, 1); assert.equal(m.maxDrawdown, 10);
  assert.ok(Math.abs(m.ret! - 5) < 1e-9 && Math.abs(m.spyRet! - 2) < 1e-9);
});
test("sin datos no inventa números", () => {
  const m = metrics([], []);
  assert.equal(m.winRate, null); assert.equal(m.profitFactor, null); assert.equal(m.ret, null);
});
