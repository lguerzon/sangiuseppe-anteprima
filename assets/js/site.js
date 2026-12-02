/* Interazioni del prototipo. Nessuna libreria esterna, nessun invio di dati. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const params = new URLSearchParams(location.search);

  /* ---------- Menu mobile ---------- */
  const toggle = $('.menu-toggle');
  const nav = $('#menu-principale');
  if (toggle && nav) {
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      $('.menu-label', toggle).textContent = open ? 'Chiudi' : 'Menu';
    };
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      setOpen(open);
      if (open) { const first = $('a', nav); first && first.focus(); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 961px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
  }

  /* ---------- Pannello di revisione ---------- */
  const review = $('#pannello-revisione');
  if (review) {
    let opener = null;
    $$('[data-open-review]').forEach((b) => b.addEventListener('click', () => { opener = b; review.showModal(); }));
    $$('[data-close-review]', review).forEach((b) => b.addEventListener('click', () => review.close()));
    review.addEventListener('close', () => opener && opener.focus());
    review.addEventListener('click', (e) => { if (e.target === review) review.close(); });
    const tabs = $$('[role="tab"]', review);
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
      tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') select(tabs[(i + 1) % tabs.length]);
        if (e.key === 'ArrowLeft') select(tabs[(i - 1 + tabs.length) % tabs.length]);
      });
    });
  }

  /* ---------- Filtri a pulsanti (gruppi, notizie) ---------- */
  function chipFilter(bar, attr, items, onApply) {
    const chips = $$('.chip', bar);
    const apply = (val) => {
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset[attr] === val)));
      onApply(val);
    };
    chips.forEach((c) => c.addEventListener('click', () => apply(c.dataset[attr])));
    return apply;
  }
  const groupBar = $('[data-filter-groups]');
  if (groupBar) {
    const status = $('[data-filter-status]');
    chipFilter(groupBar, 'area', null, (val) => {
      let n = 0;
      $$('[data-area-block]').forEach((b) => {
        const show = !val || b.dataset.areaBlock === val;
        b.hidden = !show;
        if (show) n += $$('.group-card', b).length;
      });
      status.textContent = `${n} ${n === 1 ? 'gruppo mostrato' : 'gruppi mostrati'}`;
    });
  }
  const newsBar = $('[data-filter-news]');
  if (newsBar) {
    const status = $('[data-filter-status]');
    const empty = $('[data-news-empty]');
    chipFilter(newsBar, 'group', null, (val) => {
      let n = 0;
      $$('.news-card').forEach((c) => { const show = !val || (c.dataset.groups || '').split(' ').includes(val); c.hidden = !show; if (show) n++; });
      empty.hidden = n > 0;
      status.textContent = `${n} ${n === 1 ? 'proposta mostrata' : 'proposte mostrate'}`;
    });
  }

  /* ---------- Come fare per ---------- */
  const faqFilter = $('[data-faq-filter]');
  if (faqFilter) {
    const items = $$('.faq');
    const status = $('[data-faq-status]');
    const empty = $('[data-faq-empty]');
    faqFilter.addEventListener('input', () => {
      const q = norm(faqFilter.value.trim());
      let n = 0;
      items.forEach((d) => {
        const show = !q || norm(d.textContent).includes(q);
        d.hidden = !show;
        if (show) n++;
        if (q && show) d.open = true;
      });
      empty.hidden = n > 0;
      status.textContent = q ? `${n} ${n === 1 ? 'richiesta trovata' : 'richieste trovate'}` : `${items.length} richieste`;
    });
    $$('[data-faq-toggle]').forEach((b) => b.addEventListener('click', () => {
      const open = b.dataset.faqToggle === 'open';
      items.forEach((d) => { if (!d.hidden) d.open = open; });
    }));
    const openFromHash = () => {
      const t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t && t.tagName === 'DETAILS') { t.open = true; $('summary', t).focus(); }
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  }

  /* ---------- Ricerca ---------- */
  const searchResults = $('[data-search-results]');
  if (searchResults) {
    const input = $('#q');
    const status = $('[data-search-status]');
    const empty = $('[data-search-empty]');
    const index = window.SEARCH_INDEX || [];
    const highlight = (text, terms) => {
      let out = escHtml(text);
      terms.forEach((t) => {
        if (t.length < 2) return;
        const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
        out = out.replace(re, '<mark>$1</mark>');
      });
      return out;
    };
    const run = (q) => {
      const terms = norm(q).split(/\s+/).filter(Boolean);
      searchResults.innerHTML = '';
      if (!terms.length) { status.textContent = ''; empty.hidden = true; return; }
      const scored = index
        .map((it) => {
          const t = norm(it.t), x = norm(it.x);
          let s = 0;
          for (const term of terms) {
            if (t.includes(term)) s += 10;
            else if (x.includes(term)) s += 2;
            else return null;
          }
          return { it, s };
        })
        .filter(Boolean)
        .sort((a, b) => b.s - a.s);
      status.textContent = scored.length ? `${scored.length} ${scored.length === 1 ? 'risultato' : 'risultati'} per “${q}”` : '';
      empty.hidden = scored.length > 0;
      const raw = q.split(/\s+/).filter(Boolean);
      scored.slice(0, 30).forEach(({ it }) => {
        const li = document.createElement('li');
        li.innerHTML = `<p class="result-kind">${escHtml(it.k)}</p><h2><a class="stretched" href="${escHtml(it.u)}"${it.dl ? ' download' : ''}${it.nt ? ' target="_blank" rel="noopener"' : ''}>${highlight(it.t, raw)}</a></h2><p>${highlight(it.d || '', raw)}</p>`;
        searchResults.appendChild(li);
      });
    };
    const q0 = params.get('q') || '';
    input.value = q0;
    run(q0);
    $('[data-search-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
      run(q);
    });
    let t;
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => run(input.value.trim()), 200); });
  }

  /* ---------- Agenda ---------- */
  const agenda = $('[data-agenda]');
  if (agenda) {
    const data = JSON.parse($('#dati-agenda').textContent);
    const ref = agenda.dataset.ref; // 2026-11-24, data fissa della demo
    const results = $('[data-agenda-results]');
    const empty = $('[data-agenda-empty]');
    const statusEl = $('[data-agenda-status]');
    const label = $('[data-period-label]');
    const groupSel = $('[data-group-filter]');
    const TZ = { timeZone: 'Europe/Rome' };
    const fmtMonth = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', ...TZ });
    const fmtLong = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...TZ });
    const fmtTime = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', ...TZ });
    const fmtDay = new Intl.DateTimeFormat('it-IT', { day: 'numeric', ...TZ });
    const fmtMon = new Intl.DateTimeFormat('it-IT', { month: 'short', ...TZ });
    const ymd = (iso) => new Intl.DateTimeFormat('en-CA', TZ).format(new Date(iso));
    const [ry, rm] = ref.split('-').map(Number);
    const valid = (m) => /^\d{4}-\d{2}$/.test(m || '');
    const state = {
      view: params.get('vista') === 'calendario' ? 'calendario' : 'elenco',
      month: valid(params.get('mese')) ? params.get('mese') : `${ry}-${String(rm).padStart(2, '0')}`,
      group: data.some((d) => d.group === params.get('gruppo')) ? params.get('gruppo') : ''
    };
    const ICON = (n) => {
      const p = { calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', people: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0111 0"/><circle cx="17" cy="9.5" r="2.4"/><path d="M15.5 14.3A4.5 4.5 0 0120.5 19"/>', info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>' }[n];
      return `<svg class="ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    };
    const card = (e) => `<article class="event-card has-flyer">
        <div class="event-flyer">${e.flyer}</div>
        <div class="event-body"><span class="tag tag-demo">${ICON('info')}${escHtml(e.label)}</span>
          <h2 class="event-title"><a class="stretched" href="${e.path}">${escHtml(e.title)}</a></h2>
          <ul class="event-meta">
            <li>${ICON('calendar')}<span>${fmtLong.format(new Date(e.start))}</span></li>
            <li>${ICON('clock')}<span>${e.end ? fmtTime.format(new Date(e.start)) + '–' + fmtTime.format(new Date(e.end)) : 'dalle ' + fmtTime.format(new Date(e.start))}</span></li>
            <li>${ICON('pin')}<span>${escHtml(e.location)}</span></li>
            ${e.groupTitle ? `<li>${ICON('people')}<span>${escHtml(e.groupTitle)}</span></li>` : ''}
          </ul></div></article>`;

    function calendar(year, month, items) {
      const first = new Date(Date.UTC(year, month - 1, 1));
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const offset = (first.getUTCDay() + 6) % 7; // lunedì = 0
      const byDay = {};
      items.forEach((e) => { const k = ymd(e.start); (byDay[k] = byDay[k] || []).push(e); });
      const head = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((d) => `<th scope="col">${d}</th>`).join('');
      let cells = '', row = '';
      for (let i = 0; i < offset; i++) row += '<td class="out"></td>';
      for (let d = 1; d <= days; d++) {
        const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const evs = byDay[key] || [];
        const isRef = key === ref;
        row += `<td class="${isRef ? 'today' : ''}"><span class="d">${d}</span>${isRef ? '<span class="today-label">data demo</span>' : ''}${evs.map((e) => `<a href="${e.path}" title="${escHtml(e.title)}">${fmtTime.format(new Date(e.start))} ${escHtml(e.title)}</a>`).join('')}</td>`;
        if ((offset + d) % 7 === 0) { cells += `<tr>${row}</tr>`; row = ''; }
      }
      if (row) { const rem = 7 - ((offset + days) % 7); for (let i = 0; i < rem && rem < 7; i++) row += '<td class="out"></td>'; cells += `<tr>${row}</tr>`; }
      return `<table class="cal"><caption class="sr-only">Calendario di ${fmtMonth.format(first)}</caption><thead><tr>${head}</tr></thead><tbody>${cells}</tbody></table>
        <div class="cal-list-mobile"><div class="event-list">${items.map(card).join('')}</div></div>`;
    }

    function render(push) {
      const [y, m] = state.month.split('-').map(Number);
      label.textContent = fmtMonth.format(new Date(Date.UTC(y, m - 1, 15)));
      $$('[data-view]', agenda).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
      groupSel.value = state.group;
      const items = data
        .filter((e) => ymd(e.start).startsWith(state.month))
        .filter((e) => !state.group || e.group === state.group)
        .sort((a, b) => a.start.localeCompare(b.start));
      empty.hidden = items.length > 0;
      if (state.view === 'elenco') results.innerHTML = items.length ? `<div class="event-list">${items.map(card).join('')}</div>` : '';
      else results.innerHTML = calendar(y, m, items);
      statusEl.textContent = `${items.length} ${items.length === 1 ? 'appuntamento' : 'appuntamenti'} in ${label.textContent}${state.group ? ' per ' + groupSel.options[groupSel.selectedIndex].text : ''}.`;
      if (push) {
        const p = new URLSearchParams();
        if (state.view !== 'elenco') p.set('vista', state.view);
        if (state.month !== `${ry}-${String(rm).padStart(2, '0')}`) p.set('mese', state.month);
        if (state.group) p.set('gruppo', state.group);
        history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
      }
    }
    $$('[data-view]', agenda).forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.view; render(true); }));
    $$('[data-period]', agenda).forEach((b) => b.addEventListener('click', () => {
      let [y, m] = state.month.split('-').map(Number);
      m += Number(b.dataset.period);
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      state.month = `${y}-${String(m).padStart(2, '0')}`;
      render(true);
    }));
    groupSel.addEventListener('change', () => { state.group = groupSel.value; render(true); });
    $('[data-reset]', agenda).addEventListener('click', () => {
      state.view = 'elenco'; state.month = `${ry}-${String(rm).padStart(2, '0')}`; state.group = '';
      render(true);
    });
    render(false);
  }

  /* ---------- Modulo contatti (simulazione) ---------- */
  const form = $('[data-contact-form]');
  if (form) {
    const motivo = $('#f-motivo', form);
    const summary = $('[data-error-summary]', form);
    const result = $('[data-form-result]', form);
    const unknown = $('[data-date-unknown]', form);
    const approx = $('[data-approx]', form);
    const dateSac = $('#f-data-sacramento', form);
    const groupOf = (v) => (v.startsWith('certificato-') ? 'certificato' : v);
    const update = () => {
      const g = groupOf(motivo.value);
      $$('.conditional', form).forEach((el) => { el.hidden = el.dataset.when !== g; });
    };
    const req = params.get('richiesta');
    if (req && $(`option[value="${CSS.escape(req)}"]`, motivo)) motivo.value = req;
    motivo.addEventListener('change', () => { update(); result.hidden = true; });
    update();
    unknown.addEventListener('change', () => {
      dateSac.disabled = unknown.checked;
      if (unknown.checked) { dateSac.value = ''; clearError(dateSac); }
      approx.hidden = !unknown.checked;
    });
    const errEl = (input) => $('#e-' + input.id.replace(/^f-/, ''), form);
    function setError(input, msg) {
      const el = errEl(input);
      input.setAttribute('aria-invalid', 'true');
      if (el) { el.textContent = msg; el.hidden = false; input.setAttribute('aria-describedby', el.id); }
    }
    function clearError(input) {
      const el = errEl(input);
      input.removeAttribute('aria-invalid');
      if (el) { el.hidden = true; el.textContent = ''; }
    }
    $$('input, select, textarea', form).forEach((i) => i.addEventListener('input', () => { if (i.getAttribute('aria-invalid')) clearError(i); }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      result.hidden = true;
      const g = groupOf(motivo.value);
      const errors = [];
      const check = (input, ok) => { if (ok) clearError(input); else { setError(input, input.dataset.msg); errors.push(input); } };
      $$('[required]', form).forEach((i) => {
        let ok = i.value.trim() !== '';
        if (ok && i.type === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim());
        check(i, ok);
      });
      $$('[data-required-when]', form).forEach((i) => {
        const when = i.dataset.requiredWhen;
        if (when === 'certificato-data') {
          if (g === 'certificato' && !unknown.checked) check(i, i.value.trim() !== ''); else clearError(i);
        } else if (when === g) check(i, i.value.trim() !== '');
        else clearError(i);
      });
      if (errors.length) {
        summary.innerHTML = `<p><strong>Controlla ${errors.length === 1 ? 'un campo' : errors.length + ' campi'}:</strong></p><ul>${errors.map((i) => `<li><a href="#${i.id}">${escHtml(i.dataset.msg)}</a></li>`).join('')}</ul>`;
        summary.hidden = false;
        $$('a', summary).forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); const t = document.getElementById(a.getAttribute('href').slice(1)); t.focus(); }));
        summary.focus();
        return;
      }
      summary.hidden = true;
      // Simulazione: nessun invio, nessun salvataggio. I campi restano compilati.
      result.hidden = false;
      result.focus();
    });
  }

  /* ---------- Mappe Google: si caricano solo dopo un clic ---------- */
  $$('[data-map]').forEach((box) => {
    const btn = $('[data-map-load]', box);
    btn && btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = box.dataset.src;
      f.title = box.dataset.title;
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.setAttribute('allowfullscreen', '');
      box.innerHTML = '';
      box.appendChild(f);
      box.classList.add('is-loaded');
    });
  });

  /* ---------- Archivio del coro: password semplice (solo dimostrativa) ---------- */
  const hash = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return String(h); };
  const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* non disponibile */ } };
  $$('[data-gate]').forEach((g) => {
    const open = () => {
      const tpl = $('template[data-gate-content]', g);
      g.replaceWith(tpl.content.cloneNode(true));
      bindPrint();
    };
    if (ssGet('archivio-coro') === g.dataset.pwdHash) { open(); return; }
    const form = $('[data-gate-form]', g);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $('input', form).value;
      if (hash(v) === g.dataset.pwdHash) { ssSet('archivio-coro', g.dataset.pwdHash); open(); const h = $('main h2'); h && h.setAttribute('tabindex', '-1'); h && h.focus(); }
      else { $('[data-gate-error]', form).hidden = false; $('input', form).setAttribute('aria-invalid', 'true'); $('input', form).focus(); }
    });
  });

  /* ---------- Stampa della scaletta ---------- */
  function bindPrint() { $$('[data-print]').forEach((b) => { if (!b.dataset.bound) { b.dataset.bound = '1'; b.addEventListener('click', () => window.print()); } }); }
  bindPrint();

  /* ---------- Filtro di elenchi semplici (canti) ---------- */
  $$('[data-list-filter]').forEach((inp) => {
    const list = $(inp.dataset.listFilter);
    const items = $$('li', list);
    const status = $('[data-list-status]');
    const empty = $('[data-list-empty]');
    inp.addEventListener('input', () => {
      const q = norm(inp.value.trim()); let n = 0;
      items.forEach((li) => { const ok = !q || norm(li.dataset.filterText).includes(q); li.hidden = !ok; if (ok) n++; });
      status.textContent = `${n} ${n === 1 ? 'canto' : 'canti'}`;
      empty.hidden = n > 0;
    });
  });

  /* ---------- Home con ricerca: risultati in tempo reale ---------- */
  const liveInput = $('[data-live-input]');
  if (liveInput) {
    const out = $('[data-live-results]');
    const st = $('[data-live-status]');
    const idx = window.SEARCH_INDEX || [];
    const runLive = () => {
      const q = liveInput.value.trim();
      const terms = norm(q).split(/\s+/).filter(Boolean);
      if (!terms.length) { out.hidden = true; out.innerHTML = ''; st.textContent = ''; return; }
      const res = idx.map((it) => {
        const t = norm(it.t), x = norm(it.x); let sc = 0;
        for (const term of terms) { if (t.includes(term)) sc += 10; else if (x.includes(term)) sc += 2; else return null; }
        return { it, sc };
      }).filter(Boolean).sort((a, b) => b.sc - a.sc);
      out.hidden = false;
      out.innerHTML = res.length
        ? res.slice(0, 8).map(({ it }) => `<li><a href="${escHtml(it.u)}"${it.nt ? ' target="_blank" rel="noopener"' : ''}${it.dl ? ' download' : ''}><span class="result-kind">${escHtml(it.k)}</span><span class="ask-title">${escHtml(it.t)}</span><span class="ask-desc">${escHtml(it.d || '')}</span></a></li>`).join('') +
          (res.length > 8 ? `<li class="ask-more"><a href="/sangiuseppe-anteprima/cerca?q=${encodeURIComponent(q)}">Vedi tutti i ${res.length} risultati</a></li>` : '')
        : `<li class="ask-empty">Nessun risultato per “${escHtml(q)}”. Prova con un’altra parola o <a href="/sangiuseppe-anteprima/contatti">scrivi alla segreteria</a>.</li>`;
      st.textContent = res.length ? `${res.length} risultati` : 'Nessun risultato';
    };
    liveInput.addEventListener('input', runLive);
    $$('[data-suggest]').forEach((b) => b.addEventListener('click', () => { liveInput.value = b.dataset.suggest; runLive(); liveInput.focus(); }));
  }

  /* ---------- Area riservata (demo) ---------- */
  const login = $('[data-login-demo]');
  if (login) {
    const st = $('[data-login-state]', login);
    const start = $('[data-login-start]', login);
    start.addEventListener('click', () => { st.hidden = false; start.hidden = true; st.focus(); });
    $('[data-login-exit]', login).addEventListener('click', () => { st.hidden = true; start.hidden = false; start.focus(); });
  }
})();
