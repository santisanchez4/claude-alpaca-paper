import test from "node:test";
import assert from "node:assert/strict";
import { autoVetoes, newYork, proposalBody, readVerdict, type Comment } from "../scripts/auto-lib.ts";

const cfg = { repo: "s/r", user: "santi", start: "2026-12-28", end: "2027-01-06", verdictMinutes: 20 };
const order = { symbol: "SPY", qty: 10, entry: 740, stop: 725, target: 770, equity: 100000, dayStartEquity: 100000,
  openSymbols: [], sma50: 700, volumeRatio: 1.2 };
const now = new Date("2026-12-28T15:20:00Z");
const c = (body: string, login = "santi"): Comment => ({ body, user: { login }, created_at: "" });
const issue = { user: { login: "santi" }, title: "PROPUESTA 2026-12-28 SPY", body: proposalBody(order), created_at: "2026-12-28T15:10:00Z" };
const run = (x: object = {}, i: object = {}, comments = [c("APRUEBO\n1. x")]) => autoVetoes({ cfg, now, paused: false, lastOrder: null,
  proposal: { issue: 1, date: "2026-12-28" }, order, fetchIssue: () => ({ issue: { ...issue, ...i }, comments }), ...x }).join("|");

test("auto: permite con APRUEBO para los mismos precios", () => assert.equal(run(), ""));
test("auto: bloquea con PAUSA", () => assert.match(run({ paused: true }), /PAUSA/));
test("auto: bloquea fuera del período", () => {
  assert.match(run({ now: new Date("2026-12-27T15:00:00Z") }), /período/);
  assert.match(run({ now: new Date("2027-01-07T15:00:00Z") }), /período/);
});
test("auto: bloquea una segunda compra en el día", () => assert.match(run({ lastOrder: { date: "2026-12-28" } }), /Ya se envió/));
test("auto: bloquea sin propuesta de hoy", () => assert.match(run({ proposal: { issue: 1, date: "2026-12-24" } }), /propuesta de hoy/));
test("auto: bloquea si cambió un precio", () => assert.match(run({ order: { ...order, stop: 724 } }), /distintos/));
test("auto: bloquea un issue ajeno", () => assert.match(run({}, { user: { login: "otro" } }), /cuenta/));
test("auto: bloquea una propuesta vieja", () => assert.match(run({}, { created_at: "2026-12-28T14:00:00Z" }), /1 hora/));
test("auto: bloquea sin respuesta o con veto", () => {
  assert.match(run({}, {}, []), /PENDIENTE/);
  assert.match(run({}, {}, [c("VETO\n1. x")]), /VETO/);
});
test("veredicto: ignora a extraños y texto parecido", () => {
  assert.equal(readVerdict([c("APRUEBO", "otro"), c("No APRUEBO"), c("APRUEBOS")], "santi"), "PENDIENTE");
  assert.equal(readVerdict([c("APRUEBO"), c("VETO")], "santi"), "VETO");
});
test("hora de Nueva York: 12:00 de Uruguay son las 10:00", () =>
  assert.deepEqual(newYork(new Date("2026-12-28T15:00:00Z")), { date: "2026-12-28", minutes: 600, weekend: false }));
