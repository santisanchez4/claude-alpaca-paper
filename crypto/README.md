# BTC y ETH: momentum de 21 días

**Dinero simulado.**

Experimento público y automático en Alpaca Paper. Dos IA, Claude y Grok, ayudaron a investigarlo, construirlo y auditarlo. **Las decisiones las toma una regla fija, no una IA.**

## La regla
1. El capital se divide en 7 partes. Cada día se revisa una, así que cada parte se revisa una vez por semana.
2. En cada parte, la mitad es para BTC y la mitad para ETH.
3. Si la moneda cerró más alta que hace 21 días, se mantiene. Si no, esa mitad queda en dólares.
4. El día cierra a las 00:00 UTC. Solo compras, sin apalancamiento.

Los números están en `rules.json` y no se cambian durante la prueba.

## Qué esperamos, según la historia
Del 1/1/2019 al 23/5/2026, con 0,30% de costo por operación:

| | Retorno anual | Peor caída |
|---|---|---|
| Comprar y mantener 50/50 | 48,3% | 77% |
| Esta regla | 44,7% | 49% |

No ganó más que mantener: cayó menos. Puede perder casi la mitad del capital, y desde 2022 el margen es chico: con el doble de costos casi no gana nada. El pasado no garantiza el futuro.

## Cuándo la descartamos
Después de 12 meses, si su Sharpe es peor que el de mantener y no redujo la peor caída al menos 30%.

## Cómo funciona
GitHub Actions lo ejecuta una vez por día. Los resultados están en `RESULTADOS.md`, y cada operación, en `data/trades.csv`.
Alpaca Paper no refleja todos los costos, así que el registro descuenta 0,30% por operación por su cuenta.
Para frenarlo, crea un archivo llamado `PAUSA` en la carpeta `crypto`. No vende lo que ya tiene.

No es asesoramiento financiero. Quien lo replique lo hace bajo su responsabilidad.
