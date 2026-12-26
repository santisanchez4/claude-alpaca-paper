// npm run report  -> escribe RESULTS.md
import { writeFileSync } from "node:fs";
import { loadEquity, loadTrades, metrics } from "./lib.ts";

const m = metrics(loadTrades(), loadEquity());
const f = (n: number | null, u = "") => (n === null ? "sin datos" : n === Infinity ? "sin pérdidas" : n.toFixed(2) + u);
const md = `# Resultados (paper trading)

| Métrica | Valor |
|---|---|
| Trades cerrados | ${m.closed} |
| Trades abiertos | ${m.open} |
| P&L realizado | ${f(m.pnl, " USD")} |
| Win rate | ${f(m.winRate, "%")} |
| Profit factor | ${f(m.profitFactor)} |
| Ganancia promedio | ${f(m.avgWin, " USD")} |
| Pérdida promedio | ${f(m.avgLoss, " USD")} |
| Max drawdown (cierres diarios) | ${f(m.maxDrawdown, "%")} |
| Retorno total | ${f(m.ret, "%")} |
| Retorno SPY | ${f(m.spyRet, "%")} |
${m.closed < 100 ? `\n> Muestra de ${m.closed} trades: insuficiente para concluir que la estrategia funciona.\n` : ""}
Dinero simulado. No es asesoramiento financiero.
`;
writeFileSync(new URL("../RESULTS.md", import.meta.url), md);
console.log(md);
