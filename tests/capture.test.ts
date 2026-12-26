import test from "node:test";
import assert from "node:assert/strict";
import { parseAccount, parseBars, parseList, signalInputs, type Bar } from "../scripts/capture-lib.ts";

const shapes = (x: unknown) => [x, JSON.stringify(x), [{ type: "text", text: JSON.stringify(x) }],
  { content: [{ type: "text", text: JSON.stringify(x) }], structuredContent: { result: x } }];
test("captura: cuenta en todos los formatos", () => {
  for (const r of shapes({ id: "a", equity: "99000.5", last_equity: "100000" }))
    assert.deepEqual(parseAccount(r), { equity: 99000.5, lastEquity: 100000 });
  assert.equal(parseAccount("error"), null);
});
test("captura: posiciones, lista vacía y error son casos distintos", () => {
  for (const r of shapes([{ symbol: "SPY", qty: "5", asset_id: "1" }, { symbol: "QQQ", qty: "2", asset_id: "2" }]))
    assert.deepEqual(parseList(r, "qty")?.map((p) => p.symbol), ["SPY", "QQQ"]);
  for (const r of shapes([])) assert.deepEqual(parseList(r, "qty"), []);
  assert.equal(parseList("Unauthorized", "qty"), null);
  assert.equal(parseList({ message: "forbidden", details: [] }, "qty"), null);
});
const bars = Array.from({ length: 80 }, (_, i) => ({ date: new Date(Date.UTC(2026, 9, 6 + i)).toISOString().slice(0, 10), close: 100 + i, volume: 1000 + i }));
test("captura: barras del símbolo pedido", () => {
  for (const r of shapes({ bars: { SPY: [{ t: "2026-12-23T05:00:00Z", c: 739, v: 10 }, { t: "2026-12-22T05:00:00Z", c: 738, v: 9 }], QQQ: [{ t: "2026-12-23T05:00:00Z", c: 1, v: 1 }] } }))
    assert.deepEqual(parseBars(r, "SPY").map((b: Bar) => b.close), [738, 739]);
});
test("señal: excluye hoy y las medias ruedas del volumen", () => {
  const x = signalInputs(bars, "2026-12-24", ["2026-12-23"]);
  assert.equal(x.last, "2026-12-23"); assert.equal(x.lastVolume, "2026-12-22");
  assert.equal(x.closes.length, 50); assert.equal(x.volumes.length, 21);
});
test("señal: rechaza barras insuficientes o atrasadas", () => {
  assert.throws(() => signalInputs(bars.slice(0, 40), "2026-12-24", []), /Faltan barras/);
  assert.throws(() => signalInputs(bars, "2027-01-15", []), /atrasadas/);
});
