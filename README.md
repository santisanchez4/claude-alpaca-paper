# Trading automático construido con Claude y Grok

Experimento público con **dinero simulado** en Alpaca Paper. Publicamos todo, gane o pierda.

| Etapa | Estado |
|---|---|
| [BTC y ETH, momentum de 21 días](crypto/) | **Activa.** Regla fija, una ejecución diaria en GitHub Actions |
| [Piloto de acciones](CIERRE-PILOTO.md) | Cerrado el 28/12/2026, sin operaciones. Código en la etiqueta `piloto-v1` |

No es asesoramiento financiero. Quien lo replique lo hace bajo su responsabilidad.

---

# Archivo: piloto de acciones

Cuatro agentes (Screener, Técnico, Riesgo, Executor) proponen y colocan operaciones con **dinero simulado**.
Claude analiza, Grok aprueba o veta en un issue y el código comprueba las dos cosas antes de comprar.

## Uso
Requiere Node 22.18 o superior y Claude Code.

    npm test
    claude

Dentro de Claude Code: `/mcp` → `alpaca-paper` → Authenticate.

## Modo automático (Windows)

    npm run auto -- prueba     comprueba conexiones, sin operar
    npm run programar          programa 12:00 y 18:15, de lunes a viernes
    npm run programar -- -Quitar

Crear un archivo `PAUSA` en la raíz frena las compras. El stop y el target ya colocados siguen activos en Alpaca.

## Límites
Ver `config/rules.json`: 10% por posición, stop de hasta 3%, 5 posiciones, -2% diario.

Entrada: precio sobre el promedio de 50 días, volumen mayor al promedio de 20 días y ganancia objetivo de al menos 2 veces el riesgo.

## Qué no demuestra
Una semana tiene muy pocos trades para probar una ventaja, y paper trading no reproduce todos los costos reales.

Resultados en `RESULTS.md`. No es asesoramiento financiero.
