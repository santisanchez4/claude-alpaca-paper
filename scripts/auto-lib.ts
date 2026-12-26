import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import type { Order } from "./lib.ts";

export type Config = { repo: string; user: string; start: string; end: string; verdictMinutes: number };
export type Proposal = { issue: number; date: string };
export type Issue = { user: { login: string }; title: string; body: string | null; created_at: string };
export type Comment = { user: { login: string }; body: string; created_at: string };
export type Verdict = "APRUEBO" | "VETO" | "PENDIENTE";

export const path = (p: string) => new URL(`../${p}`, import.meta.url);
export const readJson = <T>(p: string): T | null => {
  try { return JSON.parse(readFileSync(path(p), "utf8")); } catch { return null; }
};
export const loadConfig = (): Config => JSON.parse(readFileSync(path("config/auto.json"), "utf8"));
/** PAUSA, PAUSA.txt o pausa.txt frenan las compras. */
export const paused = () => existsSync(path("PAUSA")) || readdirSync(path("./")).some((f) => /^pausa(\.|$)/i.test(f));

/** Lee una captura de Alpaca reciente o falla. */
export function snapshot<T>(name: string, maxMinutes: number): T {
  const x = readJson<{ at: string; data: T }>(`data/snap-${name}.json`);
  const age = x ? (Date.now() - Date.parse(x.at)) / 60000 : NaN;
  if (!x || !(age >= 0 && age <= maxMinutes)) throw new Error(`Falta leer de Alpaca: ${name.replace("bars-", "barras de ")}`);
  return x.data;
}

/** Archivos de reglas y código cambiados sin commit. */
export const tampered = () => execFileSync("git", ["status", "--porcelain", "--", "config", "scripts", "prompts", ".claude/settings.json", ".mcp.json", "CLAUDE.md", "package.json"],
  { cwd: path("./"), encoding: "utf8", timeout: 20000, windowsHide: true }).trim();

/** Fecha, hora y día en Nueva York. */
export function newYork(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute),
    weekend: p.weekday === "Sat" || p.weekday === "Sun" };
}

export const proposalTitle = (date: string, o: Order) => `PROPUESTA ${date} ${o.symbol}`;
export const proposalBody = (o: Order) =>
  `Compra simulada (paper trading)\n\nSímbolo: ${o.symbol}\nEntrada: ${o.entry}\nStop: ${o.stop}\nTarget: ${o.target}\n`;

/** Un VETO del dueño siempre gana, aunque también haya un APRUEBO. */
export function readVerdict(comments: Comment[], user: string): Verdict {
  const v = comments.filter((c) => c.user.login === user).map((c) => /^(APRUEBO|VETO)\b/.exec(c.body)?.[1]);
  return v.includes("VETO") ? "VETO" : v.includes("APRUEBO") ? "APRUEBO" : "PENDIENTE";
}

/** Controles del modo automático previos a la compra. Lista vacía = puede seguir. */
export function autoVetoes(x: { cfg: Config; now: Date; paused: boolean; lastOrder: { date: string } | null;
  proposal: Proposal | null; order: Order | null; fetchIssue: (n: number) => { issue: Issue; comments: Comment[] } }): string[] {
  const ny = newYork(x.now);
  if (x.paused) return ["Existe el archivo PAUSA"];
  if (ny.date < x.cfg.start || ny.date > x.cfg.end) return [`Fuera del período de prueba (${x.cfg.start} a ${x.cfg.end})`];
  if (x.lastOrder?.date === ny.date) return ["Ya se envió una compra hoy"];
  if (!x.order) return ["No hay aprobación vigente: ejecuta npm run check"];
  if (x.proposal?.date !== ny.date) return ["No hay una propuesta de hoy en GitHub"];
  const { issue, comments } = x.fetchIssue(x.proposal.issue);
  const v: string[] = [];
  if (issue.user.login !== x.cfg.user) v.push("El issue no es de la cuenta esperada");
  if (issue.title !== proposalTitle(ny.date, x.order)) v.push("El título del issue no corresponde a esta compra");
  if ((issue.body ?? "").replace(/\r/g, "").trim() !== proposalBody(x.order).trim())
    v.push("Símbolo, entrada, stop o target distintos a los que evaluó Grok");
  if (x.now.getTime() - Date.parse(issue.created_at) > 60 * 60000) v.push("La propuesta tiene más de 1 hora");
  const verdict = readVerdict(comments, x.cfg.user);
  if (verdict !== "APRUEBO") v.push(`Veredicto de Grok: ${verdict}`);
  return v;
}

const gh = (...args: string[]) =>
  JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8", timeout: 20000, windowsHide: true }));
export const github = (cfg: Config) => ({
  fetchIssue: (n: number): { issue: Issue; comments: Comment[] } => ({
    issue: gh(`repos/${cfg.repo}/issues/${n}`),
    comments: gh(`repos/${cfg.repo}/issues/${n}/comments?per_page=100`) }),
  /** Crea y después asigna: la asignación despierta a Grok. */
  propose: (date: string, o: Order): number => {
    const { number } = gh("-X", "POST", `repos/${cfg.repo}/issues`, "-f", `title=${proposalTitle(date, o)}`, "-f", `body=${proposalBody(o)}`);
    return number;
  },
  assign: (n: number) => gh("-X", "POST", `repos/${cfg.repo}/issues/${n}/assignees`, "-f", `assignees[]=${cfg.user}`),
  close: (n: number) => gh("-X", "PATCH", `repos/${cfg.repo}/issues/${n}`, "-f", "state=closed"),
  user: (): string => gh("user").login,
});
