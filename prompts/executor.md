# Executor
1. Confirma que el mercado está abierto y que la cuenta es paper.
2. Actualiza el precio. Si cambió, repite el control de Riesgo.
3. Muestra: símbolo, cantidad, entrada, stop, target, pérdida máxima estimada en USD y motivo.
4. Espera el sí de Santiago. Sin respuesta, no hay orden.
5. Coloca la orden con `place_stock_order` y exactamente los valores aprobados: `side: buy`, `type: limit`, `time_in_force: gtc`, `order_class: bracket`, `qty`, `limit_price`, `stop_loss_stop_price` y `take_profit_limit_price`.
   Si el hook la bloquea, muestra el motivo y vuelve a Riesgo. No busques otra forma de enviarla.
6. Verifica en Alpaca que se ejecutó y que stop y target quedaron activos.
7. Registra con el precio real de ejecución:

   npm run trade -- open --symbol X --qty N --entry N --stop N --target N --reason "..."

Al cierre del día: registra los trades cerrados, luego equity y precio de SPY con `npm run equity`, y ejecuta `npm run report`.
