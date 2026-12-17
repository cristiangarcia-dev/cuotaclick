/* ===== app.js · pantallas, eventos, pagos y calendario ===== */
(() => {
  'use strict';
  let db = Storage.load();
  const ui = { view: 'home', filter: 'activos', search: '', id: null, editId: null, days: 15, day: Loans.todayStr() };

  const $ = s => document.querySelector(s);
  const form = $('#loan-form');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const find = id => db.loans.find(l => l.id === id);
  const persist = () => { if (!Storage.save(db)) toast('⚠ No se pudo guardar en el dispositivo'); };

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- Modal oscuro glassmorphism ---------- */
  const modalEl = $('#confirm-modal');
  const modalBox = modalEl.querySelector('.modal-box');
  const modalTitle = $('#modal-title');
  const modalMsg = $('#modal-msg');
  const modalOk = $('#modal-ok');
  const modalCancel = $('#modal-cancel');
  let resolveConfirm = null;

  function closeModal(result) {
    if (!resolveConfirm) return;
    const fn = resolveConfirm;
    resolveConfirm = null;
    modalEl.classList.remove('open');
    setTimeout(() => { modalEl.hidden = true; }, 180);
    fn(result);
  }

  function confirmModal({ title = 'Confirmar acción', message, okText = 'Aceptar', cancelText = 'Cancelar', danger = false }) {
    if (resolveConfirm) closeModal(false);
    modalTitle.textContent = title;
    modalMsg.textContent = message;
    modalOk.textContent = okText;
    modalCancel.textContent = cancelText;
    modalBox.classList.toggle('is-danger', danger);
    modalOk.className = danger ? 'btn danger' : 'btn primary';
    modalEl.hidden = false;
    requestAnimationFrame(() => modalEl.classList.add('open'));
    return new Promise(resolve => { resolveConfirm = resolve; });
  }

  modalOk.addEventListener('click', () => closeModal(true));
  modalCancel.addEventListener('click', () => closeModal(false));
  modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && resolveConfirm) closeModal(false); });

  /* ---------- Navegación ---------- */
  function go(view) {
    ui.view = view;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    window.scrollTo(0, 0);
    render();
  }
  function render() {
    ui.day = Loans.todayStr(); // re-sincroniza con la fecha real del dispositivo
    if (ui.view === 'home') renderHome();
    else if (ui.view === 'detail') renderDetail();
    else if (ui.view === 'settings') renderSettings();
    else updatePreview();
  }

  /* ---------- 1. Tablero ---------- */
  function renderHome() {
    const s = Loans.summary(db.loans, ui.day), pl = n => `${n} préstamo${n === 1 ? '' : 's'}`;
    $('#sum-today').textContent = Loans.money(s.hoy.sum);     $('#sum-today-n').textContent = pl(s.hoy.n);
    $('#sum-overdue').textContent = Loans.money(s.venc.sum);  $('#sum-overdue-n').textContent = pl(s.venc.n);
    $('#sum-street').textContent = Loans.money(s.calle.sum);  $('#sum-street-n').textContent = pl(s.calle.n);

    document.querySelectorAll('#filters .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === ui.filter));

    const items = Loans.filter(db.loans, ui.filter, ui.search, ui.day);
    $('#list').innerHTML = items.length ? items.map(card).join('')
      : `<div class="empty">${ui.search ? 'Sin resultados' : 'No hay préstamos en esta vista'}</div>`;
  }

  function card(l) {
    const st = Loans.status(l, ui.day);
    const info = st === 'pagado' ? `Cobrado: <b>${Loans.fmtDateTime(l.paidAt)}</b>` : `Vence: <b>${Loans.fmtDate(l.due)}</b>`;
    const actionBtn = st === 'pagado'
      ? `<button type="button" class="card-icon-btn trash" data-action="quick-delete" data-id="${l.id}" title="Eliminar" aria-label="Eliminar préstamo">🗑</button>`
      : `<button type="button" class="card-pay-btn" data-action="quick-pay" data-id="${l.id}">Pagado</button>`;
    return `<article class="card ${st}" data-action="open" data-id="${l.id}">
      <div class="card-top"><span class="card-name">${esc(l.name)}</span>
        <span class="badge ${st}">${Loans.statusText(l, ui.day)}</span></div>
      <div class="card-meta"><span>Prestado <b>${Loans.money(l.amount)}</b> · ${l.days}d</span>
        <span>Devolver <b>${Loans.money(l.total)}</b></span></div>
      <div class="card-meta card-foot"><span>${info}</span>${actionBtn}</div></article>`;
  }

  /* ---------- 2. Nuevo / Editar ---------- */
  function openForm(id = null) {
    ui.editId = id;
    const l = id ? find(id) : null;
    ui.days = l ? l.days : 15;
    $('#form-title').textContent = l ? 'Editar Préstamo' : 'Nuevo Préstamo';
    form.name.value = l ? l.name : '';
    form.phone.value = l ? l.phone : '';
    form.amount.value = l ? l.amount : '';
    form.pct.value = l ? l.pct : db.settings['pct' + ui.days];
    syncTerm();
    go('form');
  }
  function syncTerm() {
    document.querySelectorAll('#term button').forEach(b => b.classList.toggle('active', +b.dataset.days === ui.days));
  }
  function updatePreview() {
    const amount = parseFloat(form.amount.value) || 0, pct = parseFloat(form.pct.value) || 0;
    const { profit, total } = Loans.calc(amount, pct);
    const start = ui.editId && find(ui.editId) ? find(ui.editId).start : Loans.todayStr();
    $('#pv-profit').textContent = Loans.money(profit);
    $('#pv-total').textContent = Loans.money(total);
    $('#pv-start').textContent = Loans.fmtDate(start);
    $('#pv-due').textContent = Loans.fmtDate(Loans.addDays(start, ui.days));
  }
  function saveLoan(e) {
    e.preventDefault();
    const name = form.name.value.trim(), amount = parseFloat(form.amount.value), pct = parseFloat(form.pct.value);
    if (!name || !(amount > 0) || !(pct >= 0)) return toast('Revisá nombre, monto y porcentaje');
    const { profit, total } = Loans.calc(amount, pct);
    const fields = { name, phone: form.phone.value.trim(), amount, pct, days: ui.days, profit, total };

    if (ui.editId) {
      const l = find(ui.editId);
      Object.assign(l, fields, { due: Loans.addDays(l.start, ui.days) });
      persist(); toast('Cambios guardados'); ui.id = l.id; go('detail');
    } else {
      const start = Loans.todayStr();
      db.loans.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        ...fields, start, due: Loans.addDays(start, ui.days),
        status: 'active', paidAt: null, createdAt: new Date().toISOString() });
      persist(); toast('Préstamo guardado'); ui.filter = 'activos'; ui.search = ''; $('#search').value = ''; go('home');
    }
  }

  /* ---------- 3. Detalle ---------- */
  function renderDetail() {
    const l = find(ui.id);
    if (!l) return go('home');
    const st = Loans.status(l, ui.day), paid = l.status === 'paid';
    $('#detail').innerHTML = `
      <div class="detail-head"><h2>${esc(l.name)}</h2><span class="badge ${st}">${Loans.statusText(l, ui.day)}</span></div>
      <div class="glass detail">
        ${l.phone ? `<a class="tel" href="tel:${esc(l.phone)}">📞 ${esc(l.phone)}</a>` : '<span class="muted">Sin teléfono</span>'}
        <dl class="preview">
          <div><dt>Monto prestado</dt><dd>${Loans.money(l.amount)}</dd></div>
          <div><dt>Interés</dt><dd>${l.pct}% · ${l.days} días</dd></div>
          <div><dt>Ganancia</dt><dd class="cyan-t">${Loans.money(l.profit)}</dd></div>
          <div><dt>Total a devolver</dt><dd>${Loans.money(l.total)}</dd></div>
          <div><dt>Fecha de inicio</dt><dd>${Loans.fmtDate(l.start)}</dd></div>
          <div><dt>Vencimiento</dt><dd class="${st === 'vencido' ? 'red-t' : st === 'hoy' ? 'amber-t' : ''}">${Loans.fmtDate(l.due)}</dd></div>
          ${paid ? `<div style="grid-column:1/-1"><dt>Fecha y hora de cobro</dt><dd class="cyan-t">${Loans.fmtDateTime(l.paidAt)}</dd></div>` : ''}
        </dl>
      </div>
      ${paid ? '' : `
      <button class="btn success" data-action="pay">Marcar como Pagado</button>
      <div class="glass cal">
        <div class="label">Recordatorio en calendario</div>
        <div class="row">
          <input class="input" type="date" id="cal-date" value="${l.due}">
          <input class="input" type="time" id="cal-time" value="09:00">
        </div>
        <button class="btn ghost" data-action="calendar">📅 Agregar al calendario</button>
      </div>`}
      <div class="row" style="margin-top:12px">
        <button class="btn ghost" data-action="edit">Editar</button>
        <button class="btn danger" data-action="delete">Eliminar</button>
      </div>`;
  }

  async function markPaid() {
    const l = find(ui.id);
    if (!l) return;
    const ok = await confirmModal({
      title: 'Marcar como pagado',
      message: `¿Marcar como pagado el préstamo de ${l.name}?`,
      okText: 'Confirmar pago'
    });
    if (!ok) return;
    l.status = 'paid'; l.paidAt = new Date().toISOString(); // fecha y hora real del cobro
    persist(); toast('Cobro registrado ✔'); renderDetail();
  }
  async function deleteLoan() {
    const l = find(ui.id);
    if (!l) return;
    const ok = await confirmModal({
      title: 'Eliminar préstamo',
      message: `¿Eliminar definitivamente el préstamo de ${l.name}?`,
      okText: 'Eliminar',
      danger: true
    });
    if (!ok) return;
    db.loans = db.loans.filter(x => x.id !== l.id);
    persist(); toast('Préstamo eliminado'); go('home');
  }
  async function quickPay(id) {
    const l = find(id);
    if (!l || l.status === 'paid') return;
    const ok = await confirmModal({
      title: 'Marcar como pagado',
      message: `¿Marcar como pagado el préstamo de ${l.name}?`,
      okText: 'Confirmar pago'
    });
    if (!ok) return;
    l.status = 'paid'; l.paidAt = new Date().toISOString();
    persist(); toast('Cobro registrado ✔'); render();
  }
  async function quickDelete(id) {
    const l = find(id);
    if (!l) return;
    const ok = await confirmModal({
      title: 'Eliminar préstamo',
      message: `¿Eliminar definitivamente el préstamo de ${l.name}?`,
      okText: 'Eliminar',
      danger: true
    });
    if (!ok) return;
    db.loans = db.loans.filter(x => x.id !== l.id);
    persist(); toast('Préstamo eliminado'); render();
  }

  // Genera un .ics (funciona offline) con la fecha y hora elegidas.
  function addToCalendar() {
    const l = find(ui.id), d = $('#cal-date').value, t = $('#cal-time').value;
    if (!l || !d || !t) return toast('Elegí fecha y hora');
    const [y, mo, da] = d.split('-'), [h, mi] = t.split(':');
    const start = `${y}${mo}${da}T${h}${mi}00`;
    const end = new Date(+y, +mo - 1, +da, +h, +mi + 30);
    const p = n => String(n).padStart(2, '0');
    const endStr = `${end.getFullYear()}${p(end.getMonth() + 1)}${p(end.getDate())}T${p(end.getHours())}${p(end.getMinutes())}00`;
    const esc2 = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CuotaClick//Genesis SS//ES', 'BEGIN:VEVENT',
      `UID:${l.id}@cuotaclick`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART:${start}`, `DTEND:${endStr}`,
      `SUMMARY:${esc2('Cobrar a ' + l.name + ' · ' + Loans.money(l.total))}`,
      `DESCRIPTION:${esc2('CuotaClick · Tel: ' + (l.phone || '-') + ' · Total: ' + Loans.money(l.total))}`,
      'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Cobro', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'cobro-' + l.name.replace(/\W+/g, '_') + '.ics' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Evento generado');
  }

  /* ---------- 4. Ajustes ---------- */
  function renderSettings() {
    $('#set-pct15').value = db.settings.pct15;
    $('#set-pct30').value = db.settings.pct30;
    $('#last-backup').textContent = db.lastBackup
      ? 'Último respaldo: ' + Loans.fmtDateTime(db.lastBackup) : 'Todavía no guardaste ningún respaldo.';
  }
  function saveSettings() {
    const a = parseFloat($('#set-pct15').value), b = parseFloat($('#set-pct30').value);
    if (!(a >= 0) || !(b >= 0)) return toast('Porcentajes inválidos');
    db.settings.pct15 = a; db.settings.pct30 = b; persist(); toast('Porcentajes guardados');
  }
  function backup() { Storage.exportJSON(db); toast('Respaldo descargado'); if (ui.view === 'settings') renderSettings(); }
  async function importFile(file) {
    if (!file) return;
    try {
      const incoming = await Storage.importJSON(file);
      const ok = await confirmModal({
        title: 'Importar copia',
        message: `Se reemplazarán los datos actuales por la copia (${incoming.loans.length} préstamos). ¿Continuar?`,
        okText: 'Importar'
      });
      if (!ok) return;
      db = incoming; persist(); toast('Copia importada'); go('home');
    } catch (e) { toast('⚠ ' + e.message); }
    $('#import-file').value = '';
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]');
    if (f) { ui.filter = f.dataset.filter; return renderHome(); }

    const t = e.target.closest('[data-action]');
    if (!t) return;
    switch (t.dataset.action) {
      case 'new': return openForm();
      case 'settings': return go('settings');
      case 'open': ui.id = t.dataset.id; return go('detail');
      case 'back': return go(ui.view === 'form' && ui.editId ? 'detail' : 'home');
      case 'term':
        ui.days = +t.dataset.days; form.pct.value = db.settings['pct' + ui.days]; syncTerm(); return updatePreview();
      case 'pay': return markPaid();
      case 'quick-pay': e.stopPropagation(); return quickPay(t.dataset.id);
      case 'quick-delete': e.stopPropagation(); return quickDelete(t.dataset.id);
      case 'edit': return openForm(ui.id);
      case 'delete': return deleteLoan();
      case 'calendar': return addToCalendar();
      case 'save-settings': return saveSettings();
      case 'backup': return backup();
      case 'import': return $('#import-file').click();
    }
  });
  $('#search').addEventListener('input', e => { ui.search = e.target.value; renderHome(); });
  form.addEventListener('input', updatePreview);
  form.addEventListener('submit', saveLoan);
  $('#import-file').addEventListener('change', e => importFile(e.target.files[0]));

  // Re-sincroniza con la hora del dispositivo al volver a la app y cuando cambia el día.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  setInterval(() => { if (Loans.todayStr() !== ui.day && ui.view !== 'form') render(); }, 60000);

  render();
})();
