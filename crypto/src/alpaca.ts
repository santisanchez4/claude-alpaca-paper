import type { Prices, Trade } from "./strategy.ts";
// Direcciones fijas: este programa solo puede operar en la cuenta PAPER.
const TRADE = process.env.TEST_URL ?? "https://paper-api.alpaca.markets";
const DATA = process.env.TEST_URL ?? "https://data.alpaca.markets";
const headers = () => ({ "APCA-API-KEY-ID": process.env.ALPACA_KEY ?? "", "APCA-API-SECRET-KEY": process.env.ALPACA_SECRET ?? "", "Content-Type": "application/json" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(url: string, init: RequestInit = {}, ok404 = false) {
  for (let i = 0; ; i++) {
    let r: Response | null = null;
    try { r = await fetch(url, { ...init, headers: headers(), signal: AbortSignal.timeout(20000) }); } catch (e) { if (i >= 3 || init.method) throw e; }
    if (r?.ok) return r.status === 204 ? null : r.json();
    if (r?.status === 404 && ok404) return null;
    // Un POST nunca se repite a ciegas: la próxima ejecución lo busca por su id.
    if (r && (init.method || i >= 3 || (r.status < 500 && r.status !== 429))) throw new Error(`Alpaca ${r.status}: ${(await r.text()).slice(0, 200)}`);
    await sleep(2000 * (i + 1));
  }
}

export type Order = { id: string; status: string; side: "buy" | "sell"; filled_qty: string; filled_avg_price: string | null };
const DONE = ["filled", "canceled", "expired", "rejected"];

export const account = async () => {
  const a = await call(`${TRADE}/v2/account`);
  // Alpaca valida las compras de cripto contra non_marginable_buying_power, sin margen.
  const cash = Math.min(Number(a.cash), Number(a.non_marginable_buying_power));
  if (!Number.isFinite(cash)) throw new Error("Alpaca no informó el efectivo de la cuenta");
  return { equity: Number(a.equity), cash, blocked: Boolean(a.trading_blocked || a.account_blocked), crypto: a.crypto_status as string };
};
export const positions = async (): Promise<Record<string, number>> =>
  Object.fromEntries((await call(`${TRADE}/v2/positions`)).map((p: { symbol: string; qty: string }) => [p.symbol.replace("/", ""), Number(p.qty)]));
export const asset = async (s: string) => {
  const a = await call(`${TRADE}/v2/assets/${encodeURIComponent(s)}`);
  return { tradable: a.tradable as boolean, min: Number(a.min_order_size), step: a.min_trade_increment as string };
};

/** Cierre de las 00:00 UTC al terminar `day`: última barra horaria del día, de las últimas 6 horas. */
export async function closes(symbols: string[], day: string): Promise<Prices> {
  const q = new URLSearchParams({ symbols: symbols.join(","), timeframe: "1Hour", start: `${day}T18:00:00Z`, end: `${day}T23:59:59Z`, limit: "1000" });
  const { bars } = await call(`${DATA}/v1beta3/crypto/us/bars?${q}`);
  return Object.fromEntries(symbols.map((s) => {
    const c = Number(bars?.[s]?.at(-1)?.c);
    if (!(c > 0)) throw new Error(`Sin precio de ${s} para ${day}`);
    return [s, c];
  }));
}

export const findOrder = (clientId: string): Promise<Order | null> =>
  call(`${TRADE}/v2/orders:by_client_order_id?client_order_id=${encodeURIComponent(clientId)}`, {}, true);

/** Envía una orden a mercado, o recupera la ya enviada con el mismo id. Compra por dólares (usd) y vende por cantidad. */
export async function execute(clientId: string, t: Trade, usd: number, existing: Order | null): Promise<Order> {
  const size = t.side === "buy" ? { notional: usd.toFixed(2) } : { qty: String(t.qty) };
  let o: Order = existing ?? await call(`${TRADE}/v2/orders`, { method: "POST", body: JSON.stringify({
    symbol: t.symbol, side: t.side, ...size, type: "market", time_in_force: "gtc", client_order_id: clientId }) });
  const wait = Number(process.env.TEST_WAIT ?? 2000);
  for (let i = 0; i < 30 && !DONE.includes(o.status); i++) { await sleep(wait); o = await call(`${TRADE}/v2/orders/${o.id}`); }
  if (!DONE.includes(o.status)) {
    try { await call(`${TRADE}/v2/orders/${o.id}`, { method: "DELETE" }); } catch { /* pudo ejecutarse justo antes */ }
    for (let i = 0; i < 10 && !DONE.includes(o.status); i++) { await sleep(wait); o = await call(`${TRADE}/v2/orders/${o.id}`); }
  }
  if (!DONE.includes(o.status)) throw new Error(`La orden ${clientId} sigue en estado ${o.status}`);
  return o;
}
