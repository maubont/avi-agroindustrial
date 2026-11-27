# Estado de AV-3

**Corte de trabajo** 24 de noviembre de 2026 · AV3-2026-11-24.3

## Entrega para revisión

- Presentación de financiación y simulador interactivo compilados desde una base común. Los originales recuperados se conservan localmente en `privado/originales/`.
- Mercado de Cúcuta contrastado con DANE–SIPSA y cartas locales. Las proyecciones se basan en hipótesis editables. El rendimiento inicial usa una conversión de la tabla seca de Aviagen a base canal.
- Sin ensayo de despiece disponible. Faltan rendimiento propio, costeo de recetas, capacidad y merma observadas, validación de ventas, cotización de abastecimiento, cotizaciones de equipos y condiciones de financiación.
- Carta de arranque definida con compra externa bajo la marca **Papafarra** (`+57 322 746 2629`): vasos Clásica (\$10.000 / \$15.000 / \$22.000) y Broaster (\$12.000 / \$16.000 / \$24.000), pollo broaster (1/4 \$16.000, 1/2 \$30.000, entero \$58.000) y alitas en cuatro salsas (6 \$18.000, 12 \$34.000, 24 \$68.000). Los escenarios del simulador conservan la configuración preliminar mientras se costean estos formatos de venta.

## Decisiones registradas

| Fecha | Decisión | Fuente o motivo |
|---|---|---|
| 2026-11-24 | Preparar la propuesta antes del ensayo propio. | Contexto del segundo hilo transferido por el responsable. |
| 2026-11-24 | Modelar el suministro inicial por compra externa de canal entera sin vísceras. | Presentación informada por el responsable. El precio y peso de trabajo quedan pendientes de cotización. |
| 2026-11-24 | Usar la cocina por encargo como primera etapa. Evaluar el expendio crudo y el suministro de AV-2 con evidencia comercial, operativa y sanitaria. | Alcance del lanzamiento y costos de inversión. |
| 2026-11-24 | Hacer visible la presión de caja del escenario conservador y dejar sin precargar las condiciones de la deuda. | Prudencia ante ventas aún sin medición y términos pendientes. |
| 2026-11-24 | Lanzar vasos Clásica y Broaster, pollo broaster (1/4 \$16.000, 1/2 \$30.000, entero \$58.000) y alitas (6 \$18.000, 12 \$34.000, 24 \$68.000) con cuatro salsas bajo la marca Papafarra (`+57 322 746 2629`). Diseñar una tercera receta solo en presentación familiar. | Menú y precios comerciales confirmados por el responsable; pendiente el costeo por receta y el pesaje de lote en cocina. |
| 2026-11-24 | Evaluar lotes propios de 300 aves cada 15 días en una fase posterior. | Integración sujeta a demanda de cocina, venta de pechuga, capacidad de granja y caja. |

## Próximas verificaciones

1. Conciliar la propuesta de inversión con inventario de equipos, cotizaciones, gasto inicial y reserva mínima.
2. Confirmar con el proveedor la ficha de canal, disponibilidad, recogida y cadena de frío. Confirmar con la autoridad local el alcance de la cocina piloto.
3. Definir estructura del préstamo, tasa, plazo, gracia y fuente de pago de cada componente cuando se negocie.
4. Después de la decisión de financiación, registrar por lote despiece, cocción, consumos, fijos y pedidos pagados. Actualizar la línea base y decidir el volumen siguiente.
5. Regenerar la imagen de portafolio con papas y vaso de cola desde el manifiesto de Papafarra (`sites/papafarra/agent/scripts/assets-manifest.json`, entrada `av3-menu`) y reconstruir ambos HTML con `node build.cjs`.
