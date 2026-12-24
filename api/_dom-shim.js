// api/_dom-shim.js — поправки к linkedom, нужные коду страниц, который исполняется на сервере.
// В linkedom у <select> нет рабочего .value (запись не меняет выбор) — делаем как в браузере:
// значение = value выбранного <option> (по умолчанию первый), запись выбирает подходящий пункт.
export function fixSelectValue(window, document) {
  const proto = Object.getPrototypeOf(document.createElement('select'));
  const optValue = (o) => (o.hasAttribute('value') ? o.getAttribute('value') : o.textContent);
  Object.defineProperty(proto, 'value', {
    configurable: true,
    get() {
      const opts = [...this.querySelectorAll('option')];
      const sel = opts.find((o) => o.hasAttribute('selected')) || opts[0];
      return sel ? optValue(sel) : '';
    },
    set(v) {
      const opts = [...this.querySelectorAll('option')];
      const m = opts.find((o) => optValue(o) === String(v));
      if (!m) return;
      opts.forEach((o) => o.removeAttribute('selected'));
      m.setAttribute('selected', '');
    },
  });
  const chosen = (sel) => { const opts = [...sel.querySelectorAll('option')]; return opts.find((o) => o.hasAttribute('selected')) || opts[0]; };
  if (!('selectedOptions' in proto)) Object.defineProperty(proto, 'selectedOptions', { configurable: true, get() { const o = chosen(this); return o ? [o] : []; } });
  const tproto = Object.getPrototypeOf(document.createElement('table'));
  if (!('rows' in tproto)) Object.defineProperty(tproto, 'rows', { configurable: true, get() { return [...this.querySelectorAll('tr')].filter((r) => r.closest('table') === this); } });
  if (!('selectedIndex' in proto)) Object.defineProperty(proto, 'selectedIndex', { configurable: true, get() { const o = chosen(this); return o ? [...this.querySelectorAll('option')].indexOf(o) : -1; } });
}
