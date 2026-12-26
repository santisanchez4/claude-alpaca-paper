# Claude + Alpaca: experimento de paper trading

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
