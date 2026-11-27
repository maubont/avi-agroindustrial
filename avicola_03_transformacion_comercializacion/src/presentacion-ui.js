(() => {
  'use strict';

  const money = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  });
  const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
  const integer = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const unsignedLoan = { scope: 'business', annualRate: null, term: null, grace: 0, personalMonthly: 0 };

  function put(key, value) {
    for (const element of document.querySelectorAll(`[data-value="${key}"]`)) {
      element.textContent = value ?? '—';
    }
  }

  function cop(value) {
    return Number.isFinite(value) ? money.format(value) : '—';
  }

  function range(min, max) {
    return `${cop(min)}–${cop(max)}`;
  }

  function addRow(body, label, values) {
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const value of values) {
      const cell = row.insertCell();
      cell.className = 'number';
      cell.textContent = value;
    }
    return row;
  }

  function createSource(source) {
    const url = new URL(source.url);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const link = document.createElement('a');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.label;
    return link;
  }

  function showSources(sources) {
    const list = document.querySelector('[data-sources]');
    for (const source of sources) {
      const link = createSource(source);
      if (!link) continue;
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
    }
    const marketSource = sources.find(source => source.url.includes('14nov20nov-2026'));
    if (marketSource) {
      const link = createSource(marketSource);
      if (link) document.querySelector('[data-market-source]').append(link);
    }
  }

  function showRanges(supplier, wholesale) {
    if (!wholesale) return;
    const domain = Math.max(supplier.max, wholesale.max);
    if (!Number.isFinite(domain) || domain <= 0) return;

    const chart = document.querySelector('[data-compare-chart]');
    const prices = [
      { label: 'Proveedor informado', ...supplier },
      { label: 'Cenabastos', min: wholesale.min, max: wholesale.max, mean: wholesale.mean }
    ];
    for (const price of prices) {
      const label = document.createElement('div');
      label.className = 'deck-range-label';
      label.append(price.label);
      const amount = document.createElement('strong');
      amount.textContent = range(price.min, price.max);
      label.append(amount);

      const track = document.createElement('div');
      track.className = 'deck-range-track';
      track.setAttribute('aria-hidden', 'true');
      const bar = document.createElement('i');
      bar.style.left = `${100 * price.min / domain}%`;
      bar.style.width = `${100 * (price.max - price.min) / domain}%`;
      track.append(bar);
      if (Number.isFinite(price.mean)) {
        const mean = document.createElement('b');
        mean.style.left = `${100 * price.mean / domain}%`;
        track.append(mean);
      }
      chart.append(label, track);
    }
    chart.hidden = false;
  }

  function showAssumptions(data) {
    const { supplier, comparables, budget, financing } = data;
    put('lender', data.lender || 'el prestamista');
    put('applicant', data.applicant || 'AV-3 Agroindustrial');
    put('date', data.dateLabel);
    put('revision', data.revision);
    put('total', cop(financing.business + financing.personal));
    put('business', cop(financing.business));
    put('personal', cop(financing.personal));
    put('supplierPresentation', supplier.presentation);
    put('supplierRange', `${range(supplier.min, supplier.max)}/kg`);
    put('supplierWeight', `${decimal.format(supplier.weight)} kg`);
    put('birdRange', range(supplier.min * supplier.weight, supplier.max * supplier.weight));
    const cupRows = document.querySelector('[data-launch-cups]');
    for (const cup of data.launchMenu.cups) {
      addRow(cupRows, cup.size, [cop(cup.classic), cop(cup.broaster)]);
    }
    const broasterRows = document.querySelector('[data-launch-broaster]');
    if (broasterRows && Array.isArray(data.launchMenu.broaster)) {
      for (const item of data.launchMenu.broaster) {
        addRow(broasterRows, item.size, [cop(item.price)]);
      }
    }
    const wingRows = document.querySelector('[data-launch-wings]');
    if (wingRows && Array.isArray(data.launchMenu.wings)) {
      for (const item of data.launchMenu.wings) {
        addRow(wingRows, item.size, [cop(item.price)]);
      }
    }
    put('wingSauces', new Intl.ListFormat('es-CO').format(data.launchMenu.wingSauces) + '.');

    const marketBody = document.querySelector('[data-market-body]');
    for (const item of comparables) {
      addRow(marketBody, item.label, [range(item.min, item.max), cop(item.mean)]);
    }
    showRanges(supplier, comparables.find(item => /entero/i.test(item.label)));

    const budgetBody = document.querySelector('[data-budget-body]');
    for (const item of budget) {
      addRow(budgetBody, item.label, [cop(item.amount)]);
    }
    put('budgetTotal', cop(budget.reduce((sum, item) => sum + item.amount, 0)));
    showSources(data.sources);
  }

  function showDebtExample(data, engine, base, steadyCash) {
    const assumptions = data.loanExample;
    if (!assumptions) return;
    const productive = engine.calculate(data, base, { ...unsignedLoan, ...assumptions });
    const combined = engine.calculate(data, base, { ...unsignedLoan, ...assumptions, scope: 'combined' });
    if (!Number.isFinite(productive.debt?.regularPayment) || !Number.isFinite(combined.debt?.regularPayment)) return;

    const { annualRate, term, grace } = assumptions;
    const graceLabel = grace ? `gracia a capital de ${grace} meses` : 'sin gracia a capital';
    put('debtExampleTerms', `Escenario base con ejemplo sin acordar de ${decimal.format(annualRate)} % E. A., ${term} meses y ${graceLabel}. Aporte personal mensual supuesto de $0.`);

    const debtBody = document.querySelector('[data-debt-body]');
    for (const [label, result] of [['Capital productivo', productive], ['Solicitud conjunta', combined]]) {
      const row = addRow(debtBody, label, [cop(result.debt.regularPayment), cop(result.minimumCash)]);
      if (result.minimumCash < 0) row.cells[2].classList.add('text-negative');
    }

    const productiveGap = productive.debt.regularPayment - steadyCash;
    const combinedGap = combined.debt.regularPayment - steadyCash;
    const takeaways = [];
    if (productive.breachesFloor) takeaways.push(`Con la cuota productiva, la caja cae por debajo de la reserva de ${cop(base.cashFloor)}.`);
    else if (productiveGap > 0) takeaways.push(`La cuota productiva supera el flujo estabilizado en ${cop(productiveGap)} al mes y usaría parte de la caja disponible.`);
    if (combinedGap > 0) takeaways.push(`La cuota conjunta supera ese flujo en ${cop(combinedGap)} al mes. Para evaluarla, hay que respaldar el aporte personal y revisar la liquidez durante el arranque.`);
    put('debtReadout', takeaways.join(' '));
    if (data.loanAlternative) {
      const alternative = engine.calculate(data, base, { ...unsignedLoan, ...data.loanAlternative });
      if (alternative.debt?.status === 'ready') {
        const { annualRate, term, grace, firstPayment, regularPayment } = alternative.debt;
        put('alternativeReadout', `Otra simulación del tramo productivo a ${decimal.format(annualRate)} % E. A. y ${term} meses, con ${grace} meses de gracia a capital, da una primera cuota de ${cop(firstPayment)}, una cuota regular de ${cop(regularPayment)} y una caja mínima de ${cop(alternative.minimumCash)} en el primer año.`);
        document.querySelector('[data-value="alternativeReadout"]').hidden = false;
      }
    }
    document.querySelector('[data-debt-example]').hidden = false;
  }

  function showCash(data, engine) {
    const base = engine.makeScenario(data, 'base');
    const model = engine.calculate(data, base, unsignedLoan);
    put('upfront', cop(model.upfront));
    put('initialCash', cop(model.initialCash));

    const scenarioBody = document.querySelector('[data-scenarios-body]');
    for (const item of engine.compare(data, unsignedLoan)) {
      const row = addRow(scenarioBody, item.label, [
        integer.format(item.steady.portions),
        cop(item.steady.operating),
        cop(item.minimumCash)
      ]);
      if (item.steady.operating < 0) row.cells[2].classList.add('text-negative');
      if (item.minimumCash < 0) row.cells[3].classList.add('text-negative');
    }

    const capacity = model.maxMonthlyBusinessPayment;
    if (!Number.isFinite(capacity)) {
      put('cashNote', 'La capacidad de pago debe calcularse con una proyección de caja completa. Los términos de la financiación están pendientes.');
    } else if (capacity <= 0) {
      put('cashNote', 'El escenario base deja una capacidad estimada de $0 para una cuota desde el primer mes bajo el piso de caja del modelo. Revisar el ritmo de compras, la demanda y el presupuesto antes de comprometer una cuota.');
    } else {
      put('cashNote', `Con los supuestos base, una salida mensual constante de hasta ${cop(capacity)} mantendría el piso de caja de ${cop(base.cashFloor)} durante los 12 meses proyectados. El cálculo incorpora el colchón inicial.`);
    }
    const steadyCash = model.steady?.cashBeforeWorkingCapital;
    if (Number.isFinite(steadyCash)) {
      put('runRateNote', `La operación estabilizada genera ${cop(steadyCash)} al mes de caja estimada después de la reserva sobre ventas y antes de variaciones de capital de trabajo y cuotas.`);
      showDebtExample(data, engine, base, steadyCash);
    } else {
      put('runRateNote', '');
    }
  }

  for (const photo of document.querySelectorAll('.deck-photo img')) {
    const hidePhoto = () => {
      photo.closest('figure').dataset.image = 'missing';
      photo.closest('.deck-hero, .deck-menu').dataset.image = 'missing';
    };
    const asset = photo.getAttribute('src');
    if (!asset || asset.startsWith('%%') || (photo.complete && !photo.naturalWidth)) hidePhoto();
    else photo.addEventListener('error', hidePhoto, { once: true });
  }

  for (const button of document.querySelectorAll('[data-print]')) {
    button.addEventListener('click', () => window.print());
  }
  showAssumptions(AV3_DATA);
  showCash(AV3_DATA, AV3_ENGINE);
})();
