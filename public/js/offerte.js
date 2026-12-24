/* INGBELG — Offertevenster (markup: src/components/site/OfferteModal.astro, <template id="offerteTpl">).
   Opent op elke knop met data-offerte ("" = keuzemenu, "premie", "quiz", "bel", "prijs"); zonder JS gaan die
   knoppen gewoon naar #contact. Aanvragen gaan via window.ingbelgLead.send (main.js) → /api/contact.
   Metingen (enkel met toestemming, via ingbelgTrack): offerte_open, offerte_keuze, offerte_contactstap,
   lead_form_submit (formulier: venster-vragenlijst / venster-terugbellen / venster-prijs), prijs_getoond,
   premie_check_complete. "Wat kost mijn dak?" (richtprijzen.json) toont de prijs pas na de contactgegevens. */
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
  var PREMIE = { cat4: { pct: 0.5, cap: 5750 }, cat3: { pct: 0.35, cap: 4025 } }; /* zelfde regels als calculator.js */
  var prijzen = null;
  /* Voorbeeldlink voor de eigenaar zolang de prijzen niet actief zijn: ?voorbeeld=prijs (niets wordt verzonden). */
  var voorbeeld = /[?&]voorbeeld=prijs(&|$)/.test(window.location.search);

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

    var pj = $('script[data-prijzen]', dlg);
    if (pj) { try { prijzen = JSON.parse(pj.textContent); } catch (err) { prijzen = null; } }
    var stand = dlg.getAttribute('data-prijs-actief');
    if (stand === '1') voorbeeld = false;
    else if (stand === 'voorbeeld') voorbeeld = true;   /* testversie (Vercel preview) */
    else if (!voorbeeld) {
      prijzen = null;
      var item = $('[data-go="prijs"]', dlg);
      if (item) item.parentNode.removeChild(item);
    }
    $('[data-prijs-voorbeeld]', dlg).hidden = !voorbeeld;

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
        if (to === 'prijs') { startPrijs(); to = 'quiz'; }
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
    $('[data-oq-m2-next]', dlg).addEventListener('click', function () { answers.m2num = +range.value; pick('grootte', m2Label()); });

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

  /* ---------- Wat kost mijn dak? ---------- */
  var prijsFlow = function () {
    var t = prijzen && prijzen.types[answers.pt];
    var f = ['pdak'];
    if (t && t.bedekking.length > 1) f.push('pbedekking-' + answers.pt);
    f.push('grootte');
    var b = bedekking();
    if (!t || !b || (b.metIsolatie && b.zonderIsolatie)) f.push('pisolatie');
    f.push('asbest', 'contact');
    return f;
  };
  var bedekking = function () {
    var t = prijzen && prijzen.types[answers.pt];
    if (!t) return null;
    for (var i = 0; i < t.bedekking.length; i++) if (t.bedekking[i].id === answers.pb) return t.bedekking[i];
    return t.bedekking[0];
  };
  var startPrijs = function () {
    answers = { kind: 'prijs' }; step = 0;
    $$('[data-pick]', dlg).forEach(function (b) { b.classList.remove('is-picked'); });
    flow = prijsFlow();
  };

  var euro = function (n) { return '€ ' + (Math.round(n / 100) * 100).toLocaleString('nl-BE'); };
  var span = function (a) { return euro(a[0]) + ' – ' + euro(a[1]); };
  var berekenPrijs = function () {
    var t = prijzen.types[answers.pt], b = bedekking();
    var iso = !!b.metIsolatie && (answers.piso !== 'nee' || !b.zonderIsolatie);
    var per = iso ? b.metIsolatie : b.zonderIsolatie;
    var geschat = !answers.m2num;
    var m2 = answers.m2num || t.gemiddeldM2;
    var btw = 1 + prijzen.btw;
    var dak = [m2 * per[0], m2 * per[1]];
    var asbest = /^Ja/.test(answers.asbest || '') ? [m2 * prijzen.asbestM2[0], m2 * prijzen.asbestM2[1]] : null;
    var excl = [dak[0] + (asbest ? asbest[0] : 0), dak[1] + (asbest ? asbest[1] : 0)];
    /* Dakpremie enkel met isolatie; op het laagste bedrag gerekend (voorzichtig). */
    var premie = null;
    if (iso && dak[0] >= 1000) {
      premie = {};
      ['cat4', 'cat3'].forEach(function (c) {
        var p = Math.min(dak[0] * PREMIE[c].pct, PREMIE[c].cap);
        if (asbest) p += Math.min(m2 * 8, excl[0] * 0.5);
        premie[c] = p;
      });
    }
    return {
      t: t, b: b, iso: iso, m2: m2, geschat: geschat,
      dak: [dak[0] * btw, dak[1] * btw], asbest: asbest && [asbest[0] * btw, asbest[1] * btw],
      totaal: [excl[0] * btw, excl[1] * btw], premie: premie,
      asbestOnbekend: answers.asbest === 'Weet ik niet'
    };
  };
  var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var toonPrijs = function (r, naam, tel) {
    var wat = r.t.label + (r.t.bedekking.length > 1 ? ' (' + r.b.label.toLowerCase() + ')' : '') + ', ' + (r.geschat ? '± ' : '') + r.m2 + ' m²';
    $('[data-prijs-title]', dlg).textContent = wat;
    $('[data-prijs-bedrag]', dlg).textContent = span(r.totaal);
    $('[data-prijs-btw]', dlg).textContent = 'incl. ' + Math.round(prijzen.btw * 100) + ' % btw (woning ouder dan 10 jaar)' + (r.geschat ? ' · gerekend met een gemiddeld dak van ' + r.m2 + ' m²' : '');
    var rows = '<li><span>' + (r.iso ? 'Dak vernieuwen en isoleren (' + esc(prijzen.isolatie) + ')' : 'Dak vernieuwen, zonder isolatie') + '</span><strong>' + span(r.dak) + '</strong></li>';
    if (r.asbest) rows += '<li><span>Asbest veilig verwijderen en afvoeren</span><strong>' + span(r.asbest) + '</strong></li>';
    if (r.asbestOnbekend) rows += '<li><span>Asbest: niet meegerekend, we kijken het na bij het plaatsbezoek</span><strong>–</strong></li>';
    $('[data-prijs-rows]', dlg).innerHTML = rows;
    var pr = $('[data-prijs-premie]', dlg);
    pr.hidden = !r.premie;
    if (r.premie) {
      pr.innerHTML = '<strong>Dakpremie:</strong> bij een lager of middeninkomen krijgt u tot ' + euro(r.premie.cat4) +
        ' (categorie 4) of ' + euro(r.premie.cat3) + ' (categorie 3) terug' + (r.asbest ? ', asbestbonus inbegrepen' : '') + '. Dat trekt u nog af van de prijs hierboven.';
    }
    $('[data-prijs-next]', dlg).textContent = 'Bedankt, ' + naam + '. We bellen u binnen 1 werkdag op ' + tel + ' om een gratis plaatsbezoek af te spreken.';
    track('prijs_getoond', { daktype: answers.pt, isolatie: r.iso ? 'ja' : 'nee', m2: r.m2 });
  };

  var renderStep = function () {
    var name = flow[step];
    $$('.oq__step', dlg).forEach(function (s) { s.hidden = s.getAttribute('data-step') !== name; });
    var total = answers.kind ? flow.length : 0;
    $('[data-oq-count]', dlg).textContent = total ? 'Stap ' + (step + 1) + ' van ' + total : 'Stap 1';
    $('[data-oq-bar]', dlg).style.width = (total ? Math.round(((step + 1) / total) * 100) : 12) + '%';
    var isPrijs = answers.kind === 'prijs';
    if (name === 'grootte') {
      $('[data-oq-grootte-title]', dlg).textContent = answers.kind === 'gevel' ? 'Hoe groot is de gevel ongeveer?' : 'Hoe groot is het dak ongeveer?';
      var t = isPrijs && prijzen && prijzen.types[answers.pt];
      $('[data-oq-m2-weetniet]', dlg).textContent = t ? 'Weet ik niet (± ' + t.gemiddeldM2 + ' m²)' : 'Weet ik niet';
    }
    if (name === 'contact') {
      $('[data-oq-urgent]', dlg).hidden = answers.dringend !== 'Er komt nu water binnen';
      $('[data-oq-contact-title]', dlg).textContent = isPrijs ? 'Uw richtprijs is klaar' : 'Waar mogen we u bellen?';
      $('[data-oq-prijs-sub]', dlg) && ($('[data-oq-prijs-sub]', dlg).hidden = !isPrijs);
      $('[data-oq-submit-label]', dlg).textContent = isPrijs ? 'Toon mijn richtprijs' : 'Plaatsbezoek aanvragen';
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
    } else if (key === 'pdak') {
      answers.pt = value; answers.pb = ''; answers.daktype = prijzen ? prijzen.types[value].label : value;
      flow = prijsFlow();
    } else if (key === 'pbedekking') {
      answers.pb = value; answers.bedekking = $('span', btn).textContent;
      flow = prijsFlow();
    } else if (key === 'pisolatie') {
      answers.piso = value;
    } else {
      if (key === 'grootte' && value === 'Weet ik niet') delete answers.m2num;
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
    var payload, prijs = null;
    if (kind === 'quiz' && answers.kind === 'prijs' && prijzen) {
      prijs = berekenPrijs();
      var pl = ['Prijsberekening "Wat kost mijn dak?" (offertevenster):',
        '- Type dak: ' + prijs.t.label + (prijs.t.bedekking.length > 1 ? ', ' + prijs.b.label : ''),
        '- Oppervlakte: ' + (prijs.geschat ? 'weet het niet (gerekend met ' + prijs.m2 + ' m²)' : prijs.m2 + ' m²'),
        '- Isolatie: ' + (prijs.iso ? 'ja (' + prijzen.isolatie + ')' : 'nee'),
        '- Asbest: ' + (answers.asbest || '-'),
        '- Getoonde richtprijs: ' + span(prijs.totaal) + ' incl. ' + Math.round(prijzen.btw * 100) + ' % btw' +
          (prijs.asbest ? ' (waarvan asbest ' + span(prijs.asbest) + ')' : '')];
      var extraP = String(d.get('bericht') || '').trim();
      payload = {
        naam: d.get('naam'), telefoon: d.get('telefoon'), email: d.get('email') || '',
        gemeente: d.get('gemeente') || '', dienst: prijs.t.dienst, timing: '',
        bericht: pl.join('\n') + (extraP ? '\n\nOpmerking: ' + extraP : ''),
        website: d.get('website') || '', source_block: 'Offertevenster: prijsberekening (' + where + ')',
        premie_summary: premieSummary
      };
    } else if (kind === 'quiz') {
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
    if (prijs && voorbeeld) send = function () { return Promise.resolve('voorbeeld'); };
    send(payload, { form: prijs ? 'venster-prijs' : kind === 'quiz' ? 'venster-vragenlijst' : 'venster-terugbellen' }).then(function (how) {
      btn.disabled = false;
      msg.textContent = '';
      form.reset();
      if (prijs) {
        toonPrijs(prijs, String(payload.naam).trim().split(/\s+/)[0], payload.telefoon);
        history_ = [];
        show('prijsresultaat');
        return;
      }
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
    if (first === 'prijs' && !prijzen) first = 'menu'; /* prijzen nog niet actief */
    if (first !== 'menu') history_.push({ view: 'menu', step: 0 });
    if (first === 'quiz' || first === 'menu') startQuiz(opts.service);
    if (first === 'prijs') { startPrijs(); first = 'quiz'; }
    show(first);
    if (!dlg.open) {
      dlg.showModal();
      document.documentElement.classList.add('ovl-open');
      /* showModal zet de focus op de eerste knop (Terug); liever op de titel van het scherm. */
      var t = $('.ovl__view:not([hidden]) .oq__step:not([hidden]) .ovl__title', dlg) || $('.ovl__view:not([hidden]) .ovl__title', dlg);
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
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
  if (voorbeeld) open('prijs');
})();
