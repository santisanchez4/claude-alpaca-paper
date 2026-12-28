# Cierre del piloto de acciones

**Funcionó del 26 al 28 de diciembre de 2026, con dinero simulado. Operaciones: 0.** El código quedó guardado en la etiqueta `piloto-v1`.

## Qué era
Claude analizaba 8 símbolos una vez por día, Grok podía vetar cada compra y el código controlaba el riesgo.

## Qué funcionó
- El 28/12 arrancó solo a las 12:00, analizó y publicó su decisión en 3 minutos.
- Claude y Grok se comunicaron por issues de GitHub sin intervención humana (prueba del issue #1).
- La auditoría de Grok encontró 6 problemas reales en el código, y se corrigieron o redujeron.

## Por qué lo cerramos
Probamos la regla con datos históricos, sin las decisiones de Claude ni de Grok, en 5 de las 8 empresas y desde 2017:

| | Retorno anual | Peor caída |
|---|---|---|
| Nuestra regla | 5,3% | 8% |
| Comprar y mantener esas empresas | 33,3% | 47% |

Pasaba casi todo el tiempo en dólares. Además, no encontramos evidencia de que una IA elija entradas mejor que una regla fija.

Lo cerramos por esa prueba, no por el resultado de un solo día, que no permite concluir nada.

## Qué sigue
[`crypto/`](crypto/): una regla fija en BTC y ETH, sin IA en las decisiones.
