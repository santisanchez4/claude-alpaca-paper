// npm run auto -- prueba | operar | cierre
import { spawnSync } from "node:child_process";
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { github, loadConfig, newYork, path, paused, readJson, readVerdict, snapshot, tampered, type Proposal, type Verdict } from "./auto-lib.ts";
import { APPROVAL_MINUTES, type Approval } from "./guard.ts";
import { loadEquity } from "./lib.ts";

const mode = process.argv[2], cfg = loadConfig(), ny = newYork(), hub = github(cfg);
const root = fileURLToPath(path("./"));
mkdirSync(path("logs"), { recursive: true });
mkdirSync(path("decisiones"), { recursive: true });
const logFile = path(`logs/${ny.date}-${mode}.log`);
const log = (s: string) => {
  const line = `[${new Date().toLocaleTimeString("es-UY", { hour12: false })}] ${s}`;
  console.log(line); appendFileSync(logFile, line + "\n");
};
const stop = (s: string): never => { log(s); process.exit(0); };
const note = (s: string) => appendFileSync(path(`decisiones/${ny.date}.md`), `\n${s}\n`);

function run(cmd: string, input = "", minutes = 5) {
  const r = spawnSync(cmd, { cwd: root, shell: true, input, encoding: "utf8", timeout: minutes * 60000, maxBuffer: 1e8 });
  if (r.stdout) appendFileSync(logFile, r.stdout);
  if (r.stderr) appendFileSync(logFile, r.stderr);
  if (r.status !== 0) throw new Error(`Falló "${cmd}" (código ${r.status}). Revisa ${fileURLToPath(logFile)}`);
  return r.stdout;
}
const claude = (prompt: string) => {
  log("Claude está trabajando...");
  const out = run("claude -p --permission-mode dontAsk --mcp-config .mcp.json", `Fecha de Nueva York: ${ny.date}.\n${prompt}`, 60);
  console.log(out);
  return out;
};
const prompt = (f: string) => readFileSync(path(`prompts/${f}`), "utf8");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function save(msg: string) {
  const files = ["data", "decisiones", "RESULTS.md"].filter((f) => existsSync(path(f))).join(" ");
  run(`git add -- ${files}`);
  if (spawnSync("git diff --cached --quiet", { cwd: root, shell: true }).status !== 0) {
    run(`git commit -m "${msg} ${ny.date}"`);
    run("git push");
  }
}

async function operar() {
  if (paused()) stop("PAUSA activa: no se opera.");
  if (ny.date < cfg.start || ny.date > cfg.end) stop(`Fuera del período de prueba (${cfg.start} a ${cfg.end}).`);
  if (ny.weekend || ny.minutes < 9 * 60 + 45 || ny.minutes > 15 * 60) stop("Fuera del horario para comprar.");
  if (readJson<Proposal>("data/proposal.json")?.date === ny.date) stop("Ya hubo una propuesta hoy.");
  run("git pull --ff-only");
  if (tampered()) throw new Error(`Hay reglas o código sin guardar en Git:\n${tampered()}`);
  run("npm test");
  rmSync(path("data/approval.json"), { force: true });

  claude(prompt("diario.md"));
  const a = readJson<Approval>("data/approval.json");
  if (!a || Date.now() - Date.parse(a.approvedAt) > APPROVAL_MINUTES * 60000) {
    log("Sin propuesta válida hoy.");
    note("## Resultado\nSin propuesta: ninguna idea pasó los controles.");
    return save("Sin propuesta");
  }
  if (paused()) stop("PAUSA activa: no se publica la propuesta.");
  const n = hub.propose(ny.date, a.order);
  writeFileSync(path("data/proposal.json"), JSON.stringify({ issue: n, date: ny.date }) + "\n");
  hub.assign(n);
  log(`Propuesta ${a.order.symbol} publicada en el issue #${n}. Esperando a Grok...`);

  let v: Verdict = "PENDIENTE";
  const limit = Date.now() + cfg.verdictMinutes * 60000;
  while (v === "PENDIENTE" && Date.now() < limit) {
    await sleep(Number(process.env.POLL_MS ?? 60000));
    try { v = readVerdict(hub.fetchIssue(n).comments, cfg.user); }
    catch (e) { log(`GitHub no respondió, reintento: ${(e as Error).message}`); }
  }
  log(`Veredicto: ${v === "PENDIENTE" ? "VETO (sin respuesta)" : v}`);
  const { symbol, entry, stop: st, target } = a.order;
  note(`## Propuesta\n${symbol}: entrada ${entry}, stop ${st}, target ${target}\n\nVeredicto: ${v} (issue #${n})`);
  try {
    if (v === "APRUEBO") {
      claude(`${prompt("executor.md")}\n\nPROPUESTA APROBADA: símbolo ${symbol}, entrada ${entry}, stop ${st}, target ${target}.`);
      const sent = readJson<{ date: string }>("data/last-order.json")?.date === ny.date;
      log(sent ? "Orden enviada a Alpaca paper. Compruébala en el panel." : "No se envió ninguna orden.");
      note(sent ? "Orden enviada." : "Aprobada, pero no se envió la orden.");
    }
  } finally {
    try { hub.close(n); } catch (e) { log(`No se pudo cerrar el issue: ${(e as Error).message}`); }
    save("Operativa");
  }
}

function cierre() {
  if (ny.weekend || ny.minutes < 16 * 60 + 5) stop("El cierre se ejecuta después de las 16:05 de Nueva York.");
  if (loadEquity().some((e) => e.date === ny.date)) stop("El cierre de hoy ya está registrado.");
  run("git pull --ff-only");
  claude(prompt("cierre.md"));
  log(loadEquity().some((e) => e.date === ny.date) ? "Cierre registrado." : "No se registró equity: feriado o error. Revisa el log.");
  save("Cierre");
}

function prueba() {
  if (hub.user() !== cfg.user) throw new Error(`gh no está conectado como ${cfg.user}`);
  log("OK: GitHub");
  run("npm test"); log("OK: tests");
  for (const f of ["snap-account", "snap-positions", "snap-orders", "snap-bars-SPY", "signal-SPY"]) rmSync(path(`data/${f}.json`), { force: true });
  run("git push --dry-run"); log("OK: permiso para subir");
  const out = claude("Prueba de conexión. No coloques órdenes. Con alpaca-paper lee el reloj del mercado (get_clock), la cuenta (get_account_info), todas las posiciones (get_all_positions), " +
    "las órdenes abiertas (get_orders con status open) y las barras diarias de SPY según el paso 1 de prompts/technical.md. " +
    "Haz una búsqueda web cualquiera. Ejecuta exactamente: npm run signal -- --symbol SPY y muestra su salida. " +
    "Escribe decisiones/prueba.txt con la palabra ok. Resume cada paso. Solo si todos funcionaron, termina con la línea PRUEBA_OK.");
  rmSync(path("decisiones/prueba.txt"), { force: true });
  if (!/^\W*PRUEBA_OK\W*$/m.test(out)) throw new Error("Claude no completó la prueba");
  const acc = snapshot<{ equity: number }>("account", 60);
  const open = [...snapshot<string[]>("positions", 60), ...snapshot<string[]>("orders", 60)];
  if (!existsSync(path("data/signal-SPY.json"))) throw new Error("No se pudo calcular la señal de SPY");
  log(`OK: datos capturados de Alpaca. Equity ${acc.equity}, abiertos: ${open.join(", ") || "ninguno"}`);
  if (tampered()) throw new Error(`Haz commit y push de estos cambios antes del lunes:\n${tampered()}`);
  log("TODO LISTO: el modo automático puede funcionar.");
}

const lock = path("data/auto.lock");
if (!["prueba", "operar", "cierre"].includes(mode)) { console.error("Usa: npm run auto -- prueba | operar | cierre"); process.exit(1); }
if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 3 * 3600000) rmSync(lock);
try { closeSync(openSync(lock, "wx")); } catch { stop("Ya hay una ejecución en curso."); }
process.on("exit", () => rmSync(lock, { force: true }));
try {
  if (mode === "operar") await operar(); else if (mode === "cierre") cierre(); else prueba();
} catch (e) { log(`ERROR: ${(e as Error).message}`); process.exitCode = 1; }
