# Explore — tablero

Relevamiento de 2026-12-17. Origen: análisis de datos de prod hecho con Mili en la misma sesión (sanidad de datos, ingresos jul-dic, gastos por rubro, prorrateo de fijos, proyección ene-feb, tasación). Mili pidió un **tablero del negocio global, no por casa**, aprobó el boceto y los indicadores ("Metele").

## Lo que entendí del dominio

**Sin equivalente en el bot.** Es una vista de solo lectura puramente web.

### Datos (Supabase, tablas ya existentes — no hace falta migración)
- `reservas`: `fecha_entrada`/`fecha_salida` (DD/MM/YYYY), `cantidad_noches`, `monto_total_usd`, `saldo_usd`, `estado_reserva` (tentativa/confirmada/cancelada), `casa` ("Casa 1".."Casa 5" en prod, aunque `types.ts` comenta '1' a '5' — usar `casaId()` de `lib/calendar.ts` o no depender de la casa).
- `ingresos`: `fecha`, `monto_usd`, `id_reserva`, `tipo_movimiento` (adelanto/saldo/directo), `resolucion_cancelacion` (comision/caja_chica/null).
- `gastos`: `fecha`, `monto_usd`, `categoria` (ver `CategoriaGasto` + `CATEGORIA_GASTO_LABEL` en `types.ts`). **No tienen casa** → todo el tablero es global, lo cual coincide con lo pedido.
- Corte de contabilidad: `INICIO_CONTABILIDAD = '2026-07-01'` en `lib/cuentaPaola.ts` → reusar como inicio del tablero (lo migrado antes no tiene reservas ni casas confiables).

### Patrones reutilizables
- Endpoints de lectura con admin client: `src/app/api/gastos-data/route.ts`, `ingresos-data/route.ts` (mismo patrón para `/api/tablero-data`, o un server component que lea directo).
- Fechas: `lib/dates.ts` (`toISO`, `mesLabel`, `calcularNoches`, `hoyISO`, `esTerminada`).
- Navegación: `components/layout/NavTabs.tsx` (agregar tab "Tablero").
- UI: `components/ui/*` (button, select, mes-picker), Tailwind 4, lucide-react.
- Auth: el middleware ya protege todas las rutas (`lib/supabase/middleware.ts`).
- **No hay librería de gráficos instalada.** Por ponytail: gráficos con SVG/CSS simple (barras, línea), sin dependencia nueva.

### Indicadores acordados con Mili
1. Facturado (devengado **por noche**: una estadía que cruza meses se reparte por noche) — número principal.
2. Cobrado (ingresos por fecha de pago) — al lado.
3. Gastos (por fecha).
4. Resultado = facturado − gastos; margen %.
5. Ocupación = noches ocupadas / noches disponibles.
6. Tarifa promedio por noche ocupada.
7. Ingreso por noche disponible.
8. Estadía mediana (noches).
9. Gasto fijo mensual: expensas, luz, gas, internet, jardinero, marketing, impuestos, mantenimiento, otro.
10. Gasto fijo por noche ocupada.
11. Costo por estadía típica = fijo/noche × estadía mediana + variable por estadía (variables: limpieza, lavandería, comisión).
12. Ocupación de equilibrio = fijos / (tarifa − variable por noche) / noches disponibles.
13. Reservado a futuro: noches y USD confirmados próximos 30/60/90 días.
14. Avance de meta: resultado mensual vs meta (USD 1.500 limpios por casa por mes).
15. Por cobrar: saldos de estadías terminadas (deuda) vs futuras.
16. Alertas de datos: gastos posiblemente duplicados (misma fecha+monto+categoría, o mismo monto y categoría recurrente dos veces en un mes), meses sin gastos recurrentes (expensas/internet), adelantos en reservas canceladas sin `resolucion_cancelacion`.

Gráficos: barras facturado vs gastos + línea de resultado por mes; ocupación por mes con línea de equilibrio; gastos por rubro apilados (fijos/variables).

### Decisiones ya tomadas en la sesión
- **Alquiler largo (Osses, reserva 57: 01/11/2026–28/02/2027, USD 6.000)**: va como línea aparte ("alquiler largo"), su facturación se devenga por noche igual, pero **se excluye de ocupación, tarifa, estadía mediana** y su casa no cuenta como disponible mientras dura.
- Facturado es el número principal; cobrado al lado.
- Tentativas y canceladas no suman al facturado.
- Arranca en julio 2026.
- Gastos fijos se toman tal cual están cargados (no se corrigen duplicados en el tablero; se marcan como alerta).

### Números de referencia (prod al 17/12/2026) para validar la implementación
- Jul–dic, confirmadas: 45 estadías cortas, 159 noches, mediana 3 noches, ocupación ~17% (sin casa 5 durante Osses). Gastos jul–dic ~USD 20.230, fijos ~USD 16.439. Facturado por entrada (no por noche) USD 30.999 + Osses prorrateado 3.076. Con devengado por noche los meses cambian un poco (estadías 30/12–03/01 se reparten).

## Flujo actual del bot
Sin equivalente en el bot.

## Gaps o ambigüedades
- **Cómo identificar el "alquiler largo" sin hardcodear la reserva 57.** Propuesta: regla `cantidad_noches >= 28` → alquiler largo.
- **Meta global**: 1.500 por casa × casas de alquiler corto (4 mientras dure Osses) = USD 6.000/mes limpios, o × 5 casas.
- `types.ts` documenta `casa` como '1'..'5' pero prod guarda "Casa N"; bloqueos guardan '3'. El tablero solo necesita contar casas (5), no depende de esto.
- Comisión: hasta jun se cargaba mensual; desde nov por reserva (gasto con `id_reserva`). El tablero la toma como gasto variable por fecha, sin recalcular.
- Bloqueos (`bloqueos`) — ¿restan noches disponibles? Propuesta: no (son pocos y algunos son reservas compensatorias).

## Preguntas para Mili
1. ¿El alquiler largo se detecta por regla (estadías de 28 noches o más) en vez de marcar la reserva de Osses a mano?
2. ¿La meta es USD 1.500 limpios × casas de alquiler corto (hoy 4 → USD 6.000/mes), o × 5 casas?

Respuestas de Mili (2026-12-17):
1. Sí: alquiler largo = estadía de **28 noches o más** (regla, sin hardcodear la reserva 57).
2. Meta = **USD 1.500 limpios por casa, sin importar si es alquiler corto o largo** → 5 casas = **USD 7.500/mes** de resultado global.
