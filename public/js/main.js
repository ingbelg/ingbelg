/* INGBELG — interacties */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Herkomst meenemen tijdens het bezoek ----------
     Klikt iemand vanaf een advertentie door naar een andere pagina van de site, dan gaan de kenmerken uit de
     adresbalk mee in de link, zodat het formulier ze nog kent. Niets opgeslagen op het toestel. */
  var hereParams = new URLSearchParams(window.location.search);
  var carriedParams = ['utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'gbraid', 'wbraid', 'oppref']
    .filter(function (k) { return hereParams.get(k); });
  if (carriedParams.length) {
    var carryOver = function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.origin !== window.location.origin || a.pathname === window.location.pathname) return;
      if (/\.[a-z0-9]+$/i.test(a.pathname)) return; /* bestanden, geen pagina's */
      var url = new URL(a.href);
      carriedParams.forEach(function (k) { if (!url.searchParams.has(k)) url.searchParams.set(k, hereParams.get(k)); });
      a.href = url.href;
    };
    document.addEventListener('click', carryOver, true);
    document.addEventListener('auxclick', carryOver, true);
  }

  /* ---------- Hero-video: niet laden bij Save-Data (T-08) ---------- */
  var heroVideo = $('#heroVideo');
  if (heroVideo && navigator.connection && navigator.connection.saveData) {
    heroVideo.removeAttribute('autoplay');
    heroVideo.querySelectorAll('source').forEach(function (s) { s.remove(); });
  }

  /* ---------- Jaartal in footer ---------- */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Sticky header ---------- */
  var header = $('#header');
  var onScroll = function () {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobiel menu ---------- */
  var burger = $('#burger');
  var nav = $('#nav');
  var closeNav = function () {
    nav.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };
  if (burger && nav) burger.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  });
  /* Menu-links: eerst het menu sluiten en de scroll-blokkade opheffen, DAN pas scrollen.
     Het native anker-gedrag start de scroll in dezelfde tik waarin body-overflow wisselt en
     kan dan wegvallen (vooral op mobiel, zodra de pagina al ver gescrold is). Daarom sturen
     we de scroll zelf aan, en controleren we na afloop of het doel echt bovenaan staat:
     lazy afbeeldingen/widgets boven het doel kunnen de pagina onderweg langer maken. */
  var reduceMotionNav = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var jumpTo = function (target, smooth) {
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  };
  $$('#nav a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href') || '';
      var target = href.length > 1 && href.charAt(0) === '#' ? document.getElementById(href.slice(1)) : null;
      closeNav();
      if (a.hasAttribute('data-offerte') && e.defaultPrevented) return; // offertevenster (offerte.js) neemt over
      if (!target) return; // tel:, mailto: ... — laat de browser het afhandelen
      e.preventDefault();

      var stop = false;
      var cancel = function () { stop = true; };
      ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, cancel, { passive: true, once: true }); });

      var settle = function () {
        if (stop) return;
        var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        if (Math.abs(target.getBoundingClientRect().top - pad) > 6) jumpTo(target, false);
      };
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          jumpTo(target, !reduceMotionNav);
          if (history.pushState) history.pushState(null, '', href);
          setTimeout(settle, 1000);
          setTimeout(settle, 2000);
        });
      });
    });
  });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav && nav.classList.contains('is-open')) closeNav();
  });

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var sibs = Array.prototype.slice.call(el.parentNode.children).filter(function (n) {
          return n.classList && n.classList.contains('reveal');
        });
        el.style.transitionDelay = Math.min(sibs.indexOf(el), 6) * 90 + 'ms';
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Tellers (T-02) ----------
     De HTML draagt altijd al de finale waarde als tekst (zichtbaar voor Google,
     bots en JS-loze bezoekers). Enkel als JS werkt én de gebruiker geen
     prefers-reduced-motion heeft, zetten we 'm terug op 0 en laten 'm oplopen
     zodra het blok in beeld komt. */
  var counters = $$('.count[data-count]');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var runCounter = function (el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var suffix = el.getAttribute('data-suffix') || '';
    var dur = 1600, t0 = null;
    var step = function (ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!reduceMotion && 'IntersectionObserver' in window && counters.length) {
    counters.forEach(function (el) { el.textContent = '0'; });
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { runCounter(en.target); cio.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- Actieve nav-link ---------- */
  var sections = $$('section[id]');
  var navLinks = $$('.nav > ul > li > a');
  var setActive = function () {
    var pos = window.scrollY + 140, current = 'top';
    sections.forEach(function (s) { if (s.offsetTop <= pos) current = s.id; });
    navLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + current);
    });
  };
  setActive();
  window.addEventListener('scroll', setActive, { passive: true });

  /* ---------- FAQ: één item tegelijk open ---------- */
  var faqItems = $$('#faqList .faq__item');
  faqItems.forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (!item.open) return;
      faqItems.forEach(function (o) { if (o !== item) o.open = false; });
    });
  });

  /* ---------- Voor/na sliders ---------- */
  $$('.ba__slider').forEach(function (slider) {
    var range = $('.ba__range', slider);
    var after = $('.ba__img--after', slider);
    var handle = $('.ba__handle', slider);
    if (!range || !after || !handle) return;
    var updateBa = function () {
      var v = range.value;
      after.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
      handle.style.left = v + '%';
    };
    range.addEventListener('input', updateBa);
    updateBa();
  });

  /* ---------- Lightbox ---------- */
  if (document.getElementById('lightbox')) {
  var figures = $$('#gallery .gal');
  var opener = null;
  var lb = $('#lightbox'), lbImg = $('#lbImg'), lbCount = $('#lbCount');
  var idx = 0;

  var show = function (i) {
    idx = (i + figures.length) % figures.length;
    var img = figures[idx].querySelector('img');
    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbCount.textContent = (idx + 1) + ' / ' + figures.length;
  };
  var openLb = function (i) {
    show(i);
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  var closeLb = function () {
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (opener) { opener.focus(); opener = null; }
  };

  figures.forEach(function (f, i) {
    f.addEventListener('click', function () { openLb(i); });
  });
  /* Knoppen met data-lb (pagina /realisaties): bladeren binnen dezelfde werf. */
  $$('[data-lb]').forEach(function (b) {
    b.addEventListener('click', function () {
      figures = $$('[data-lb]', b.closest('[data-lb-groep]') || document);
      openLb(figures.indexOf(b));
      opener = b;
      $('#lbClose').focus();
    });
  });
  $('#lbClose').addEventListener('click', closeLb);
  $('#lbPrev').addEventListener('click', function (e) { e.stopPropagation(); show(idx - 1); });
  $('#lbNext').addEventListener('click', function (e) { e.stopPropagation(); show(idx + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  window.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });

  }

  /* ---------- Predvybor dienst (T-12) ----------
     Via delegatie: ook knoppen die later verschijnen (resultaat van de calculator) tellen mee.
     Knoppen in het offertevenster regelt public/js/offerte.js zelf. */
  var dienstSelect = $('#offerteForm select[name="dienst"]');
  var sourceBlockField = $('#offerteForm input[name="source_block"]');
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-service]');
    if (!a || a.closest('.ovl') || a.hasAttribute('data-offerte')) return;
    var service = a.getAttribute('data-service');
    if (dienstSelect) {
      var match = Array.prototype.find.call(dienstSelect.options, function (o) { return o.value === service; });
      if (match) dienstSelect.value = service;
    }
    if (sourceBlockField) sourceBlockField.value = service;
    if (service === 'Premie-check' && window.ingbelgTrack) window.ingbelgTrack('premie_check_to_form');
  });

  /* ---------- Aanvraag versturen (gedeeld door het formulier en het offertevenster) ---------- */

  /* Herkomst van de bezoeker uit de adresbalk (UTM, Google Ads-klik, ChatGPT-advertentie).
     Enkel gelezen bij het versturen, niets opgeslagen op het toestel. */
  var trafficSource = function () {
    var q = new URLSearchParams(window.location.search);
    var parts = ['utm_source', 'utm_medium', 'utm_campaign'].map(function (k) { return q.get(k) || ''; }).filter(Boolean);
    var clicks = [];
    if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) clicks.push('Google Ads-klik');
    if (q.get('oppref')) clicks.push('ChatGPT-advertentie');
    var out = parts.join(' / ') + (clicks.length ? (parts.length ? ' ' : '') + '(' + clicks.join(', ') + ')' : '');
    return out.slice(0, 200);
  };

  /* Klikcode van Google Ads (gclid/gbraid/wbraid) uit de adresbalk, zodat een aanvraag later aan de juiste
     advertentieklik gekoppeld kan worden (offline conversie). Enkel gelezen bij het versturen. */
  var clickCode = function () {
    var q = new URLSearchParams(window.location.search);
    var key = ['gclid', 'gbraid', 'wbraid'].filter(function (k) { return q.get(k); })[0];
    return key ? key + ' ' + q.get(key).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 150) : '';
  };

  /* Terugval als de server de aanvraag niet kon versturen: het e-mailprogramma opent met de aanvraag. */
  var openMailto = function (payload) {
    var body =
      'Naam: ' + payload.naam + '\n' +
      'Telefoon: ' + payload.telefoon + '\n' +
      'E-mail: ' + (payload.email || '-') + '\n' +
      'Gemeente: ' + (payload.gemeente || '-') + '\n' +
      'Dienst: ' + payload.dienst + '\n\n' +
      'Project:\n' + (payload.bericht || '-');
    window.location.href = 'mailto:info@ingbelg.be'
      + '?subject=' + encodeURIComponent('Offerteaanvraag — ' + payload.dienst)
      + '&body=' + encodeURIComponent(body);
  };

  /* Verstuurt een aanvraag naar /api/contact. Vult herkomst en klikcode zelf aan.
     Belooft 'sent' (verstuurd) of 'mailto' (terugval geopend); meet lead_form_submit in beide gevallen. */
  var sendLead = function (payload, meta) {
    payload.herkomst = trafficSource();
    payload.klikcode = clickCode();
    var track = function () {
      if (window.ingbelgTrack) window.ingbelgTrack('lead_form_submit', { dienst: payload.dienst, formulier: (meta && meta.form) || 'pagina' });
    };
    return fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) throw new Error('server responded ' + res.status);
      return res.json();
    }).then(function (data) {
      // Geen e-mailprovider gekoppeld (delivered:false): de aanvraag is niet verstuurd. Toon dan geen
      // bedankt-bericht maar val terug op mailto, zodat er nooit stilzwijgend een aanvraag verloren gaat.
      if (data && data.delivered === false) { openMailto(payload); track(); return 'mailto'; }
      track();
      return 'sent';
    }).catch(function () {
      // Server niet bereikbaar (bv. statische hosting zonder /api) — terugval op mailto.
      openMailto(payload);
      track();
      return 'mailto';
    });
  };
  window.ingbelgLead = { send: sendLead };

  /* ---------- Formulier ---------- */
  if (document.getElementById('offerteForm')) {
  var form = $('#offerteForm');
  var msg = $('#formMsg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.className = 'cform__msg';
    msg.textContent = '';

    var ok = true;
    $$('input, select, textarea', form).forEach(function (f) {
      f.classList.remove('is-error');
      if (f.hasAttribute('required')) {
        var valid = f.type === 'checkbox' ? f.checked : f.value.trim() !== '';
        if (valid && f.type === 'email') valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.value.trim());
        if (!valid) { f.classList.add('is-error'); ok = false; }
      } else if (f.type === 'email' && f.value.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.value.trim())) {
        f.classList.add('is-error'); ok = false;
      }
    });

    if (!ok) {
      msg.className = 'cform__msg err';
      msg.textContent = 'Vul alstublieft alle verplichte velden correct in.';
      return;
    }

    var d = new FormData(form);
    var payload = {
      naam: d.get('naam'),
      telefoon: d.get('telefoon'),
      email: d.get('email'),
      gemeente: d.get('gemeente') || '',
      dienst: d.get('dienst'),
      timing: d.get('timing') || '',
      bericht: d.get('bericht') || '',
      website: d.get('website') || '',
      source_block: d.get('source_block') || '',
      premie_summary: d.get('premie_summary') || ''
    };

    msg.className = 'cform__msg';
    msg.textContent = 'Verzenden…';

    sendLead(payload, { form: 'pagina' }).then(function (how) {
      msg.className = 'cform__msg ok';
      msg.textContent = how === 'mailto'
        ? 'Bedankt, ' + payload.naam + '. Uw e-mailprogramma opent met de aanvraag. We bellen u binnen 1 werkdag terug op ' + payload.telefoon + '.'
        : 'Bedankt, ' + payload.naam + '. We bellen u binnen 1 werkdag terug op ' + payload.telefoon + '. Dringend? Bel +32 488 87 60 61.';
      form.reset();
    });
  });
  }
})();
