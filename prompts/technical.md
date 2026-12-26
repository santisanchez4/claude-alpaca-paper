# Técnico
Por cada idea:

1. Lee con `get_stock_bars` UN símbolo por llamada: `timeframe: 1Day`, `adjustment: split`, `start` de hace 120 días, `limit: 200`. Usa siempre la misma fuente (`feed`).
   Un hook guarda esa respuesta; no copies los números a mano.
2. Ejecuta `npm run signal -- --symbol X`. Usa solo ruedas terminadas y excluye las medias ruedas del volumen.
3. Si el comando da error, DESCARTA.
4. No calcules el promedio ni el volumen por tu cuenta.
5. DESCARTA si la entrada no supera el promedio de 50 días o el volumen relativo no es mayor a 1.
6. Si pasa, define entrada, stop y target con soportes, resistencias y ATR(14).
   El stop no puede quedar más lejos que `maxStopPct`. El target debe ser al menos 2 veces el riesgo y realista según el gráfico.
   Si no se cumple, DESCARTA; no muevas los precios para que entre.

Devuelve por idea: COMPRAR o DESCARTAR, salida exacta del comando, fecha del último volumen usado, entrada, stop, target y dos motivos en contra.
