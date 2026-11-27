# Modelo de operación, caja y financiación

## Base económica

Los escenarios son ejercicios de prefactibilidad. Los precios gastronómicos, costos variables por receta, fijos, merma, días de recaudo, comisiones, reservas, capacidad y demanda se ingresan como hipótesis. Las referencias de precios y rendimiento están documentadas en [Mercado y evidencias](01_mercado_y_evidencias.md). La participación de plataformas, el aporte del responsable, el gasto laboral y las cargas fiscales requieren cotización o validación según canal. Incluye todos los costos de operación en las entradas correspondientes antes de usar la herramienta como presupuesto.

1. **Compra por lote.** Aves por mes × (peso de canal × precio por kg + recogida y frío por ave + despiece por ave). El modelo conserva las compras previstas en cada escenario aunque falte demanda para algunos cortes.
2. **Balance de masa.** Canal recibida = cortes modelados + residuo. Cada corte = kg destinados a cocina antes de cocción + kg de venta cruda + kg sin salida prevista. Las recetas consumen gramos crudos por porción. El algoritmo reduce la mezcla completa en proporción a la restricción de corte o cocina y redondea porciones hacia abajo. La venta cruda usa un porcentaje del remanente con precio positivo y parte en cero.
3. **Costeo.** Se reparte el costo conjunto del lote sobre los kg de cortes utilizables. El costo unitario de cada receta usa esa asignación más sus otros variables y el cargo comercial. El resultado mensual carga **toda** la compra, incluidos los cortes sin salida. El modelo muestra el costo asignado al remanente y evita acreditarlo como ingreso o activo. El residuo incluye huesos, piel y recortes sin monetización en esta revisión.
4. **Punto de equilibrio.** Gastos fijos ÷ contribución por porción ÷ días operados, bajo la mezcla y aprovechamiento seleccionados. Se omite el indicador si faltan ventas, días o contribución positiva. Al variar la mezcla, el volumen de compra o la capacidad, debe recalcularse.

## Caja

El mes 0 incorpora el capital productivo y los desembolsos de arranque. Los sobres de compras y reservas quedan inicialmente en caja. Las compras y los gastos recurrentes se descuentan en los meses planificados para evitar contarlos dos veces. Cada mes permite gestionar por separado la compra de aves, la demanda y el lanzamiento de productos. Los gastos fijos se cargan desde el primer mes.

El capital de trabajo neto se aproxima con cuentas por cobrar, según los días medios de recaudo, menos cuentas por pagar del proveedor, según su plazo. El modelo mensual carga el costo de inventario comprado y carece de arrastre o valoración de remanentes. La reserva fiscal es un porcentaje editable de ventas para simular liquidez. El cálculo es un flujo gerencial antes de definir el régimen tributario. La proyección no reemplaza un presupuesto semanal de compras y cobros.

## Crédito

Los términos arrancan pendientes. La simulación permite tasa efectiva anual, plazo y gracia a capital con pago mensual de intereses. Si se modela una obligación combinada, el aporte personal mensual reduce el servicio que recae en AV-3. El monto para uso personal permanece fuera de la caja del negocio. El aporte personal por defecto es cero hasta que exista una fuente documentada.

La **cuota mensual máxima al piso de caja** busca un pago constante que conserve la reserva en cada cierre de los primeros doce meses. Puede usar parte de la caja productiva de arranque, por lo que conviene leerla junto con el flujo mensual estabilizado antes de capital de trabajo. El cálculo del servicio de deuda abarca el plazo ingresado. La proyección operativa abarca doce meses y la cobertura posterior requiere extenderla.

La decisión de aumentar capacidad requiere contribución sostenida, ventas y tiempos propios, capacidad sanitaria y operativa, y caja suficiente con el escenario de menor demanda. [Plan operativo](02_producto_operacion_y_escala.md)
