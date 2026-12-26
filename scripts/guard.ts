import type { Order, Rules } from "./lib.ts";

export type Approval = { order: Order; approvedAt: string };
type Input = Record<string, unknown>;

export const APPROVAL_MINUTES = 10;
const ALLOWED = new Set(["symbol", "side", "qty", "type", "time_in_force", "limit_price", "order_class",
  "take_profit_limit_price", "stop_loss_stop_price", "extended_hours", "client_order_id"]);

/** Compara la orden real que va a Alpaca con la última aprobación. Lista vacía = puede seguir. */
export function guardOrder(i: Input, a: Approval | null, rules: Rules, now: number,
  check: (o: Order, r: Rules) => string[]): string[] {
  if (!a) return ["No hay aprobación vigente: ejecuta npm run check"];
  const v: string[] = [];
  const age = (now - Date.parse(a.approvedAt)) / 60000;
  if (!(age >= 0 && age <= APPROVAL_MINUTES)) v.push(`La aprobación venció (dura ${APPROVAL_MINUTES} minutos)`);

  for (const [k, val] of Object.entries(i))
    if (val !== null && val !== undefined && !ALLOWED.has(k)) v.push(`Parámetro no permitido: ${k}`);
  const must = (k: string, want: string) => { if (i[k] !== want) v.push(`${k} debe ser "${want}"`); };
  must("side", "buy");
  must("type", "limit");
  must("order_class", "bracket");
  must("time_in_force", "gtc"); // con "day", stop y target vencen al cierre
  if (i.extended_hours) v.push("extended_hours no está permitido");

  if (i.symbol !== a.order.symbol) v.push(`Símbolo distinto al aprobado (${a.order.symbol})`);
  const same = (k: string, want: number) => {
    if (i[k] === null || i[k] === undefined || Number(i[k]) !== want) v.push(`${k} distinto al aprobado (${want})`);
  };
  same("qty", a.order.qty);
  same("limit_price", a.order.entry);
  same("stop_loss_stop_price", a.order.stop);
  same("take_profit_limit_price", a.order.target);
  return [...v, ...check(a.order, rules)];
}
