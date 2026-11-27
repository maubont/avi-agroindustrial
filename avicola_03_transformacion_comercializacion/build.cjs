const fs = require('node:fs');
const path = require('node:path');
const publicData = require('./data/publico.cjs');

const root = __dirname;
const privateDir = path.join(root, 'privado');
const src = (name) => fs.readFileSync(path.join(root, 'src', name), 'utf8');
const dossierName = path.join(privateDir, 'dossier.json');
const outputDir = path.join(privateDir, 'entrega');

const { supplier, applicant, lender, budget, financing } = JSON.parse(fs.readFileSync(dossierName, 'utf8'));
if (budget.reduce((sum, item) => sum + item.amount, 0) !== financing.business) {
  throw new Error('El desglose presupuestario debe coincidir con el capital productivo.');
}
const data = {
  ...publicData,
  applicant, lender, budget, financing, supplier,
  base: { ...publicData.base, purchasePrice: supplier.max, weight: supplier.weight },
  scenarios: publicData.scenarios.map((scenario) => scenario.id === 'alto'
    ? { ...scenario, changes: { ...scenario.changes, purchasePrice: supplier.min } } : scenario),
};

const inlineData = JSON.stringify(data).replaceAll('<', '\\u003c');
const PHOTO_MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
function photo(name) {
  const file = path.join(root, 'assets', name);
  if (!fs.existsSync(file)) return '';
  const mime = PHOTO_MIME[path.extname(file).toLowerCase()];
  if (!mime) throw new Error(`Formato de imagen no soportado: ${name}`);
  return `data:${mime};base64,` + fs.readFileSync(file).toString('base64');
}
const pages = [
  { source: 'presentacion', target: 'AV3_presentacion_ejecutiva.html' },
  { source: 'modelo', target: 'AV3_modelo_financiero_interactivo.html' },
];

for (const page of pages) {
  const template = src(page.source + '.html');
  const replacements = {
    '<!-- AV3:CSS -->': '<style>\n' + src('comun.css') + '\n</style>',
    '<!-- AV3:DATA -->': '<script>globalThis.AV3_DATA = ' + inlineData + ';</script>',
    '<!-- AV3:ENGINE -->': '<script>\n' + src('motor.js') + '\n</script>',
    '<!-- AV3:SCRIPT -->': '<script>\n' + src(page.source + '-ui.js') + '\n</script>',
  };
  let html = template;
  for (const [marker, markup] of Object.entries(replacements)) {
    if (!html.includes(marker)) throw new Error(`Falta el marcador ${marker} en ${page.source}.html`);
    html = html.replace(marker, () => markup);
  }
  page.html = html.replaceAll('%%AV3_HERO%%', () => photo('broaster-concepto.webp'))
    .replaceAll('%%AV3_MENU%%', () => photo('menu-concepto.webp'));
}

fs.mkdirSync(outputDir, { recursive: true });
for (const page of pages) {
  const destination = path.join(outputDir, page.target);
  fs.writeFileSync(destination, page.html, 'utf8');
  console.log(destination);
}
