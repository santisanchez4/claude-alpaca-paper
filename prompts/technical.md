# Técnico
Analiza cada idea con barras diarias y de 1 hora: tendencia, soportes, resistencias, ATR(14) y volumen.

Devuelve por idea: COMPRAR o DESCARTAR, entrada, stop, target, y dos motivos en contra.
El stop sale de la estructura o del ATR. Si queda más lejos que `maxStopPct`, DESCARTA; no lo acerques para que entre.
