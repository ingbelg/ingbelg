/* INGBELG — "Wat kost uw dak?" (markup: src/components/site/DakPrijs.astro).
   Staat in het offertevenster; offerte.js start het. Rekent met richtprijzen.json (staat in het venster).
   De prijs is pas zichtbaar na de contactgegevens: 'submit' geeft de antwoorden door aan offerte.js; na het verzenden
   roept die ontgrendel() op en rekent de kaart live mee. Er wordt niets op het toestel bewaard. */
(function () {
  'use strict';
  var $ = function (s, c) { return c.querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call(c.querySelectorAll(s)); };
  var PREMIE = { cat4: { pct: 0.5, cap: 5750 }, cat3: { pct: 0.35, cap: 4025 } }; /* zelfde regels als calculator.js */
  var instanties = [], open = false, prijzen = null;

  function laadPrijzen() {
    if (prijzen) return prijzen;
    var tpl = document.getElementById('offerteTpl');
    var s = tpl && tpl.content && tpl.content.querySelector('script[data-prijzen]');
    try { prijzen = s ? JSON.parse(s.textContent) : null; } catch (e) { prijzen = null; }
    return prijzen;
  }
  var euro = function (n) { return '€ ' + (Math.round(n / 100) * 100).toLocaleString('nl-BE'); };
  var span = function (a) { return euro(a[0]) + ' – ' + euro(a[1]); };

  /* a: { type, iso: 'ja'|'nee', m2 (0 = onbekend), asbest } */
  function bereken(a) {
    var p = laadPrijzen(), t = p.types[a.type], b = t.bedekking[0];
    var iso = !!b.metIsolatie && (a.iso !== 'nee' || !b.zonderIsolatie);
    var per = iso ? b.metIsolatie : b.zonderIsolatie;
    var geschat = !a.m2, m2 = a.m2 || t.gemiddeldM2, btw = 1 + p.btw;
    var dak = [m2 * per[0], m2 * per[1]];
    var asbest = /^Ja/.test(a.asbest || '') ? [m2 * p.asbestM2[0], m2 * p.asbestM2[1]] : null;
    var excl = [dak[0] + (asbest ? asbest[0] : 0), dak[1] + (asbest ? asbest[1] : 0)];
    /* Dakpremie enkel met isolatie; op het laagste bedrag gerekend (voorzichtig). */
    var premie = null;
    if (iso && dak[0] >= 1000) {
      premie = {};
      ['cat4', 'cat3'].forEach(function (c) {
        var v = Math.min(dak[0] * PREMIE[c].pct, PREMIE[c].cap);
        if (asbest) v += Math.min(m2 * 8, excl[0] * 0.5);
        premie[c] = v;
      });
    }
    return {
      t: t, b: b, iso: iso, m2: m2, geschat: geschat, btwPct: Math.round(p.btw * 100), isolatie: p.isolatie,
      dak: [dak[0] * btw, dak[1] * btw], asbest: asbest && [asbest[0] * btw, asbest[1] * btw],
      totaal: [excl[0] * btw, excl[1] * btw], premie: premie
    };
  }
  function premieTekst(r) {
    return '<strong>Dakpremie:</strong> bij een lager of middeninkomen krijgt u tot ' + euro(r.premie.cat4) +
      ' (categorie 4) of ' + euro(r.premie.cat3) + ' (categorie 3) terug' + (r.asbest ? ', asbestbonus inbegrepen' : '') +
      '. Dat trekt u nog af van de prijs hierboven.';
  }

  function init(root, opts) {
    opts = opts || {};
    if (!root || root.__dp || !laadPrijzen()) return root && root.__dp;
    var range = $('[data-dp-range]', root), num = $('[data-dp-num]', root);
    var m2 = 0;       /* 0 = nog niet ingevuld: gemiddeld dak */
    var begonnen = false;
    var gekozen = function (k) { var i = $('[data-dp="' + k + '"]:checked', root); return i ? i.value : ''; };

    function waarden() {
      var type = gekozen('type'), hellend = type === 'hellend', extras = [];
      $$('[data-dp-extra]', root).forEach(function (x) {
        var c = +$('output', x).textContent;
        if (c) extras.push(c + ' ' + x.getAttribute(c === 1 ? 'data-een' : 'data-meer'));
      });
      return {
        type: type, iso: gekozen('iso'), m2: m2, asbest: gekozen('asbest'),
        vorm: hellend ? gekozen('vorm') : '', kleur: hellend ? gekozen('kleur') : '',
        extras: extras.join(', '), toegang: $('[data-dp-toegang]', root).checked
      };
    }
    function rij(links, rechts) { return '<li><span>' + links + '</span><strong>' + rechts + '</strong></li>'; }

    function toon() {
      var a = waarden(), hellend = a.type === 'hellend';
      $$('[data-dp-hellend]', root).forEach(function (e) { e.hidden = !hellend; });
      $$('[data-dp-plat]', root).forEach(function (e) { e.hidden = hellend; });
      $('[data-dp-gemiddeld]', root).hidden = !!m2;
      var r = bereken(a);
      if (!m2) { range.value = num.value = r.m2; }
      range.style.setProperty('--p', ((range.value - range.min) / (range.max - range.min) * 100) + '%');

      /* Zonder gegevens: de kaart vat enkel de keuzes samen. Met gegevens: dezelfde kaart toont de richtprijs. */
      var m2Tekst = (r.geschat ? '± ' : '') + r.m2 + ' m²';
      $('[data-dp-lbl]', root).textContent = open ? 'Uw richtprijs' : 'Uw keuze';
      $('[data-dp-bedrag]', root).textContent = open ? span(r.totaal) : r.t.label;
      $('[data-dp-meta]', root).textContent = open ? [r.t.label, m2Tekst, 'incl. ' + r.btwPct + ' % btw'].join(' · ') : m2Tekst + (r.geschat ? ', een gemiddeld dak' : '');
      $('[data-dp-metiso]', root).hidden = !r.iso;
      $('[data-dp-voorbehoud]', root).hidden = !open;
      var rows = open ? rij(r.iso ? 'Dak vernieuwen en isoleren' : 'Dak vernieuwen', span(r.dak)) : '';
      if (open && r.asbest) rows += rij('Asbest verwijderen en afvoeren', span(r.asbest));
      rows += rij('Dakbedekking', hellend ? 'Dakpannen, ' + a.kleur.toLowerCase() : r.b.label);
      if (hellend) rows += rij('Vorm', a.vorm);
      rows += rij('Isolatie', r.iso ? r.isolatie : 'Zonder');
      if (!(open && r.asbest)) rows += rij('Asbest', r.asbest ? 'Ja, verwijderen' : a.asbest === 'Nee' ? 'Nee' : 'Kijken we na');
      if (a.extras || a.toegang) rows += rij('In uw offerte', [a.extras, a.toegang ? 'moeilijke toegang' : ''].filter(Boolean).join(', '));
      $('[data-dp-rows]', root).innerHTML = rows;

      root.classList.toggle('is-open', open);
      $('[data-dp-slot]', root).hidden = open;
      $('[data-dp-klaar]', root).hidden = !open;
      var pr = $('[data-dp-premie]', root);
      pr.hidden = !(open && r.premie);
      if (open && r.premie) pr.innerHTML = premieTekst(r);
    }

    function zetM2(v) { m2 = Math.min(600, Math.max(10, Math.round(v))); }
    root.addEventListener('input', function (e) {
      if (!begonnen) {
        begonnen = true;
        if (window.ingbelgTrack) window.ingbelgTrack('dakprijs_start', { pagina: location.pathname });
      }
      if (e.target === range) { zetM2(+range.value); num.value = m2; }
      if (e.target === num) {
        var v = +num.value;
        if (!(v >= 10 && v <= 600)) return;   /* nog aan het typen */
        zetM2(v); range.value = m2;
      }
      toon();
    });
    num.addEventListener('change', function () { if (num.value) zetM2(+num.value); else m2 = 0; if (m2) range.value = num.value = m2; toon(); });
    $$('[data-dp-extra]', root).forEach(function (x) {
      var knoppen = $$('button', x), out = $('output', x);
      x.addEventListener('click', function (e) {
        var d = +(e.target.getAttribute('data-d') || 0);
        if (!d) return;
        var c = Math.max(0, Math.min(9, +out.textContent + d));
        out.textContent = c;
        knoppen[0].disabled = c === 0; knoppen[1].disabled = c === 9;
        toon();
      });
    });
    root.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!open && opts.onKlaar) opts.onKlaar(waarden());
    });

    /* Naar de 3D-module (enkel startpagina): venster dicht, zelfde kleur op het 3D-dak, laatste stap in beeld. */
    var link3d = $('[data-dp-3d]', root), dak = document.querySelector('ingbelg-roof');
    if (link3d && !dak) link3d.remove();
    else if (link3d) link3d.addEventListener('click', function (e) {
      var s = dak.shadowRoot, i = $('[data-dp="kleur"]:checked', root).getAttribute('data-index');
      var pan = s && s.querySelector('#dtiles [data-idx="' + i + '"]'), kijk = s && s.getElementById('dpreview');
      e.preventDefault();
      window.ingbelgOfferte.close();
      /* even wachten: het sluiten gaat één stap terug in de geschiedenis en herstelt de scrollpositie */
      setTimeout(function () {
        if (pan && kijk) { pan.click(); kijk.click(); } else dak.scrollIntoView();
      }, 200);
    });

    var api = {
      toon: toon, waarden: waarden,
      zetKleur: function (i) { var k = $('[data-dp="kleur"][data-index="' + i + '"]', root); if (k) { k.checked = true; toon(); } }
    };
    root.__dp = api;
    instanties.push(api);
    toon();
    return api;
  }

  window.ingbelgDakprijs = {
    init: init, bereken: bereken, span: span, premieTekst: premieTekst,
    ontgrendel: function () { open = true; instanties.forEach(function (i) { i.toon(); }); }
  };
})();
