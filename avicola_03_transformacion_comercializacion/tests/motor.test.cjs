const { test } = require('node:test');
const assert = require('node:assert/strict');
const publicData = require('../data/publico.cjs');
const { makeScenario, calculate, compare, sensitivity } = require('../src/motor.js');

const data = {
  ...publicData,
  base: { ...publicData.base, purchasePrice: 10100, weight: 1.5 },
  financing: { business: 8000000, personal: 4000000 },
  budget: [
    { label: 'Equipos', amount: 2500000, upfront: true },
    { label: 'Liquidez', amount: 5500000, upfront: false },
  ],
};
const pending = { scope: 'business', annualRate: null, term: null, grace: 0, personalMonthly: 0 };
const base = () => makeScenario(data, 'base');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('concilia toda la canal y cobra el lote comprado una sola vez', () => {
  const settings = base();
  const { steady } = calculate(data, { ...settings, rawRate: 60 }, pending);
  let allCuts = 0;
  for (const cut of steady.cuts) {
    close(cut.cookedKg + cut.rawKg + cut.leftKg, cut.receivedKg);
    assert.ok(cut.leftKg >= 0);
    allCuts += cut.receivedKg;
  }
  close(allCuts + steady.residualKg, steady.receivedKg);
  const cookedContribution = steady.products.reduce((sum, product) => sum + product.contribution, 0);
  const rawCost = steady.cuts.reduce((sum, cut) => sum + cut.costPerKg * cut.rawKg, 0);
  close(cookedContribution + steady.rawRevenue * (1 - settings.fee / 100) - rawCost - steady.unrecoveredProcurement,
    steady.contribution);
  assert.equal(calculate(data, settings, pending).steady.rawRevenue, 0);
});

test('rechaza rendimientos incompatibles y no calcula equilibrio sin días ni contribución', () => {
  const settings = base();
  assert.match(calculate(data, { ...settings, yields: { ...settings.yields, breast: 80 } }, pending).issues[0], /rendimientos/i);
  const closed = calculate(data, { ...settings, days: 0 }, pending).steady;
  assert.equal(closed.portions, 0);
  assert.equal(closed.breakEvenDaily, null);
  assert.ok(closed.contribution < 0);
  const inadequate = calculate(data, { ...settings, capacity: 2 }, pending).steady;
  assert.equal(inadequate.limiting, 'Capacidad de cocina');
  assert.ok(inadequate.portions <= 2 * settings.days);
  assert.equal(inadequate.breakEvenDaily, null);
});

test('concilia caja previa a deuda, circulante y saldo de cada mes', () => {
  const result = calculate(data, base(), pending);
  assert.equal(result.initialCash, 5500000);
  assert.equal(result.months.length, 12);
  assert.equal(result.debt.status, 'pending');
  for (const [index, month] of result.months.entries()) {
    const previous = result.months[index - 1];
    close(month.openingCash, previous?.closingCash ?? result.initialCash);
    close(month.workingCapitalChange, month.workingCapital - (previous?.workingCapital ?? 0));
    close(month.closingCash, month.openingCash + month.operating - month.taxReserve - month.workingCapitalChange);
    assert.equal(month.debtService, null);
  }
  const { maxMonthlyBusinessPayment: payment } = result;
  assert.ok(result.months.every((month) => month.closingCashBeforeDebt - month.month * payment >= data.base.cashFloor - 1e-6));
});

test('amortiza a tasa cero y con gracia, con aporte personal fuera del capital de AV-3', () => {
  const settings = base();
  const zero = calculate(data, settings, { ...pending, annualRate: 0, term: 8 });
  close(zero.debt.regularPayment, 1000000);
  close(zero.months[7].balance, 0);
  assert.equal(zero.debt.totalInterest, 0);

  const terms = { ...pending, scope: 'combined', annualRate: 18, term: 12, grace: 2, personalMonthly: 500000 };
  const combined = calculate(data, settings, terms);
  assert.equal(combined.initialCash, zero.initialCash);
  close(combined.months[0].principal, 0);
  close(combined.months[0].interest, combined.debt.amount * (1.18 ** (1 / 12) - 1));
  close(combined.months[0].businessDebtService, 0);
  close(combined.months[2].businessDebtService, combined.months[2].debtService - 500000);
  close(combined.months[11].balance, 0);
  close(combined.months.reduce((sum, month) => sum + month.debtService, 0), combined.debt.totalPayments);
  assert.equal(calculate(data, settings, { ...terms, grace: 12 }).debt.status, 'invalid');
});

test('calcula escenarios y sensibilidad sin mutar los supuestos iniciales', () => {
  const settings = base();
  const copy = structuredClone(settings);
  const scenarios = compare(data, pending);
  const tests = sensitivity(data, settings, pending);
  assert.equal(scenarios.length, 3);
  assert.equal(tests.length, 5);
  const operating = scenarios[1].steady.operating;
  assert.ok(tests.every((item) => item.steadyOperating <= operating));
  assert.equal(tests.find(({ label }) => label.startsWith('Rendimientos')).steadyOperating, operating);
  assert.deepEqual(settings, copy);
});

test('aplica el mes de lanzamiento y la compra de cada período por separado', () => {
  const settings = base();
  const projection = calculate(data, settings, pending);
  assert.equal(projection.months[0].birds, Math.floor(settings.birds * settings.purchaseRamp[0]));
  assert.equal(projection.months[0].portions, 185);
  const delayed = settings.products.map((product) => ({ ...product, launchMonth: 3 }));
  const delayedMonths = calculate(data, { ...settings, products: delayed }, pending).months;
  assert.equal(delayedMonths[0].birds, projection.months[0].birds);
  assert.equal(delayedMonths[0].revenue, 0);
  assert.equal(delayedMonths[2].revenue, projection.months[2].revenue);
});
