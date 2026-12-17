/* ===== loans.js · cálculos, fechas, estados y orden ===== */
const Loans = (() => {
  const MS_DAY = 86400000;

  // Fecha local "YYYY-MM-DD" tomada de la hora real del dispositivo.
  const todayStr = (now = new Date()) =>
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const toStr = d => todayStr(d);
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return toStr(d); };
  const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / MS_DAY); // a - b

  // Ganancia y total a devolver (redondeo a 2 decimales).
  function calc(amount, pct) {
    const profit = Math.round(amount * pct) / 100;
    return { profit, total: Math.round((amount + profit) * 100) / 100 };
  }

  // Clasificación: pagado | vencido | hoy | vigente
  function status(loan, today = todayStr()) {
    if (loan.status === 'paid') return 'pagado';
    const diff = diffDays(loan.due, today);
    return diff < 0 ? 'vencido' : diff === 0 ? 'hoy' : 'vigente';
  }

  // Texto de ayuda: "Vencido hace 3 días", "Vence hoy", "Faltan 5 días"
  function statusText(loan, today = todayStr()) {
    const s = status(loan, today), d = diffDays(loan.due, today), p = n => n === 1 ? 'día' : 'días';
    if (s === 'pagado') return 'Pagado';
    if (s === 'vencido') return `Vencido hace ${-d} ${p(-d)}`;
    if (s === 'hoy') return 'Vence hoy';
    return `Vigente · faltan ${d} ${p(d)}`;
  }

  // Orden estricto: vencidos (más antiguo→reciente), hoy, vigentes (fecha ascendente).
  // Dentro de la misma fecha desempata por fecha de creación.
  function sortActive(list, today = todayStr()) {
    const rank = { vencido: 0, hoy: 1, vigente: 2 };
    return [...list].sort((a, b) =>
      rank[status(a, today)] - rank[status(b, today)] ||
      a.due.localeCompare(b.due) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  }
  // Pagados: el cobro más reciente arriba.
  const sortPaid = list => [...list].sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || ''));

  // Quita tildes/mayúsculas para buscar por nombre.
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Aplica filtro + buscador y devuelve la lista ya ordenada.
  function filter(list, key, query = '', today = todayStr()) {
    const q = norm(query.trim());
    const base = list.filter(l => !q || norm(l.name).includes(q));
    if (key === 'pagados') return sortPaid(base.filter(l => l.status === 'paid'));
    const active = sortActive(base.filter(l => l.status !== 'paid'), today);
    if (key === 'hoyvencidos') return active.filter(l => ['hoy', 'vencido'].includes(status(l, today)));
    if (key === 'vigentes') return active.filter(l => status(l, today) === 'vigente');
    return active; // 'activos'
  }

  // Totales para el tablero.
  function summary(list, today = todayStr()) {
    const act = list.filter(l => l.status !== 'paid');
    const pick = st => act.filter(l => status(l, today) === st);
    const sum = arr => arr.reduce((t, l) => t + l.total, 0);
    const hoy = pick('hoy'), venc = pick('vencido');
    return { hoy: { n: hoy.length, sum: sum(hoy) }, venc: { n: venc.length, sum: sum(venc) },
             calle: { n: act.length, sum: sum(act) } };
  }

  // Formatos
  const money = n => '$' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const fmtDate = s => parse(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fmtDateTime = iso => new Date(iso).toLocaleString('es-AR',
    { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' hs';

  return { todayStr, addDays, diffDays, calc, status, statusText, sortActive, sortPaid,
           filter, summary, money, fmtDate, fmtDateTime };
})();
