(function (root) {
  'use strict';

  const total = (items) => items.reduce((sum, item) => sum + item, 0);
  const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

  function makeScenario(data, id) {
    const preset = data.scenarios.find((scenario) => scenario.id === id);
    if (!preset) throw new Error('Escenario desconocido');

    return {
      ...data.base,
      ...preset.changes,
      yields: { ...data.base.yields, ...preset.changes.yields },
      rawPrices: { ...data.base.rawPrices, ...preset.changes.rawPrices },
      products: data.products.map((product) => ({
        ...product,
        recipe: { ...product.recipe },
        daily: Math.round(product.daily * preset.demand * 10) / 10,
        price: Math.round(product.price * preset.priceFactor),
        variableCost: Math.round(product.variableCost * preset.costFactor),
      })),
      ramp: [...preset.ramp],
      purchaseRamp: [...preset.purchaseRamp],
    };
  }

  function validate(data, settings) {
    const issues = [];
    const bounds = {
      purchasePrice: [0, 10_000_000], weight: [0.001, 100], birds: [0, 1_000_000],
      pickupCost: [0, 10_000_000], cutCost: [0, 10_000_000], days: [0, 31],
      capacity: [0, 1_000_000], fixed: [0, 1_000_000_000], fee: [0, 100], tax: [0, 100],
      cashFloor: [0, 1_000_000_000], collectionDays: [0, 30], supplierDays: [0, 30],
      rawRate: [0, 100],
    };
    const invalidFields = Object.entries(bounds).filter(([key, [min, max]]) => !inRange(settings[key], min, max));
    if (invalidFields.length || !Number.isInteger(settings.days) || !Number.isInteger(settings.birds)) {
      issues.push('Revisa los parámetros operativos. Aves y días deben ser números enteros y los demás valores deben respetar los límites de cada campo.');
    }
    const yields = data.cuts.map(({ id }) => settings.yields[id]);
    if (yields.some((value) => !inRange(value, 0, 100)) || total(yields) > 100 + 1e-9) {
      issues.push('Los rendimientos deben estar entre 0 % y 100 % y su suma no puede superar el peso de la canal.');
    }
    if (data.cuts.some(({ id }) => !inRange(settings.rawPrices[id], 0, 10_000_000))) {
      issues.push('Revisa los precios de venta fresca.');
    }
    if ([settings.ramp, settings.purchaseRamp].some((ramp) => ramp.length !== 12 || ramp.some((value) => !inRange(value, 0, 2)))) {
      issues.push('Cada uno de los 12 meses debe tener un factor de actividad entre 0 % y 200 %.');
    }
    for (const product of settings.products) {
      const weights = data.cuts.map(({ id }) => product.recipe[id] ?? 0);
      const validRecipe = weights.every((weight) => inRange(weight, 0, 100)) && total(weights) > 0;
      if (!validRecipe || !inRange(product.daily, 0, 1_000_000) ||
          !Number.isInteger(product.launchMonth) || !inRange(product.launchMonth, 1, 12) ||
          !inRange(product.price, 0, 10_000_000) || !inRange(product.variableCost, 0, 10_000_000)) {
        issues.push(`Revisa gramajes, demanda, mes de inicio, precio y costo variable de ${product.label}.`);
      }
    }
    return issues;
  }

  function operations(data, settings, { demandRamp = 1, purchaseRamp = 1, month = 12 } = {}) {
    const birds = Math.floor(settings.birds * purchaseRamp + 1e-9);
    const receivedKg = birds * settings.weight;
    const procurement = birds * (settings.weight * settings.purchasePrice + settings.pickupCost + settings.cutCost);
    const cuts = data.cuts.map(({ id, label }) => ({
      id,
      label,
      yieldPct: settings.yields[id],
      receivedKg: receivedKg * settings.yields[id] / 100,
      rawPrice: settings.rawPrices[id],
    }));
    const usableKg = total(cuts.map((cut) => cut.receivedKg));
    const allocatedCostPerKg = usableKg > 0 ? procurement / usableKg : 0;
    const orders = settings.products.map((product) => ({
      ...product,
      demand: month < product.launchMonth ? 0 : Math.floor(product.daily * settings.days * demandRamp + 1e-9),
    }));
    const requestedPortions = total(orders.map(({ demand }) => demand));
    const requirements = cuts.map((cut) => total(orders.map((product) =>
      product.demand * (product.recipe[cut.id] ?? 0))));
    const limits = cuts.map((cut, index) => ({
      label: cut.label,
      ratio: requirements[index] > 0 ? cut.receivedKg / requirements[index] : Infinity,
    }));
    limits.push({
      label: 'Capacidad de cocina',
      ratio: requestedPortions > 0 ? settings.capacity * settings.days / requestedPortions : Infinity,
    });
    const tightest = limits.reduce((first, second) => second.ratio < first.ratio ? second : first);
    const fulfilledShare = Math.min(1, tightest.ratio);
    const rate = settings.fee / 100;
    const products = orders.map((product) => {
      const portions = Math.floor(product.demand * fulfilledShare + 1e-9);
      const chickenUnit = total(Object.values(product.recipe)) * allocatedCostPerKg;
      const contributionUnit = product.price * (1 - rate) - product.variableCost - chickenUnit;
      return {
        id: product.id, label: product.label, demand: product.demand, portions,
        revenue: portions * product.price, chickenUnit, variableUnit: product.variableCost,
        contributionUnit, contribution: portions * contributionUnit,
      };
    });
    for (const cut of cuts) {
      cut.costPerKg = allocatedCostPerKg;
      cut.cookedKg = total(products.map((product, index) =>
        product.portions * (orders[index].recipe[cut.id] ?? 0)));
      const remaining = Math.max(0, cut.receivedKg - cut.cookedKg);
      cut.rawKg = cut.rawPrice > 0 ? remaining * settings.rawRate / 100 : 0;
      cut.leftKg = remaining - cut.rawKg;
    }
    const portions = total(products.map((product) => product.portions));
    const rawKg = total(cuts.map((cut) => cut.rawKg));
    const foodRevenue = total(products.map((product) => product.revenue));
    const rawRevenue = total(cuts.map((cut) => cut.rawKg * cut.rawPrice));
    const revenue = foodRevenue + rawRevenue;
    const otherVariable = total(products.map((product) => product.portions * product.variableUnit));
    const fees = revenue * rate;
    const contribution = revenue - procurement - otherVariable - fees;
    const operating = contribution - settings.fixed;
    const taxReserve = revenue * settings.tax / 100;
    const recognizedKg = total(cuts.map((cut) => cut.cookedKg + cut.rawKg));
    const contributionPerPortion = portions > 0 ? contribution / portions : null;
    const breakEvenDaily = contributionPerPortion > 0 && settings.days > 0
      ? settings.fixed / contributionPerPortion / settings.days : null;

    return {
      birds, receivedKg, residualKg: Math.max(0, receivedKg - usableKg), rawKg,
      portions, requestedPortions, foodRevenue, rawRevenue, revenue, procurement,
      otherVariable, fees, contribution, fixed: settings.fixed, operating, taxReserve,
      cashBeforeWorkingCapital: operating - taxReserve,
      unrecoveredProcurement: Math.max(0, procurement - recognizedKg * allocatedCostPerKg),
      contributionPerPortion, breakEvenDaily, limiting: fulfilledShare < 1 ? tightest.label : null,
      products, cuts,
    };
  }

  function loanSchedule(data, loan) {
    const { annualRate, term, grace, personalMonthly } = loan;
    const amount = data.financing.business + (loan.scope === 'combined' ? data.financing.personal : 0);
    const details = {
      status: 'pending', amount, annualRate, term, grace, personalMonthly,
      regularPayment: null, firstPayment: null, totalInterest: null, totalPayments: null,
    };
    if (annualRate == null || term == null) return { details, rows: [] };
    if (!inRange(annualRate, 0, 200) || !Number.isInteger(term) || !inRange(term, 1, 120) ||
        !Number.isInteger(grace) || !inRange(grace, 0, term - 1) ||
        !inRange(personalMonthly, 0, 1_000_000_000)) {
      details.status = 'invalid';
      return { details, rows: [] };
    }

    const periods = term - grace;
    const monthlyRate = Math.expm1(Math.log1p(annualRate / 100) / 12);
    const regularPayment = monthlyRate === 0 ? amount / periods
      : amount * monthlyRate / -Math.expm1(-periods * Math.log1p(monthlyRate));
    let balance = amount;
    const rows = [];
    for (let month = 1; month <= term; month += 1) {
      const interest = balance * monthlyRate;
      const principal = month <= grace ? 0 : Math.min(balance, month === term ? balance : regularPayment - interest);
      const payment = interest + principal;
      balance -= principal;
      const personal = loan.scope === 'combined' ? Math.min(payment, personalMonthly) : 0;
      rows.push({ interest, principal, balance, payment, personal, business: payment - personal });
    }

    details.status = 'ready';
    details.regularPayment = regularPayment;
    details.totalInterest = total(rows.map(({ interest }) => interest));
    details.firstPayment = rows[0].payment;
    details.totalPayments = amount + details.totalInterest;
    return { details, rows };
  }

  function calculate(data, settings, loan) {
    const issues = validate(data, settings);
    if (issues.length) return { issues };

    const steady = operations(data, settings);
    const upfront = total(data.budget.filter((entry) => entry.upfront).map((entry) => entry.amount));
    const initialCash = data.financing.business - upfront;
    const schedule = loanSchedule(data, loan);
    let lastWorkingCapital = 0;
    let cashBeforeDebt = initialCash;
    let cash = initialCash;
    const months = settings.ramp.map((ramp, index) => {
      const op = operations(data, settings, { demandRamp: ramp, purchaseRamp: settings.purchaseRamp[index], month: index + 1 });
      const receivables = op.revenue * settings.collectionDays / 30;
      const supplierPayable = op.birds * settings.weight * settings.purchasePrice * settings.supplierDays / 30;
      const workingCapital = receivables - supplierPayable;
      const workingCapitalChange = workingCapital - lastWorkingCapital;
      const flow = op.cashBeforeWorkingCapital - workingCapitalChange;
      const debt = schedule.rows[index];
      const openingCash = cash;
      lastWorkingCapital = workingCapital;
      cashBeforeDebt += flow;
      cash += flow - (debt?.business ?? 0);

      return {
        month: index + 1, ramp, birds: op.birds, portions: op.portions,
        revenue: op.revenue, operating: op.operating, taxReserve: op.taxReserve,
        workingCapital, workingCapitalChange, flow, openingCash,
        closingCashBeforeDebt: cashBeforeDebt, debtService: debt?.payment ?? null,
        interest: debt?.interest ?? null, principal: debt?.principal ?? null,
        balance: debt?.balance ?? (schedule.details.status === 'ready' ? 0 : null),
        businessDebtService: debt?.business ?? null, closingCash: cash,
      };
    });
    const minimumCash = Math.min(initialCash, ...months.map((month) => month.closingCash));
    const maxMonthlyBusinessPayment = initialCash < settings.cashFloor ? 0 : Math.max(0,
      Math.min(...months.map((month) => (month.closingCashBeforeDebt - settings.cashFloor) / month.month)));

    return {
      steady, initialCash, upfront, months, minimumCash, endingCash: cash,
      maxMonthlyBusinessPayment, breachesFloor: minimumCash < settings.cashFloor,
      peakWorkingCapital: Math.max(0, ...months.map((month) => month.workingCapital)),
      debt: schedule.details, issues,
    };
  }

  function compare(data, loan) {
    return data.scenarios.map(({ id, label, description }) => ({
      id, label, description, ...calculate(data, makeScenario(data, id), loan),
    }));
  }

  function sensitivity(data, settings, loan) {
    const tests = [
      ['Compra de canal +10 %', { purchasePrice: settings.purchasePrice * 1.1 }],
      ['Demanda gastronómica −20 %', { products: settings.products.map((p) => ({ ...p, daily: p.daily * 0.8 })) }],
      ['Precio de platos −10 %', { products: settings.products.map((p) => ({ ...p, price: p.price * 0.9 })) }],
      ['Rendimientos −10 %', { yields: Object.fromEntries(Object.entries(settings.yields).map(([id, value]) => [id, value * 0.9])) }],
      ['Gastos fijos +15 %', { fixed: settings.fixed * 1.15 }],
    ];
    return tests.map(([label, patch]) => {
      const calculated = calculate(data, { ...settings, ...patch }, loan);
      return {
        label, steadyOperating: calculated.steady?.operating ?? null,
        minimumCash: calculated.minimumCash ?? null, endingCash: calculated.endingCash ?? null,
        maxMonthlyBusinessPayment: calculated.maxMonthlyBusinessPayment ?? null,
      };
    });
  }

  const engine = { makeScenario, calculate, compare, sensitivity };
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.AV3_ENGINE = engine;
}(globalThis));
