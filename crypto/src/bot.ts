// npm run bot -- prueba | operar
import { appendFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { account, asset, closes, execute, findOrder, positions } from "./alpaca.ts";
import { addDays, apply, buyUsd, dueDays, newState, partOf, plan, signals, summary, value, type Rules, type State } from "./strategy.ts";

const root = process.env.TEST_DIR ? new URL(`file://${process.env.TEST_DIR}/`) : new URL("../", import.meta.url);
const file = (p: string) => new URL(p, root);
const rules: Rules = JSON.parse(readFileSync(new URL("../rules.json", import.meta.url), "utf8"));
const mode = process.argv[2] ?? "operar";
const now = new Date(process.env.TEST_NOW ?? Date.now());
const day = addDays(now.toISOString().slice(0, 10), -1); // último día UTC cerrado
const usd = (x: number) => x.toFixed(2), pc = (x: number) => `${(x * 100).toFixed(2)}%`;
const flat = (s: string) => s.replace("/", "");

async function check() {
  if (!process.env.ALPACA_KEY || !process.env.ALPACA_SECRET) throw new Error("Faltan los secretos ALPACA_KEY y ALPACA_SECRET");
  const a = await account();
  if (a.blocked) throw new Error("La cuenta está bloqueada");
  if (a.crypto !== "ACTIVE") throw new Error(`Cripto no está activa en esta cuenta (${a.crypto})`);
  return a;
}

async function prueba() {
  const a = await check();
  const pos = await positions();
  const p = await closes(rules.symbols, day), old = await closes(rules.symbols, addDays(day, -rules.lookbackDays));
  const on = signals(p, old);
  console.log(`Cuenta paper: equity ${usd(a.equity)} USD, posiciones: ${Object.keys(pos).join(", ") || "ninguna"}`);
  for (const s of rules.symbols) {
    if (!(await asset(s)).tradable) throw new Error(`${s} no se puede operar`);
    console.log(`${s}: ${day} ${p[s]} | hace ${rules.lookbackDays} días ${old[s]} | ${pc(p[s] / old[s] - 1)} | señal: ${on[s] ? "MANTENER" : "DÓLARES"}`);
  }
  if (!existsSync(file("data/state.json"))) {
    if (Object.keys(pos).length) throw new Error("La cuenta ya tiene posiciones: usa una cuenta paper nueva");
    if (a.equity < rules.capital) throw new Error(`La cuenta tiene menos de ${rules.capital} USD`);
  }
  console.log("PRUEBA OK. No se envió ninguna orden.");
}

async function operar() {
  const a = await check();
  const first = !existsSync(file("data/state.json"));
  const pos = await positions();
  const st: State = first ? newState(rules, day) : JSON.parse(readFileSync(file("data/state.json"), "utf8"));
  if (first && a.equity < rules.capital) throw new Error(`La cuenta tiene menos de ${rules.capital} USD`);
  const due = dueDays(st, day, rules.parts);
  if (!due.length) return console.log(`El ${day} ya está procesado.`);

  const p = await closes(rules.symbols, day), on = signals(p, await closes(rules.symbols, addDays(day, -rules.lookbackDays)));
  const paused = readdirSync(root).some((f) => /^pausa(\.|$)/i.test(f));
  const log: string[] = [];
  const meta = Object.fromEntries(await Promise.all(rules.symbols.map(async (s) => [s, await asset(s)] as const)));

  if (!paused) for (const d of due) {
    const k = partOf(d, rules.parts), book = st.parts[k], id = (s: string) => `mom21-${d}-${k}-${flat(s)}`;
    // Primero, órdenes de una ejecución anterior que no llegó a guardarse.
    const sent = new Map<string, Awaited<ReturnType<typeof findOrder>>>();
    for (const s of rules.symbols) sent.set(s, await findOrder(id(s)));
    const recovered = [...sent.values()].some(Boolean);
    const trades = plan(book, on, p, rules);
    for (const s of rules.symbols) if (sent.get(s) && !trades.some((t) => t.symbol === s)) trades.push({ symbol: s, side: sent.get(s)!.side, qty: 0 });
    let done = 0;
    for (const t of trades) {
      const { min, step, tradable } = meta[t.symbol], prev = sent.get(t.symbol) ?? null;
      let spend = 0, limited = false;
      if (!prev) {
        if (!tradable) throw new Error(`${t.symbol} no se puede operar`);
        if (t.side === "sell") {
          // Nunca vender más de lo que hay.
          t.qty = Math.min(t.qty, pos[flat(t.symbol)] ?? 0);
          const dec = Math.min((step.split(".")[1] ?? "").replace(/0+$/, "").length, 9);
          t.qty = Number((Math.floor(t.qty * 10 ** dec) / 10 ** dec).toFixed(dec));
          if (t.qty < min || t.qty * p[t.symbol] < rules.minOrderUsd) continue;
        } else {
          // Por dólares: aunque el precio haya subido desde el cierre, no se gasta más que el efectivo.
          const target = t.qty * p[t.symbol], { cash } = await account();
          spend = buyUsd(target, book.cash, cash);
          limited = spend < buyUsd(target, book.cash, Infinity);
          if (spend / p[t.symbol] < min || spend < rules.minOrderUsd) {
            if (limited) log.push([d, k, t.symbol, "buy", 0, "", "omitida por falta de efectivo"].join(","));
            continue;
          }
        }
      }
      const o = await execute(id(t.symbol), t, spend, prev);
      const qty = Number(o.filled_qty), price = Number(o.filled_avg_price);
      if (!(qty > 0)) { log.push([d, k, t.symbol, o.side, 0, "", o.status].join(",")); continue; }
      apply(book, { symbol: t.symbol, side: o.side, qty }, price, rules.costPerSide);
      if (!prev) pos[flat(t.symbol)] = (pos[flat(t.symbol)] ?? 0) + (o.side === "buy" ? qty : -qty);
      log.push([d, k, t.symbol, o.side, qty, price, o.status + (recovered ? " recuperada" : "") + (limited ? " limitada por efectivo" : "")].join(",")); done++;
    }
    if (!done) log.push([d, k, "", "sin cambios", "", "", ""].join(","));
    // Referencia: comprar 50/50 el mismo día y no tocar más.
    const h = st.hold[k];
    if (rules.symbols.every((s) => h.units[s] === 0)) {
      const each = h.cash / rules.symbols.length;
      for (const s of rules.symbols) apply(h, { symbol: s, side: "buy", qty: each / p[s] }, p[s], rules.costPerSide);
    }
  } else log.push([day, "", "", "PAUSA", "", "", ""].join(","));

  // Con PAUSA las partes pendientes se revisan al reanudar.
  if (!paused) st.lastDay = day;
  const sum = (b: State["parts"]) => b.reduce((x, y) => x + value(y, p), 0);
  const bot = sum(st.parts), hold = sum(st.hold);
  const real = await positions(), { equity } = await account();
  const units = (s: string) => st.parts.reduce((x, b) => x + b.units[s], 0);
  const missing = rules.symbols.filter((s) => (real[flat(s)] ?? 0) < units(s) * 0.995);
  // Informativo: el registro descuenta más que Alpaca, así que es normal que sobre algo de cripto.
  const extra = rules.symbols.map((s) => { const x = (real[flat(s)] ?? 0) - units(s); return `${s} ${x < 0 ? "" : "+"}${x.toFixed(9)}`; }).join(", ");

  const eq = file("data/equity.csv"), head = "date,bot,hold,btc,eth,invested";
  const invested = 1 - st.parts.reduce((x, b) => x + b.cash, 0) / bot;
  const old = existsSync(eq) ? readFileSync(eq, "utf8").trim().split("\n").slice(1).filter((l) => !l.startsWith(day)) : [];
  const rows = [...old, [day, usd(bot), usd(hold), ...rules.symbols.map((s) => p[s]), invested.toFixed(4)].join(",")];
  writeFileSync(eq, [head, ...rows].join("\n") + "\n");
  if (!existsSync(file("data/trades.csv"))) writeFileSync(file("data/trades.csv"), "date,part,symbol,side,qty,price,status\n");
  // El cron de respaldo vuelve a pasar por aquí con PAUSA: una sola fila por fecha.
  const saved = new Set(readFileSync(file("data/trades.csv"), "utf8").split("\n"));
  const fresh = paused ? log.filter((l) => !saved.has(l)) : log;
  if (fresh.length) appendFileSync(file("data/trades.csv"), fresh.join("\n") + "\n");
  writeFileSync(file("data/state.tmp"), JSON.stringify(st, null, 2) + "\n");
  renameSync(file("data/state.tmp"), file("data/state.json"));

  const sh = (x: number | null) => (x === null ? "sin datos" : x.toFixed(2));
  const r = summary(rows.map((l) => { const c = l.split(","); return { bot: +c[1], hold: +c[2] }; }), rules.capital);
  writeFileSync(file("RESULTADOS.md"), `# Resultados al ${day}

Dinero simulado. ${rows.length} días desde el ${rows[0].slice(0, 10)}.

| | Bot | Comprar y mantener 50/50 |
|---|---|---|
| Valor | ${usd(bot)} USD | ${usd(hold)} USD |
| Retorno | ${pc(r.bot.total)} | ${pc(r.hold.total)} |
| Peor caída (cierres diarios) | ${pc(r.bot.dd)} | ${pc(r.hold.dd)} |
| Sharpe anualizado | ${sh(r.bot.sharpe)} | ${sh(r.hold.sharpe)} |

El Sharpe usa retornos diarios de \`data/equity.csv\`, sin tasa libre de riesgo, y necesita al menos 30 días.

Señal del día: ${rules.symbols.map((s) => `${s} ${on[s] ? "mantener" : "dólares"}`).join(", ")}. Invertido: ${pc(invested)}.${paused ? "\n\n**PAUSA activa: no se envían órdenes.**" : ""}

## Cuenta real de Alpaca Paper
- Equity real de la cuenta: ${usd(equity)} USD, a precios del momento de la ejecución.
- Cripto en Alpaca menos la del registro: ${extra}. Un sobrante chico es normal: el registro descuenta más costo que Alpaca.

Los dos valores de la tabla ya descuentan ${pc(rules.costPerSide)} por operación. El bot además absorbe el spread, porque usa el precio de ejecución de Alpaca Paper; la referencia usa el precio de cierre. ${rows.length < 365 ? "Menos de 12 meses: es muy pronto para sacar conclusiones." : ""}
No es asesoramiento financiero.
`);
  console.log(log.join("\n") + `\n${day}: bot ${usd(bot)}, mantener ${usd(hold)}`);
  if (missing.length) { console.error(`ALERTA: Alpaca tiene menos ${missing.join(" y ")} que el registro. Crea el archivo crypto/PAUSA y revisa.`); process.exitCode = 1; }
}

try {
  if (mode === "prueba") await prueba(); else if (mode === "operar") await operar(); else throw new Error("Usa prueba u operar");
} catch (e) { console.error(`ERROR: ${(e as Error).message}`); process.exitCode = 1; }
