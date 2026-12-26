# Fase 1: análisis (automática, sin nadie para responder preguntas)
1. Si no tienes las herramientas de `alpaca-paper` o el mercado está cerrado, dilo y termina.
2. Ejecuta Screener, Técnico y Riesgo como subagentes separados, en primer plano, según `prompts/`.
3. Elige como máximo 1 idea. Si ninguna cumple, termina sin propuesta. No aflojes precios ni reglas para que pase.
4. Guarda en `decisiones/AAAA-MM-DD.md`: ideas descartadas con su motivo y, si hay, la elegida con los motivos a favor y en contra.
5. Como ÚLTIMO comando, ejecuta `npm run check` para la idea elegida, justo después de volver a leer `get_account_info`, `get_all_positions` y `get_orders` (`status: open`). Debe decir APROBADA.

No coloques órdenes. Un programa leerá esa aprobación, publicará la propuesta y esperará a Grok.
