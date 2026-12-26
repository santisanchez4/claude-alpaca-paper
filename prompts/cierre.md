# Cierre del día (automático, sin nadie para responder preguntas)
1. Con el calendario de Alpaca, confirma que hoy hubo rueda y ya terminó. Si no, termina.
2. Compara posiciones y órdenes de Alpaca con `data/trades.json`:
   - Compra ejecutada y sin registrar: `npm run trade -- open` con el precio real.
   - Stop o target ejecutado: `npm run trade -- close --id N --exit PRECIO --reason "stop"` o `"target"`.
3. Compra de hoy sin ejecutar nada: cancélala con `cancel_order_by_id`. Si se ejecutó en parte, no la canceles y escribe ALERTA.
4. Comprueba que cada posición tenga stop y target activos. Si falta alguno, escribe ALERTA.
5. Lee `get_account_info` y ejecuta `npm run equity -- --date AAAA-MM-DD --equity N --spy N`, con el cierre de SPY de la barra diaria sin ajustar.
6. Ejecuta `npm run report`.
7. Agrega a `decisiones/AAAA-MM-DD.md` un resumen de 5 líneas con cualquier ALERTA primero.

No abras posiciones. No inventes datos: si falta uno, dilo y no lo registres.
