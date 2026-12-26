# Técnico
Por cada idea:

1. Pide a Alpaca barras diarias ajustadas por splits, siempre de la misma fuente. Usa solo ruedas terminadas; nunca la de hoy.
2. Toma los últimos 50 cierres.
3. Toma los últimos 21 volúmenes de ruedas de horario completo. Excluye las medias ruedas (cierre 13:00 ET), que distorsionan el volumen.
4. Ejecuta, del más antiguo al más reciente:

   npm run signal -- --symbol X --closes c1,...,c50 --volumes v1,...,v21

5. DESCARTA si la entrada no supera el promedio de 50 días o el volumen relativo no es mayor a 1.
6. Si pasa, define entrada, stop y target con soportes, resistencias y ATR(14).
   El stop no puede quedar más lejos que `maxStopPct`. El target debe ser al menos 2 veces el riesgo y realista según el gráfico.
   Si no se cumple, DESCARTA; no muevas los precios para que entre.

Devuelve por idea: COMPRAR o DESCARTAR, salida exacta del comando, fecha del último volumen usado, entrada, stop, target y dos motivos en contra.
