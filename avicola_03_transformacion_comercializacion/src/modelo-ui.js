'use strict';

(() => {
  const data = window.AV3_DATA;
  const engine = window.AV3_ENGINE;
  const get = id => document.getElementById(id);
  const currency = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });
  const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
  const whole = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const format = (formatter, value) => Number.isFinite(value) ? formatter.format(value) : '—';
  const money = value => format(currency, value);
  const number = value => format(decimal, value);
  const count = value => format(whole, value);
  const percent = value => Number.isFinite(value) ? number(value) + ' %' : '—';

  if (!data || !engine) {
    const issues = get('issues');
    issues.textContent = 'No se pudo cargar la base de cifras del simulador.';
    issues.hidden = false;
    return;
  }

  const operationFields = [
    { key: 'purchasePrice', label: 'Canal entera (COP/kg)', min: 0, max: 10000000 },
    { key: 'weight', label: 'Peso por ave (kg)', min: 0.001, max: 100 },
    { key: 'birds', label: 'Aves en mes estabilizado', min: 0, max: 1000000, step: 1 },
    { key: 'pickupCost', label: 'Recogida por ave (COP)', min: 0, max: 10000000 },
    { key: 'cutCost', label: 'Despiece por ave (COP)', min: 0, max: 10000000 },
    { key: 'days', label: 'Días de operación al mes', min: 0, max: 31, step: 1 },
    { key: 'capacity', label: 'Capacidad diaria (porciones)', min: 0, max: 1000000, step: 1 },
    { key: 'fixed', label: 'Gastos fijos al mes (COP)', min: 0, max: 1000000000 },
    { key: 'fee', label: 'Comisión efectiva (%)', min: 0, max: 100 },
  ];
  const cashFields = [
    { key: 'cashFloor', label: 'Piso de caja (COP)', min: 0, max: 1000000000 },
    { key: 'collectionDays', label: 'Días para cobrar', min: 0, max: 30 },
    { key: 'supplierDays', label: 'Días para pagar al proveedor', min: 0, max: 30 },
    { key: 'tax', label: 'Reserva sobre ingresos (%)', min: 0, max: 100 },
  ];
  const rawField = { key: 'rawRate', label: 'Venta en crudo del sobrante (%)', min: 0, max: 100 };
  const loanFields = [
    { key: 'annualRate', label: 'Tasa efectiva anual (%)', min: 0, max: 200, optional: true },
    { key: 'term', label: 'Plazo total (meses)', min: 1, max: 120, step: 1, optional: true },
    { key: 'grace', label: 'Gracia a capital (meses)', min: 0, max: 119, step: 1 },
    { key: 'personalMonthly', label: 'Aporte personal mensual (COP)', min: 0, max: 1000000000 },
  ];
  const loan = { scope: 'business', annualRate: null, term: null, grace: 0, personalMonthly: 0 };
  const inputs = new Map();
  const scenarioButtons = new Map();
  let scenarioId = (data.scenarios.find(scenario => scenario.id === 'base') ?? data.scenarios[0]).id;
  let adjusted = false;

  function element(tag, label, className) {
    const node = document.createElement(tag);
    if (label !== undefined) node.textContent = label;
    if (className) node.className = className;
    return node;
  }

  function appendRow(body, label, values, className) {
    const row = element('tr', undefined, className);
    const heading = element('th', label);
    heading.scope = 'row';
    row.append(heading);
    for (const value of values) row.append(element('td', value));
    body.append(row);
    return row;
  }

  function clear(id) {
    const node = get(id);
    node.replaceChildren();
    return node;
  }

  function addNumber(id, config, value) {
    const input = element('input');
    input.id = id;
    input.type = 'number';
    input.inputMode = config.step === 1 ? 'numeric' : 'decimal';
    input.min = String(config.min);
    input.max = String(config.max);
    input.step = config.step ?? 'any';
    input.value = Number.isFinite(value) ? String(value) : '';
    input.required = !config.optional;
    input.dataset.label = config.label;
    inputs.set(id, input);
    return input;
  }

  function appendField(parent, prefix, config, value) {
    const id = prefix + '-' + config.key;
    const field = element('div', undefined, 'field');
    const label = element('label', config.label);
    label.htmlFor = id;
    const input = addNumber(id, config, value);
    field.append(label, input);
    parent.append(field);
  }

  function appendCell(row, id, config, value, className) {
    const cell = element('td', undefined, className);
    const input = addNumber(id, config, value);
    input.setAttribute('aria-label', config.label);
    cell.append(input);
    row.append(cell);
  }

  function renderScenarioButtons() {
    const options = clear('scenario-choices');
    for (const scenario of data.scenarios) {
      const button = element('button', scenario.label, 'btn btn-outline');
      button.type = 'button';
      button.addEventListener('click', () => selectScenario(scenario.id));
      scenarioButtons.set(scenario.id, button);
      options.append(button);
    }
  }

  function renderSelection() {
    const scenario = data.scenarios.find(item => item.id === scenarioId);
    for (const [id, button] of scenarioButtons) {
      button.setAttribute('aria-pressed', String(id === scenarioId));
    }
    const label = scenario.label + (adjusted ? ' · Ajustado' : '');
    get('scenario-description').textContent = adjusted ? label + '. Supuestos editados.' : scenario.description;
    get('scenario-print').textContent = 'Escenario ' + label;
  }

  function renderCuts(settings) {
    const body = clear('cut-inputs');
    for (const cut of data.cuts) {
      const row = appendRow(body, cut.label, []);
      appendCell(row, 'yield-' + cut.id, {
        label: cut.label + ' · rendimiento (%)', min: 0, max: 100,
      }, settings.yields[cut.id]);
      appendCell(row, 'raw-price-' + cut.id, {
        label: cut.label + ' · precio crudo (COP/kg)', min: 0, max: 10000000,
      }, settings.rawPrices[cut.id]);
    }
  }

  function renderProductInputs(settings) {
    const header = clear('product-input-head');
    const headings = element('tr');
    for (const label of ['Producto', 'Precio (COP)', 'Costo adicional (COP)', 'Demanda diaria', 'Mes de inicio',
      ...data.cuts.map(cut => cut.label + ' (g)')]) {
      const heading = element('th', label);
      heading.scope = 'col';
      headings.append(heading);
    }
    header.append(headings);

    const body = clear('product-inputs');
    for (const product of settings.products) {
      const row = appendRow(body, product.label, []);
      for (const [key, label, max] of [
        ['price', 'precio de venta (COP)', 10000000],
        ['variableCost', 'costo adicional (COP)', 10000000],
        ['daily', 'demanda diaria (porciones)', 1000000],
      ]) {
        appendCell(row, 'product-' + product.id + '-' + key, {
          label: product.label + ' · ' + label, min: 0, max,
        }, product[key]);
      }
      appendCell(row, 'product-' + product.id + '-launchMonth', {
        label: product.label + ' · mes de inicio', min: 1, max: 12, step: 1,
      }, product.launchMonth);
      for (const cut of data.cuts) {
        appendCell(row, 'recipe-' + product.id + '-' + cut.id, {
          label: product.label + ' · ' + cut.label + ' en crudo (g)', min: 0, max: 100000,
        }, (product.recipe[cut.id] ?? 0) * 1000, 'recipe-cell');
      }
    }
  }

  function renderLoanInputs() {
    const parent = clear('loan-inputs');
    const field = element('div', undefined, 'field');
    const label = element('label', 'Monto sujeto a la cuota');
    label.htmlFor = 'loan-scope';
    const select = element('select');
    select.id = 'loan-scope';
    for (const [value, text] of [
      ['business', money(data.financing.business) + ' · Tramo productivo'],
      ['combined', money(data.financing.business + data.financing.personal) + ' · Obligación conjunta'],
    ]) {
      const option = element('option', text);
      option.value = value;
      select.append(option);
    }
    select.value = loan.scope;
    field.append(label, select);
    parent.append(field);
    for (const config of loanFields) appendField(parent, 'loan', config, loan[config.key]);
    updatePersonalField();
  }

  function updatePersonalField() {
    const input = inputs.get('loan-personalMonthly');
    input.disabled = get('loan-scope').value !== 'combined';
    input.closest('.field').hidden = input.disabled;
  }

  function renderInputs() {
    inputs.clear();
    const settings = engine.makeScenario(data, scenarioId);
    const operation = clear('operation-inputs');
    const cash = clear('cash-inputs');
    const raw = clear('raw-inputs');
    for (const config of operationFields) appendField(operation, 'base', config, settings[config.key]);
    for (const config of cashFields) appendField(cash, 'base', config, settings[config.key]);
    appendField(raw, 'base', rawField, settings[rawField.key]);
    renderCuts(settings);
    renderProductInputs(settings);
    for (const key of ['ramp', 'purchaseRamp']) {
      const ramp = clear(key + '-inputs');
      settings[key].forEach((ratio, index) => {
        appendField(ramp, key, { key: index, label: 'Mes ' + (index + 1), min: 0, max: 200 },
          Number((ratio * 100).toFixed(10)));
      });
    }
    renderLoanInputs();
  }

  function readNumber(id) {
    const input = inputs.get(id);
    return input.value === '' ? null : input.valueAsNumber;
  }

  function readSettings() {
    const settings = engine.makeScenario(data, scenarioId);
    for (const config of [...operationFields, ...cashFields, rawField]) {
      settings[config.key] = readNumber('base-' + config.key);
    }
    for (const cut of data.cuts) {
      settings.yields[cut.id] = readNumber('yield-' + cut.id);
      settings.rawPrices[cut.id] = readNumber('raw-price-' + cut.id);
    }
    for (const product of settings.products) {
      for (const key of ['price', 'variableCost', 'daily', 'launchMonth']) {
        product[key] = readNumber('product-' + product.id + '-' + key);
      }
      for (const cut of data.cuts) {
        product.recipe[cut.id] = readNumber('recipe-' + product.id + '-' + cut.id) / 1000;
      }
    }
    settings.ramp = settings.ramp.map((_, index) => readNumber('ramp-' + index) / 100);
    settings.purchaseRamp = settings.purchaseRamp.map((_, index) => readNumber('purchaseRamp-' + index) / 100);
    return settings;
  }

  function readLoan() {
    loan.scope = get('loan-scope').value;
    for (const config of loanFields) {
      const id = 'loan-' + config.key;
      if (!inputs.get(id).disabled) loan[config.key] = readNumber(id);
    }
  }

  function displayError(message, firstInvalid, report) {
    const box = get('input-error');
    box.textContent = message;
    box.hidden = !message;
    if (!message) return;
    const warning = get('issues');
    warning.textContent = 'Los campos pendientes conservan en pantalla el último cálculo válido. ' + message;
    warning.hidden = false;
    for (const area of document.querySelectorAll('.model-report')) area.setAttribute('aria-busy', 'true');
    if (report && firstInvalid) {
      const details = firstInvalid.closest('details');
      if (details) details.open = true;
      firstInvalid.focus();
      firstInvalid.reportValidity();
    }
  }

  function validateInputs(report) {
    let firstInvalid;
    for (const input of inputs.values()) {
      input.setCustomValidity('');
      const invalid = !input.validity.valid;
      if (invalid) {
        input.setAttribute('aria-invalid', 'true');
        firstInvalid ??= input;
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
    if (firstInvalid) {
      displayError('Revisa «' + firstInvalid.dataset.label + '». ' + firstInvalid.validationMessage, firstInvalid, report);
      return false;
    }
    const totalYield = data.cuts.reduce((sum, cut) => sum + readNumber('yield-' + cut.id), 0);
    if (totalYield > 100 + 1e-9) {
      const input = inputs.get('yield-' + data.cuts[0].id);
      const message = 'Los rendimientos suman ' + percent(totalYield) + '. Ajusta los cortes para que el total no supere el 100 %.';
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      displayError(message, input, report);
      return false;
    }
    for (const product of data.products) {
      const hasRecipe = data.cuts.some(cut => readNumber('recipe-' + product.id + '-' + cut.id) > 0);
      if (hasRecipe) continue;
      const input = inputs.get('recipe-' + product.id + '-' + data.cuts[0].id);
      const message = 'Ingresa el gramaje de al menos un corte para ' + product.label + '.';
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      displayError(message, input, report);
      return false;
    }
    const term = readNumber('loan-term');
    if (term !== null && readNumber('loan-grace') >= term) {
      const input = inputs.get('loan-grace');
      const message = 'La gracia debe ser menor que el plazo total.';
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      displayError(message, input, report);
      return false;
    }
    displayError('');
    return true;
  }

  function renderOverview(result) {
    const steady = result.steady;
    const overview = clear('overview');
    for (const [label, value, description] of [
      ['Ventas mensuales', steady.revenue, count(steady.portions) + ' porciones servidas'],
      ['Resultado operativo', steady.operating, 'Tras costos variables y gastos fijos'],
      ['Caja mínima', result.minimumCash, 'Incluye el arranque y los 12 cierres'],
      ['Cuota máxima AV-3', result.maxMonthlyBusinessPayment, 'Cuota estimada según el piso de caja'],
    ]) {
      const card = element('div', undefined, 'metric');
      card.append(element('span', label), element('strong', money(value), value < 0 ? 'text-negative' : ''),
        element('small', description, 'muted'));
      overview.append(card);
    }
    const tie = steady.breakEvenDaily === null || !Number.isFinite(steady.breakEvenDaily)
      ? 'El escenario no define un equilibrio por porciones con el margen actual.'
      : 'Punto de equilibrio estimado de ' + number(steady.breakEvenDaily) + ' porciones al día con la mezcla y los costos del escenario.';
    get('overview-note').textContent = tie + (result.breachesFloor
      ? ' La proyección cae por debajo del piso de caja ingresado.'
      : ' La proyección se mantiene dentro del piso de caja ingresado.');
  }

  function renderOperations(steady) {
    const limiting = Array.isArray(steady.limiting) ? steady.limiting.join(', ') : steady.limiting;
    get('limiting-note').textContent = 'Compras de ' + count(steady.birds) + ' aves y ' +
      count(steady.portions) + ' de ' + count(steady.requestedPortions) + ' porciones proyectadas atendidas.' +
      (limiting ? ' Restricción informada por el modelo: ' + limiting + '.' : '');

    const mass = clear('mass-rows');
    for (const cut of steady.cuts) {
      appendRow(mass, cut.label, [
        percent(cut.yieldPct), number(cut.receivedKg), number(cut.cookedKg),
        number(cut.rawKg), number(cut.leftKg), money(cut.costPerKg),
      ]);
    }
    const residualPct = steady.receivedKg > 0 ? steady.residualKg / steady.receivedKg * 100 : null;
    appendRow(mass, 'Saldo de canal sin valorizar', [
      percent(residualPct), number(steady.residualKg), '—', '—', number(steady.residualKg), '—',
    ]);
    const sum = key => steady.cuts.reduce((total, cut) => total + cut[key], 0);
    appendRow(clear('mass-total'), 'Total canal', [
      steady.receivedKg > 0 ? '100 %' : '—', number(steady.receivedKg),
      number(sum('cookedKg')), number(steady.rawKg), number(sum('leftKg') + steady.residualKg), '—',
    ]);

    const products = clear('product-rows');
    for (const product of steady.products) {
      appendRow(products, product.label, [
        count(product.demand), count(product.portions), money(product.revenue), money(product.chickenUnit),
        money(product.variableUnit), money(product.contributionUnit), money(product.contribution),
      ], product.contributionUnit < 0 ? 'text-negative' : '');
    }

    const result = clear('result-rows');
    for (const [label, value] of [
      ['Ventas del menú', steady.foodRevenue],
      ['Ventas de crudo', steady.rawRevenue],
      ['Ingresos totales', steady.revenue],
      ['Compra, recogida y despiece de canal', steady.procurement],
      ['Otros costos variables', steady.otherVariable],
      ['Comisiones', steady.fees],
      ['Contribución del lote', steady.contribution],
      ['Gastos fijos', steady.fixed],
      ['Resultado operativo', steady.operating],
      ['Reserva para impuestos', steady.taxReserve],
      ['Caja antes de capital de trabajo', steady.cashBeforeWorkingCapital],
      ['Canal sin recuperar · informativo', steady.unrecoveredProcurement],
    ]) appendRow(result, label, [money(value)], value < 0 ? 'text-negative' : '');
  }

  function renderCashBars(months) {
    const bars = clear('cash-bars');
    const scale = Math.max(1, ...months.map(month => Math.abs(month.closingCash)));
    for (const month of months) {
      const negative = month.closingCash < 0;
      const row = element('div', undefined, 'cash-row');
      const track = element('span', undefined, 'bar-track model-bar');
      track.setAttribute('aria-hidden', 'true');
      const fill = element('span', undefined, 'bar-fill' + (negative ? ' is-negative' : ''));
      fill.style.width = (Math.abs(month.closingCash) / scale * 100) + '%';
      track.append(fill);
      row.append(element('span', 'Mes ' + month.month), track,
        element('strong', money(month.closingCash), negative ? 'text-negative' : ''));
      bars.append(row);
    }
  }

  function renderCash(result, settings) {
    const debt = result.debt;
    const ready = debt.status === 'ready';
    const statusNotes = {
      pending: 'Tasa o plazo por definir. La tabla muestra caja antes del servicio de deuda.',
      ready: 'Simulación de deuda con los términos ingresados. La aprobación y las condiciones siguen por acordar.',
      invalid: 'Revisa los términos de deuda. Se muestra la caja sin un calendario válido de cuotas.',
    };
    get('loan-note').textContent = statusNotes[debt.status];
    const rows = clear('debt-rows');
    for (const [label, value] of [
      ['Inversión de arranque desembolsada', result.upfront],
      ['Caja disponible después del arranque', result.initialCash],
      ['Capital de trabajo máximo', result.peakWorkingCapital],
      ['Piso de caja ingresado', settings.cashFloor],
      ['Caja mínima proyectada', result.minimumCash],
      ['Caja al mes 12', result.endingCash],
      ['Cuota máxima mensual AV-3', result.maxMonthlyBusinessPayment],
      ['Principal a simular', debt.amount],
      ['Cuota regular total', ready ? debt.regularPayment : null],
      ['Primera cuota total', ready ? debt.firstPayment : null],
      ['Intereses totales del plazo', ready ? debt.totalInterest : null],
      ['Aporte personal mensual ingresado', loan.scope === 'combined' ? debt.personalMonthly : null],
    ]) appendRow(rows, label, [money(value)], value < 0 ? 'text-negative' : '');

    renderCashBars(result.months);
    const timeline = clear('cash-rows');
    for (const month of result.months) {
      appendRow(timeline, 'Mes ' + month.month, [
        count(month.portions), money(month.revenue), money(month.workingCapital), money(month.flow),
        money(ready ? month.debtService : null), money(ready ? month.businessDebtService : null),
        money(month.closingCash), money(ready ? month.balance : null),
      ], month.closingCash < 0 ? 'text-negative' : '');
    }
  }

  function renderComparisons(settings) {
    const compare = clear('scenario-rows');
    for (const row of engine.compare(data, loan)) {
      appendRow(compare, row.label, [
        count(row.steady.portions), money(row.steady.operating), money(row.minimumCash),
        money(row.endingCash), money(row.maxMonthlyBusinessPayment),
      ]);
    }

    const sensitivity = clear('sensitivity-rows');
    for (const row of engine.sensitivity(data, settings, loan)) {
      appendRow(sensitivity, row.label, [
        money(row.steadyOperating), money(row.minimumCash), money(row.endingCash),
        money(row.maxMonthlyBusinessPayment),
      ]);
    }
  }

  function renderSources() {
    const list = clear('model-sources');
    for (const source of data.sources) {
      if (typeof source.url !== 'string' || !source.url.startsWith('https://')) continue;
      const item = element('li');
      const link = element('a', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      item.append(link);
      list.append(item);
    }
    get('model-revision').textContent = 'Revisión de cifras ' + data.revision + ' · COP corrientes';
  }

  function update(report = false) {
    if (!validateInputs(report)) return false;
    readLoan();
    const settings = readSettings();
    const result = engine.calculate(data, settings, loan);
    if (!result.steady) {
      displayError(result.issues.join(' ') || 'Revisa los supuestos del escenario.', null, report);
      return false;
    }

    renderOverview(result);
    renderOperations(result.steady);
    renderCash(result, settings);
    renderComparisons(settings);

    const issueBox = get('issues');
    issueBox.textContent = result.issues.join(' ');
    issueBox.hidden = result.issues.length === 0;
    for (const area of document.querySelectorAll('.model-report')) area.removeAttribute('aria-busy');
    return true;
  }

  function selectScenario(id) {
    scenarioId = id;
    adjusted = false;
    renderSelection();
    renderInputs();
    update();
  }

  const form = get('model-form');
  form.addEventListener('input', event => {
    if (event.target.id === 'loan-scope') updatePersonalField();
    else if (!event.target.id.startsWith('loan-')) {
      adjusted = true;
      renderSelection();
    }
    update();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (update(true)) get('overview-title').scrollIntoView({ block: 'start' });
  });
  get('reset-model').addEventListener('click', () => selectScenario(scenarioId));
  for (const [buttonId, terms] of [['test-loan', data.loanExample], ['test-loan-grace', data.loanAlternative]]) {
    get(buttonId).addEventListener('click', () => {
      for (const [key, value] of Object.entries(terms)) inputs.get('loan-' + key).value = String(value);
      update();
    });
  }
  get('clear-loan').addEventListener('click', () => {
    inputs.get('loan-annualRate').value = '';
    inputs.get('loan-term').value = '';
    inputs.get('loan-grace').value = '0';
    update();
  });
  get('print-model').addEventListener('click', () => {
    if (update(true)) window.print();
  });

  renderScenarioButtons();
  renderSources();
  selectScenario(scenarioId);
})();
