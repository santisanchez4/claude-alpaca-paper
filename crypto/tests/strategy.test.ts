import test from "node:test";
import assert from "node:assert/strict";
import { addDays, apply, buyUsd, dueDays, newState, partOf, plan, signals, summary, value, type Rules } from "../src/strategy.ts";
const R: Rules = { symbols: ["A", "B"], lookbackDays: 21, parts: 7, capital: 7000, costPerSide: 0.003, minOrderUsd: 10 };
const p = { A: 100, B: 10 }, book = (cash: number, A = 0, B = 0) => ({ cash, units: { A, B } });

test("señal: solo si subió", () => assert.deepEqual(signals({ A: 101, B: 10 }, { A: 100, B: 10 }), { A: true, B: false }));
test("compra mitad y mitad", () => assert.deepEqual(plan(book(1000), { A: true, B: true }, p, R),
  [{ symbol: "A", side: "buy", qty: 5 }, { symbol: "B", side: "buy", qty: 50 }]));
test("una sola señal: la otra mitad queda en dólares", () => assert.deepEqual(plan(book(1000), { A: true, B: false }, p, R), [{ symbol: "A", side: "buy", qty: 5 }]));
test("vende todo al apagarse la señal, y antes de comprar", () => assert.deepEqual(plan(book(500, 0, 50), { A: true, B: false }, p, R),
  [{ symbol: "B", side: "sell", qty: 50 }, { symbol: "A", side: "buy", qty: 5 }]));
test("ignora ajustes menores a 10 USD", () => assert.deepEqual(plan(book(505, 4.95), { A: true, B: false }, p, R), []));
test("los costos se descuentan en compra y venta", () => {
  const b = book(1000);
  apply(b, { symbol: "A", side: "buy", qty: 5 }, 100, 0.003);
  assert.ok(Math.abs(value(b, p) - 998.5) < 1e-9);
  apply(b, { symbol: "A", side: "sell", qty: b.units.A }, 100, 0.003);
  assert.ok(Math.abs(b.cash - (500 + 498.5 * 0.997)) < 1e-9); assert.equal(b.units.A, 0);
});
test("cada día toca una parte distinta y se repite cada 7", () => {
  const k = Array.from({ length: 7 }, (_, i) => partOf(addDays("2026-12-28", i), 7));
  assert.equal(new Set(k).size, 7); assert.equal(partOf("2027-01-04", 7), k[0]);
  assert.equal(partOf("2026-12-27", 7), 0);
});
test("días pendientes: ninguno, uno, varios y tope de 7", () => {
  const s = newState(R, "2026-12-28");
  assert.deepEqual(dueDays(s, "2026-12-28", 7), ["2026-12-28"]);
  s.lastDay = "2026-12-28";
  assert.deepEqual(dueDays(s, "2026-12-28", 7), []);
  assert.deepEqual(dueDays(s, "2026-12-30", 7), ["2026-12-29", "2026-12-30"]);
  assert.equal(dueDays(s, "2027-01-30", 7).length, 7);
});
test("resumen: retorno y peor caída", () => {
  const r = summary([{ bot: 110, hold: 100 }, { bot: 55, hold: 90 }, { bot: 120, hold: 95 }], 100);
  assert.equal(r.bot.dd, 0.5); assert.ok(Math.abs(r.bot.total - 0.2) < 1e-9); assert.ok(Math.abs(r.hold.dd - 0.1) < 1e-9);
});
test("monto de compra: limitado por la parte y por la cuenta, en centavos hacia abajo", () => {
  assert.equal(buyUsd(500.009, 1000, 1000), 500);
  assert.equal(buyUsd(500, 300, 1000), 299.95);
  assert.equal(buyUsd(500, 1000, 200), 199.95);
  assert.equal(buyUsd(500, 1000, -5), 0);
});
test("Sharpe: sin datos con menos de 30 días o sin variación", () => {
  const rows = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ bot: f(i), hold: 100 }));
  const wave = (i: number) => 101 + i + (i % 2);
  assert.equal(summary(rows(29, wave), 100).bot.sharpe, null);
  const r = summary(rows(30, wave), 100);
  assert.equal(r.hold.sharpe, null);
  const v = [100, ...rows(30, wave).map((x) => x.bot)], ret = v.slice(1).map((x, i) => x / v[i] - 1);
  const m = ret.reduce((a, b) => a + b) / 30, sd = Math.sqrt(ret.reduce((a, b) => a + (b - m) ** 2, 0) / 29);
  assert.ok(Math.abs(r.bot.sharpe! - (m / sd) * Math.sqrt(365)) < 1e-9);
});
