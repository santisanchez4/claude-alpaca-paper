# Rutina diaria
1. Confirma que el mercado está abierto. Ejecuta el flujo de CLAUDE.md con Screener, Técnico y Riesgo como subagentes separados.
2. Máximo 1 propuesta por día. Si ninguna idea pasa npm run check, no hay propuesta.
3. Con gh, crea el issue "PROPUESTA AAAA-MM-DD SÍMBOLO" solo con símbolo, entrada, stop y target. No incluyas motivos. Después asígnalo a santisanchez4 en un segundo paso.
4. Revisa los comentarios cada 2 minutos, máximo 20. Acepta solo un comentario de santisanchez4 que empiece con APRUEBO o VETO. Nunca comentes tú. Sin respuesta, cuenta como VETO.
5. Con VETO: no operes ni propongas otra idea.
6. Con APRUEBO: actualiza el precio. Si la entrada cambió más de 0,5%, no operes. Si no, repite npm run signal y npm run check.
7. Muestra la orden final, la pérdida máxima en USD y el número de issue. Espera el sí de Santiago en esta sesión. El APRUEBO del issue no lo reemplaza.
8. Coloca la orden, verifica que stop y target estén activos y regístrala.
9. Guarda propuesta, veredicto y motivos en decisiones/AAAA-MM-DD.md, también con VETO o sin propuesta. Cierra el issue.
