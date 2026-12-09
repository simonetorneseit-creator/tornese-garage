// Decodifica del PID 01 01 (stato monitor): spia MIL, numero DTC, test di prontezza emissioni.

const SPARK = ['Catalizzatore', 'Catalizzatore riscaldato', 'Sistema EVAP', 'Aria secondaria', 'Climatizzatore', 'Sonda lambda', 'Riscaldatore sonda lambda', 'EGR / VVT'];
const DIESEL = ['Catalizzatore NMHC', 'Catalizzatore NOx / SCR', null, 'Pressione turbo', null, 'Sensore gas di scarico', 'Filtro antiparticolato', 'EGR / VVT'];

export function decodeMonitorStatus(bytes) {
  const [a, b, c, d] = bytes;
  const diesel = !!(b & 0x08);
  const names = diesel ? DIESEL : SPARK;
  const monitors = [];
  [['Mancate combustioni', 0, 4], ['Sistema carburante', 1, 5], ['Componenti', 2, 6]].forEach(([name, s, i]) => {
    if (b & (1 << s)) monitors.push({ name, complete: !(b & (1 << i)) });
  });
  names.forEach((name, bit) => {
    if (name && c & (1 << bit)) monitors.push({ name, complete: !(d & (1 << bit)) });
  });
  return { mil: !!(a & 0x80), dtcCount: a & 0x7f, diesel, monitors };
}
