// Home "nuovo stile": micro animazioni e piccoli comportamenti. Nessuna dipendenza.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('hc-js');

  /* Comparsa al passaggio, disegni a tratto e contatori */
  const countUp = (el) => {
    const to = Number(el.dataset.hcCount);
    const from = Number(el.dataset.hcFrom || 0);
    if (reduce) { el.textContent = to; return; }
    const dur = 1600;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = from;
    requestAnimationFrame(step);
  };
  const targets = document.querySelectorAll('[data-hc-reveal], .hc-line, [data-hc-count]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.classList.add('is-in');
        if (en.target.dataset.hcCount) countUp(en.target);
        io.unobserve(en.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach((t) => io.observe(t));
  } else {
    targets.forEach((t) => t.classList.add('is-in'));
  }

  /* Intestazione che si compatta */
  const header = document.querySelector('[data-hc-header]');
  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 60);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Menu su schermi piccoli */
  const menuBtn = document.querySelector('[data-hc-menu]');
  const nav = document.getElementById('hc-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') !== 'true';
      menuBtn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
    });
  }

  /* Sottomenu: apertura con il pulsante (tastiera e touch), chiusura con Esc o clic fuori */
  const subs = [...document.querySelectorAll('.hc-has-sub')];
  const closeSubs = (except) => subs.forEach((li) => {
    if (li === except) return;
    li.classList.remove('is-open');
    li.querySelector('.hc-sub-toggle').setAttribute('aria-expanded', 'false');
  });
  subs.forEach((li) => {
    const btn = li.querySelector('.hc-sub-toggle');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !li.classList.contains('is-open');
      closeSubs(li);
      li.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    li.addEventListener('focusout', (e) => { if (!li.contains(e.relatedTarget) && window.innerWidth > 1260) { li.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); } });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.hc-has-sub')) closeSubs(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = subs.find((li) => li.classList.contains('is-open'));
    if (open) { closeSubs(); open.querySelector('.hc-sub-toggle').focus(); e.stopImmediatePropagation(); }
  });

  /* Collage: le foto scorrono appena, a velocità diverse */
  const drift = [...document.querySelectorAll('[data-hc-drift]')];
  if (drift.length && !reduce) {
    let ticking = false;
    const apply = () => {
      ticking = false;
      if (window.innerWidth < 760) { drift.forEach((d) => (d.style.transform = '')); return; }
      for (const d of drift) {
        const r = d.parentElement.getBoundingClientRect();
        const off = (r.top + r.height / 2 - window.innerHeight / 2) * Number(d.dataset.hcDrift);
        d.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
      }
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(apply); } }, { passive: true });
    window.addEventListener('resize', apply);
    apply();
  }

  /* Schede "La parrocchia" */
  document.querySelectorAll('[data-hc-tabs]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
  });

  /* Agenda: frecce per scorrere le schede */
  const track = document.querySelector('[data-hc-track]');
  document.querySelectorAll('[data-hc-scroll]').forEach((b) =>
    b.addEventListener('click', () => {
      if (!track) return;
      const card = track.querySelector('.hc-card');
      const w = card ? card.getBoundingClientRect().width + 28 : 360;
      track.scrollBy({ left: Number(b.dataset.hcScroll) * w, behavior: reduce ? 'auto' : 'smooth' });
    })
  );

  /* Notizie: carosello con dissolvenza, avanza da solo finché non lo tocchi */
  const slider = document.querySelector('[data-hc-slider]');
  if (slider) {
    const slides = [...slider.querySelectorAll('[data-hc-slide]')];
    const cur = slider.querySelector('[data-hc-current]');
    let i = 0;
    let timer = null;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        const on = k === i;
        s.classList.toggle('is-on', on);
        s.setAttribute('aria-hidden', String(!on));
        s.querySelectorAll('a').forEach((a) => (a.tabIndex = on ? 0 : -1));
      });
      if (cur) cur.textContent = i + 1;
    };
    const stop = () => { clearInterval(timer); timer = null; };
    slider.querySelector('[data-hc-prev]').addEventListener('click', () => { stop(); show(i - 1); });
    slider.querySelector('[data-hc-next]').addEventListener('click', () => { stop(); show(i + 1); });
    slider.addEventListener('focusin', stop);
    slider.addEventListener('mouseenter', stop);
    show(0);
    if (!reduce && slides.length > 1) timer = setInterval(() => show(i + 1), 7000);
  }
})();
