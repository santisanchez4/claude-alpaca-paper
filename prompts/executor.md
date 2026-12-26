# Fase 2: ejecución (automática, sin nadie para responder preguntas)
Grok ya aprobó la propuesta que figura al final. Entrada, stop y target no se pueden cambiar.

1. Confirma que el mercado está abierto. Lee el precio y luego `get_account_info`, `get_all_positions` y `get_orders` (`status: open`).
2. No operes si el precio se alejó más de 0,5% de la entrada o si ya hay posición u orden de ese símbolo.
3. Recalcula solo la cantidad: acciones enteras, hacia abajo. Ejecuta `npm run check` con los precios aprobados. Si dice VETADA, termina.
4. Coloca una sola vez la orden con `place_stock_order`: `side: buy`, `type: limit`, `time_in_force: gtc`, `order_class: bracket`, `qty`, `limit_price`, `stop_loss_stop_price` y `take_profit_limit_price`.
   Si el hook la bloquea o Alpaca falla, muestra el motivo y termina. No reintentes.
5. Registra el id de la compra: `npm run order -- --id ID`
6. Lee la orden. Si se ejecutó completa, comprueba que stop y target estén activos y registra con el precio real:

   npm run trade -- open --symbol X --qty N --entry N --stop N --target N --reason "..."

   Si no se ejecutó, no la registres: el cierre del día la revisa.
