# AV-3 · Transformación y comercialización avícola

AV-3 estructura la salida comercial de pollo preparado bajo una marca gastronómica independiente y evalúa la venta de cortes frescos como expansión. El suministro inicial se modela con compra externa. AV-2 puede abastecer una fase posterior si entrega la misma especificación, volumen y costo comparable en recepción.

## Información del proyecto

- [Estado y decisiones de esta fase](PROJECT_STATE.md).
- [Mercado, proveedores y evidencia](docs/01_mercado_y_evidencias.md).
- [Producto, operación, fichas y escalamiento](docs/02_producto_operacion_y_escala.md).
- [Modelo, financiación y criterios de cálculo](docs/03_modelo_y_financiacion.md).
- [Identidad visual y recursos de la presentación](docs/04_identidad_y_recursos.md).

Las dos páginas usan la misma versión de fuentes, supuestos, presupuesto y motor numérico. La presentación toma los escenarios predefinidos. El simulador permite modificarlos localmente y probar condiciones de deuda.

## Entrega local

La carpeta `privado/` está excluida de Git. Contiene `dossier.json`, los dos HTML originales en `originales/` y los dos HTML vigentes en `entrega/`. Los HTML vigentes llevan datos privados incrustados y funcionan sin conexión. Los enlaces internos entre ambos funcionan cuando están en la misma carpeta. Las referencias externas se abren con conexión.

Desde esta carpeta, ejecuta `node build.cjs` para regenerar la entrega o `node --test tests/motor.test.cjs` para verificar los cálculos. El dossier debe aportar `applicant`, `lender`, `supplier` (precio mínimo, máximo, peso y presentación), `financing` (capital productivo y componente personal) y `budget` (concepto, monto y si se desembolsa al inicio).

## Organización del código

`data/publico.cjs` contiene referencias externas y supuestos de simulación. `src/motor.js` calcula masa, costos y caja. `src/presentacion.html` y `src/modelo.html` tienen sus propios scripts de interfaz y usan `src/comun.css`. La compilación inserta esos recursos, los datos y las imágenes directamente en los archivos de entrega. Una modificación de cifras debe reconstruir las dos páginas.
