/* INGBELG — Offertevenster (markup: src/components/site/OfferteModal.astro, <template id="offerteTpl">).
   Opent op elke knop met data-offerte ("" = keuzemenu, "premie", "quiz", "bel"); zonder JS gaan die
   knoppen gewoon naar #contact. Aanvragen gaan via window.ingbelgLead.send (main.js) → /api/contact.
   Metingen (enkel met toestemming, via ingbelgTrack): offerte_open, offerte_keuze, offerte_contactstap,
   lead_form_submit (formulier: venster-vragenlijst / venster-terugbellen), premie_check_complete. */
(function () {
  'use strict';

  var tpl = document.getElementById('offerteTpl');
  if (!tpl || !('content' in tpl)) return;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var track = function (name, params) { if (window.ingbelgTrack) window.ingbelgTrack(name, params || {}); };

  /* Welke vragen volgen na de keuze in stap 1. */
  var FLOWS = {
    herstel: ['dienst', 'daktype', 'dringend', 'contact'],
    hellend: ['dienst', 'grootte', 'asbest', 'timing', 'contact'],
    plat: ['dienst', 'grootte', 'asbest', 'timing', 'contact'],
    isolatie: ['dienst', 'daktype', 'grootte', 'asbest', 'timing', 'contact'],
    asbest: ['dienst', 'daktype', 'grootte', 'timing', 'contact'],
    gevel: ['dienst', 'grootte', 'timing', 'contact'],
    timmer: ['dienst', 'timing', 'contact'],
    zon: ['dienst', 'timing', 'contact'],
    anders: ['dienst', 'daktype', 'timing', 'contact']
  };
  var ROOF = { herstel: 1, hellend: 1, plat: 1, isolatie: 1, asbest: 1, anders: 1 };
  var LABELS = { daktype: 'Type dak', grootte: 'Oppervlakte', asbest: 'Asbest', dringend: 'Dringend', timing: 'Start' };

  var dlg = null, body = null, backBtn = null;
  var view = 'menu', history_ = [];
  var flow = FLOWS.hellend, step = 0, answers = {};
  var premieSummary = '';
  var pushed = false;

  /* ---------- Opbouw (bij de eerste keer openen) ---------- */
  var build = function () {
    document.body.appendChild(tpl.content.cloneNode(true));
    dlg = $('dialog.ovl');
    body = $('.ovl__body', dlg);
    backBtn = $('[data-ovl-back]', dlg);

    $$('[data-ovl-close]', dlg).forEach(function (b) { b.addEventListener('click', function () { close(); }); });
    backBtn.addEventListener('click', back);
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });

    /* Menu en "na het versturen": naar een ander scherm. */
    $$('[data-go]', dlg).forEach(function (b) {
      b.addEventListener('click', function () {
        var to = b.getAttribute('data-go');
        track('offerte_keuze', { keuze: to });
        if (to === 'quiz') startQuiz();
        show(to, true);
      });
    });
    $$('[data-keuze]', dlg).forEach(function (a) {
      a.addEventListener('click', function () { track('offerte_keuze', { keuze: a.getAttribute('data-keuze') }); });
    });

    /* Premie-calculator in het venster. Zijn knop "Laat dit nakijken" → Bel mij terug, met de berekening erbij. */
    var calcRoot = $('[data-calc]', dlg);
    if (calcRoot && window.ingbelgCalc) {
      window.ingbelgCalc.init(calcRoot, { place: 'venster', onSummary: function (s) { premieSummary = s; } });
    }
    dlg.addEventListener('click', function (e) {
      var cta = e.target.closest && e.target.closest('[data-calc-cta]');
      if (!cta) return;
      e.preventDefault();
      track('premie_check_to_form', { plaats: 'venster' });
      show('bel', true);
    });

    /* Vragenlijst: één klik = antwoord + volgende vraag. */
    $$('[data-pick]', dlg).forEach(function (b) {
      b.addEventListener('click', function () { pick(b.getAttribute('data-pick'), b.getAttribute('data-value'), b); });
    });
    var range = $('[data-oq-range]', dlg), out = $('[data-oq-m2]', dlg);
    var m2Label = function () { return '± ' + range.value + (range.value === range.max ? '+' : '') + ' m²'; };
    range.addEventListener('input', function () { out.textContent = m2Label(); });
    $('[data-oq-m2-next]', dlg).addEventListener('click', function () { pick('grootte', m2Label()); });

    $$('form[data-oform]', dlg).forEach(function (f) { f.addEventListener('submit', submit); });
  };

  /* ---------- Schermen ---------- */
  var show = function (name, remember) {
    if (remember && view !== name) history_.push({ view: view, step: step });
    view = name;
    $$('.ovl__view', dlg).forEach(function (v) { v.hidden = v.getAttribute('data-view') !== name; });
    backBtn.hidden = !history_.length || name === 'klaar';
    if (name === 'bel') $('[data-bel-premie]', dlg).hidden = !premieSummary;
    if (name === 'quiz') renderStep();
    body.scrollTop = 0;
    var title = $('[data-view="' + name + '"] .ovl__title:not([hidden])', dlg);
    if (name === 'quiz') title = $('.oq__step:not([hidden]) .ovl__title', dlg);
    if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
  };

  var back = function () {
    if (view === 'quiz' && step > 0) { step--; renderStep(); return; }
    var prev = history_.pop();
    if (!prev) { show('menu'); return; }
    if (prev.view === 'quiz') step = prev.step;
    show(prev.view);
    backBtn.hidden = !history_.length;
  };

  /* ---------- Vragenlijst ---------- */
  var startQuiz = function (service) {
    flow = FLOWS.hellend; step = 0; answers = {};
    $$('[data-pick]', dlg).forEach(function (b) { b.classList.remove('is-picked'); });
    /* Vooraf gekozen dienst (knop met data-service, of de dienstpagina zelf): alvast aangeduid. */
    var pre = service || ($('#offerteForm select[name="dienst"]') || {}).value || '';
    var tile = pre && $('[data-pick="dienst"][data-value="' + pre.replace(/"/g, '') + '"]', dlg);
    if (tile) tile.classList.add('is-picked');
  };

  var renderStep = function () {
    var name = flow[step];
    $$('.oq__step', dlg).forEach(function (s) { s.hidden = s.getAttribute('data-step') !== name; });
    var total = answers.kind ? flow.length : 0;
    $('[data-oq-count]', dlg).textContent = total ? 'Stap ' + (step + 1) + ' van ' + total : 'Stap 1';
    $('[data-oq-bar]', dlg).style.width = (total ? Math.round(((step + 1) / total) * 100) : 12) + '%';
    if (name === 'grootte') {
      $('[data-oq-grootte-title]', dlg).textContent = answers.kind === 'gevel' ? 'Hoe groot is de gevel ongeveer?' : 'Hoe groot is het dak ongeveer?';
    }
    if (name === 'contact') {
      $('[data-oq-urgent]', dlg).hidden = answers.dringend !== 'Er komt nu water binnen';
      track('offerte_contactstap', { dienst: answers.dienst || '' });
    }
    backBtn.hidden = false;
    body.scrollTop = 0;
    var title = $('.oq__step:not([hidden]) .ovl__title', dlg);
    if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
  };

  var pick = function (key, value, btn) {
    if (key === 'dienst') {
      answers = { dienst: value, kind: btn.getAttribute('data-kind'), label: $('span', btn).textContent };
      flow = FLOWS[answers.kind] || FLOWS.anders;
      /* Wie "hellend dak" of "plat dak" kiest, hoeft het daktype niet meer te zeggen. */
      if (answers.kind === 'hellend') answers.daktype = 'Hellend dak';
      if (answers.kind === 'plat') answers.daktype = 'Plat dak';
      if (answers.kind === 'asbest') answers.asbest = 'Ja (asbestdak)';
    } else {
      answers[key] = value;
    }
    if (btn) {
      $$('[data-pick="' + key + '"]', dlg).forEach(function (b) { b.classList.toggle('is-picked', b === btn); });
    }
    step = Math.min(step + 1, flow.length - 1);
    renderStep();
  };

  /* ---------- Versturen ---------- */
  var phoneOk = function (v) { return (v.replace(/\D/g, '').length >= 8); };
  var validate = function (form) {
    var ok = true;
    $$('input, select, textarea', form).forEach(function (f) {
      f.classList.remove('is-error');
      var v = (f.value || '').trim();
      var bad = false;
      if (f.hasAttribute('required')) bad = f.type === 'checkbox' ? !f.checked : v === '';
      if (!bad && f.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad = true;
      if (!bad && f.type === 'tel' && v && !phoneOk(v)) bad = true;
      if (bad) { f.classList.add('is-error'); ok = false; }
    });
    return ok;
  };

  var submit = function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var kind = form.getAttribute('data-oform');
    var msg = $('[data-oform-msg]', form);
    msg.className = 'cform__msg';
    msg.textContent = '';
    if (!validate(form)) {
      msg.className = 'cform__msg err';
      msg.textContent = 'Vul alstublieft de velden met * correct in en vink het akkoord aan.';
      var first = $('.is-error', form);
      if (first) first.focus();
      return;
    }
    var d = new FormData(form);
    var where = window.location.pathname;
    var payload;
    if (kind === 'quiz') {
      var lines = ['Vragenlijst (offertevenster):', '- Werk: ' + (answers.label || answers.dienst || '-')];
      ['daktype', 'grootte', 'asbest', 'dringend', 'timing'].forEach(function (k) {
        if (answers[k]) lines.push('- ' + LABELS[k] + ': ' + answers[k]);
      });
      var extra = String(d.get('bericht') || '').trim();
      payload = {
        naam: d.get('naam'), telefoon: d.get('telefoon'), email: d.get('email') || '',
        gemeente: d.get('gemeente') || '', dienst: answers.dienst || 'Weet ik nog niet',
        timing: answers.timing || answers.dringend || '',
        bericht: lines.join('\n') + (extra ? '\n\nOpmerking: ' + extra : ''),
        website: d.get('website') || '', source_block: 'Offertevenster: vragenlijst (' + where + ')',
        premie_summary: premieSummary
      };
    } else {
      var moment = d.get('moment') || 'Zo snel mogelijk';
      payload = {
        naam: d.get('naam'), telefoon: d.get('telefoon'), email: '', gemeente: '',
        dienst: d.get('dienst') || 'Terugbelverzoek', timing: 'Terugbellen: ' + moment.toLowerCase(),
        bericht: 'Wil teruggebeld worden (' + moment.toLowerCase() + ').',
        website: d.get('website') || '', source_block: 'Offertevenster: bel mij terug (' + where + ')',
        premie_summary: premieSummary
      };
    }

    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    msg.textContent = 'Verzenden…';
    var send = window.ingbelgLead && window.ingbelgLead.send;
    if (!send) { msg.className = 'cform__msg err'; msg.textContent = 'Er ging iets mis. Bel ons op +32 488 87 60 61.'; btn.disabled = false; return; }
    send(payload, { form: kind === 'quiz' ? 'venster-vragenlijst' : 'venster-terugbellen' }).then(function (how) {
      btn.disabled = false;
      msg.textContent = '';
      form.reset();
      $('[data-done-title]', dlg).textContent = 'Bedankt, ' + String(payload.naam).trim().split(/\s+/)[0] + '!';
      $('[data-done-text]', dlg).textContent = (how === 'mailto' ? 'Uw e-mailprogramma opent met de aanvraag. ' : '') +
        'We bellen u binnen 1 werkdag terug op ' + payload.telefoon + (kind === 'quiz' ? ' om een plaatsbezoek af te spreken.' : '.');
      $('[data-done-premie]', dlg).hidden = !!premieSummary || (kind === 'quiz' && !ROOF[answers.kind]);
      history_ = [];
      show('klaar');
    });
  };

  /* ---------- Openen en sluiten ---------- */
  var open = function (start, opts) {
    if (!dlg) build();
    opts = opts || {};
    history_ = [];
    var first = start || 'menu';
    if (first !== 'menu') history_.push({ view: 'menu', step: 0 });
    if (first === 'quiz' || first === 'menu') startQuiz(opts.service);
    show(first);
    if (!dlg.open) {
      dlg.showModal();
      document.documentElement.classList.add('ovl-open');
      /* Terugknop van de telefoon sluit het venster in plaats van de pagina te verlaten. */
      try { window.history.pushState({ ovl: 1 }, ''); pushed = true; } catch (err) { pushed = false; }
    }
    track('offerte_open', { start: first });
  };

  var close = function (fromPop) {
    if (!dlg || !dlg.open) return;
    dlg.close();
    document.documentElement.classList.remove('ovl-open');
    if (pushed && !fromPop) { pushed = false; window.history.back(); }
    pushed = false;
  };
  window.addEventListener('popstate', function () { if (dlg && dlg.open) close(true); });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-offerte]');
    if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (typeof HTMLDialogElement === 'undefined') return; /* heel oude browser: gewoon naar het formulier */
    e.preventDefault();
    open(a.getAttribute('data-offerte') || 'menu', { service: a.getAttribute('data-service') || '' });
  }, true);

  window.ingbelgOfferte = { open: open, close: close };
})();
