/* ===== storage.js · persistencia local + respaldo .json ===== */
const Storage = (() => {
  const KEY = 'cuotaclick_v1';
  const DEFAULTS = () => ({ version: 1, settings: { pct15: 10, pct30: 20 }, loans: [], lastBackup: null });

  // Carga desde localStorage; si no hay nada (o está dañado) devuelve datos vacíos.
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? normalize(JSON.parse(raw)) : DEFAULTS();
    } catch (e) { console.error('Error leyendo datos', e); return DEFAULTS(); }
  }

  // Guarda todo el estado. Devuelve true/false según haya funcionado.
  function save(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { console.error('Error guardando', e); return false; }
  }

  // Completa campos faltantes y valida la forma básica.
  function normalize(d) {
    if (!d || !Array.isArray(d.loans)) throw new Error('Archivo de copia inválido');
    const base = DEFAULTS();
    return { version: 1, settings: { ...base.settings, ...(d.settings || {}) },
             loans: d.loans, lastBackup: d.lastBackup || null };
  }

  // Descarga una copia .json con fecha en el nombre.
  function exportJSON(db) {
    db.lastBackup = new Date().toISOString();
    save(db);
    const name = 'cuotaclick-respaldo-' + db.lastBackup.slice(0, 10) + '.json';
    const url = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Lee un archivo .json elegido por el usuario → Promise con el estado validado.
  function importJSON(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => { try { resolve(normalize(JSON.parse(r.result))); } catch (e) { reject(e); } };
      r.onerror = () => reject(new Error('No se pudo leer el archivo'));
      r.readAsText(file);
    });
  }

  return { load, save, exportJSON, importJSON };
})();
