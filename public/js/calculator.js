/* INGBELG — Premie-calculator (demoversie)
   Gebaseerd op de officiële Mijn VerbouwPremie-regels voor dakwerken
   (vlaanderen.be, geraadpleegd augustus 2026):
   - Sinds 1 maart 2026 komen enkel inkomenscategorie 3 en 4 nog in aanmerking
     voor de dakisolatiepremie (categorie 1 en 2 vallen weg).
   - Categorie 4: 50% van de factuur (excl. btw), max € 5.750.
   - Categorie 3: 35% van de factuur (excl. btw), max € 4.025.
   - Factuurbedrag moet minstens € 1.000 (excl. btw) bedragen.
   - Asbestbonus (enkel cat. 3/4, enkel i.c.m. dakisolatie): € 8/m²,
     begrensd op 50% van het netto factuurbedrag (geen m²-limiet meer
     sinds cat. 1/2 wegvielen — die hadden wel een cap van 100 m²).
   - Voorwaarde: woning aangesloten op elektriciteitsnet vóór 1/1/2006, of eerste ingebruikname
     vóór 1/1/2006 volgens de FOD Financiën (vlaanderen.be, 'Mijn VerbouwPremie voor dak'),
     nieuwe isolatie moet Rd ≥ 4,5 m²K/W halen.
   Inkomenscategorie-grenzen voor aanvragen in 2027 (officiële tabel vlaanderen.be,
   "Mijn VerbouwPremie voor eigenaar-bewoner", nagekeken 15/12/2026; +€4.620 per persoon ten laste):
     alleenstaand:  cat4 ≤ 25.870 | cat3 ≤ 45.200 | cat2 ≤ 57.510 | cat1 hoger
     koppel:        cat4 ≤ 38.790 | cat3 ≤ 63.260 | cat2 ≤ 82.170 | cat1 hoger
   De premie wordt pas na de werken aangevraagd (eindfactuur), dus wie nu rekent, vraagt aan in 2027.
   Grenzen 2026 (ter info): alleenstaand 24.750 / 43.240 / 55.020, koppel 37.110 / 60.520 / 78.610, +€4.420.
   Percentages en maxima zijn in 2027 ongewijzigd.
   Vuistregels voor illustratieve doeleinden — geen officiële simulatie.
   Bewust NIET getoond aan de klant: totale kostprijs en netto kostprijs (2026-09-19). De prijs
   per m² dekt enkel de kern van de werken en zou als anker dienen voor de echte offerte.
   De schatting blijft intern (premiegrenzen, min. factuur, asbestbonus) en gaat mee in het
   verborgen veld premie_summary voor de e-mail aan INGBELG.
   Vóór livegang: bedragen/grenzen herbevestigen op mijnverbouwpremie.be. */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };

  var fmt = function (n) {
    return '€ ' + Math.round(n).toLocaleString('nl-BE');
  };

  /* ---------- Richtprijzen isolatie per m² (incl. plaatsing, excl. btw) ----------
     Afgeleid uit twee echte INGBELG-offertes (2026): "Renoveren en isoleren
     hellend dak" (Zele, 84 m², 14 cm PIR) en "Vernieuwen en isoleren platdak
     aanbouw" (65 m², 14 cm PIR). Vaste onderdelen (werfinrichting/stelling/
     afvoer, dampscherm, onderdak, tengellatten, stormpan resp. bitumen-
     herstel + Resitrix-dakbedekking) blijven ongewijzigd; enkel de PIR-laag
     zelf (€65/m² bij 14 cm op beide offertes) wordt lineair herschaald naar
     12/16 cm. Nok, gevelpannen, bakgoten, Velux-vensters en afvoeren staan
     NIET in dit bedrag — die zijn per lopende meter/stuk en hangen af van de
     specifieke woning, niet van de dakoppervlakte. */
  var PRIJS_ISOLATIE = {
    hellend: { 12: 209, 14: 218, 16: 227 },
    plat: { 12: 171, 14: 180, 16: 190 }
  };
  /* Gemiddelde marktprijs asbestverwijdering dak (onderzocht 2026, geen
     eigen INGBELG-offerte): hechtgebonden golfplaten ~€8-11/m², leien/
     dakpannen ~€20-40/m², algemeen "hechtgebonden dak" gemiddeld €10-35/m²
     incl. afvoer. €25/m² als middenwaarde over materiaaltypes heen. */
  var PRIJS_ASBEST_M2 = 25;

  /* ---------- Inkomensgrenzen per categorie, per huishoudtype ---------- */
  var GRENZEN = {
    alleenstaand: { cat4: 25870, cat3: 45200, cat2: 57510 },
    koppel: { cat4: 38790, cat3: 63260, cat2: 82170 }
  };
  var TOESLAG_PER_PERSOON = 4620;

  /* ---------- Mijn VerbouwPremie — dakisolatie, per inkomenscategorie ---------- */
  var PREMIE = {
    cat4: { pct: 0.50, cap: 5750 },
    cat3: { pct: 0.35, cap: 4025 },
    ineligible: { pct: 0, cap: 0 }
  };
  var MIN_FACTUUR = 1000;
  var ASBEST_BONUS_M2 = 8;
  var LAMBDA_PIR = 0.022; // W/mK — typische lambda-waarde PIR-isolatie

  var typeLabels = { hellend: 'Hellend dak', plat: 'Plat dak' };

  var readForm = function (form) {
    var f = function (name) { return form.elements.namedItem(name); };
    return {
      type: f('type').value,
      m2: f('m2').value,
      dikte: f('dikte').value,
      asbest: f('asbest').checked,
      btw10jaar: f('btw10jaar').checked,
      gezin: f('gezin').value,
      personen: f('personen').value,
      inkomen: f('inkomen').value,
      gemeente: f('gemeente').value
    };
  };

  var bepaalCategorie = function (gezin, personen, inkomen) {
    var n = Math.max(0, parseFloat(personen) || 0);
    /* Officiële tabel (vlaanderen.be, "Mijn VerbouwPremie voor eigenaar-bewoner", aanvragen in 2027):
       "alleenstaand + 1 persoon ten laste" heeft dezelfde grenzen als de kolom "koppel";
       pas vanaf de 2e persoon ten laste komt er €4.620 per persoon bij. Voor een koppel telt elke persoon ten laste. */
    var basis = GRENZEN[gezin] || GRENZEN.koppel;
    var extra = n;
    if (gezin === 'alleenstaand' && n >= 1) { basis = GRENZEN.koppel; extra = n - 1; }
    var toeslag = extra * TOESLAG_PER_PERSOON;
    if (inkomen <= basis.cat4 + toeslag) return 'cat4';
    if (inkomen <= basis.cat3 + toeslag) return 'cat3';
    return 'ineligible';
  };

  var calculate = function (data) {
    var m2 = Math.max(0, parseFloat(data.m2) || 0);
    var dikte = parseFloat(data.dikte);
    var isolatiePrijsM2 = (PRIJS_ISOLATIE[data.type] && PRIJS_ISOLATIE[data.type][dikte]) || 0;

    var kostIsolatie = m2 * isolatiePrijsM2;
    var kostAsbest = data.asbest ? m2 * PRIJS_ASBEST_M2 : 0;
    var kostTotaal = kostIsolatie + kostAsbest;

    var inkomenIngevuld = data.inkomen !== '' && data.inkomen !== null;
    var inkomen = parseFloat(data.inkomen) || 0;
    var categorie = inkomenIngevuld ? bepaalCategorie(data.gezin, data.personen, inkomen) : null;
    var premieRegels = categorie ? PREMIE[categorie] : null;

    var factuurTeLaag = kostIsolatie > 0 && kostIsolatie < MIN_FACTUUR;
    var verbouwpremie = 0;
    if (premieRegels && premieRegels.pct > 0 && !factuurTeLaag) {
      verbouwpremie = Math.min(kostIsolatie * premieRegels.pct, premieRegels.cap);
    }

    var asbestBonus = 0;
    var asbestInAanmerking = categorie === 'cat3' || categorie === 'cat4';
    if (data.asbest && asbestInAanmerking && !factuurTeLaag) {
      asbestBonus = Math.min(m2 * ASBEST_BONUS_M2, kostTotaal * 0.5);
    }

    var totaal = verbouwpremie + asbestBonus;

    /* Btw: 6% i.p.v. 21% voor een privéwoning ouder dan 10 jaar (fin.belgium.be),
       los van de inkomenscategorie — geldt voor bijna elke klant. */
    var btwTarief = data.btw10jaar ? 0.06 : 0.21;

    return {
      m2: m2,
      geenOppervlakte: m2 <= 0,
      kostIsolatie: kostIsolatie,
      kostTotaal: kostTotaal,
      rWaarde: (dikte / 100) / LAMBDA_PIR,
      inkomenIngevuld: inkomenIngevuld,
      categorie: categorie,
      verbouwpremie: verbouwpremie,
      premieEligible: !!(premieRegels && premieRegels.pct > 0),
      factuurTeLaag: factuurTeLaag,
      asbest: data.asbest,
      asbestBonus: asbestBonus,
      asbestInAanmerking: asbestInAanmerking,
      totaal: totaal,
      btw10jaar: data.btw10jaar,
      btwTarief: btwTarief,
      gemeente: (data.gemeente || '').trim(),
      type: data.type,
      dikte: dikte
    };
  };

  var CATEGORIE_LABEL = { cat4: 'categorie 4', cat3: 'categorie 3', ineligible: 'categorie 1 of 2' };

  /* Plaatje met de inkomenscategorie meteen onder het inkomensveld (zoals de officiële simulator het noemt). */
  var CATEGORIE_UITLEG = {
    cat4: '<strong>Categorie 4</strong> · u krijgt 50 % van de isolatiefactuur terug, tot € 5.750.',
    cat3: '<strong>Categorie 3</strong> · u krijgt 35 % van de isolatiefactuur terug, tot € 4.025.',
    ineligible: '<strong>Categorie 1 of 2</strong> · sinds 1 maart 2026 geen dakpremie meer. Wel 6 % btw als uw woning ouder is dan 10 jaar.'
  };

  var render = function (r, result) {
    var rows = '';

    rows += '<li><span>Rd-waarde isolatie (indicatief)</span><strong>R ' + r.rWaarde.toFixed(1).replace('.', ',') + '</strong></li>';

    var sup1 = false, sup2 = false, sup3 = false;

    if (r.geenOppervlakte) {
      rows += '<li><span>Mijn VerbouwPremie</span><em>Vul de dakoppervlakte in&sup1;</em></li>';
      sup1 = true;
    } else if (!r.inkomenIngevuld) {
      rows += '<li><span>Mijn VerbouwPremie</span><em>Vul uw jaarinkomen in voor een berekening&sup2;</em></li>';
      sup2 = true;
    } else if (r.factuurTeLaag) {
      rows += '<li><span>Mijn VerbouwPremie</span><em>Factuurbedrag te laag (min. € 1.000 excl. btw)</em></li>';
    } else {
      rows += '<li><span>Mijn VerbouwPremie (' + CATEGORIE_LABEL[r.categorie] + ')</span>' +
        (r.premieEligible ? '<strong>' + fmt(r.verbouwpremie) + '</strong>' : '<em>Niet beschikbaar bij dit inkomen&sup3;</em>') +
        '</li>';
      sup3 = !r.premieEligible;
    }

    if (r.asbest) {
      var asbestReden;
      if (r.geenOppervlakte) asbestReden = 'Vul de dakoppervlakte in';
      else if (!r.inkomenIngevuld) asbestReden = 'Vul uw jaarinkomen in';
      else if (r.factuurTeLaag) asbestReden = 'Niet van toepassing — factuurbedrag te laag';
      else if (!r.asbestInAanmerking) asbestReden = 'Niet van toepassing bij dit inkomen';
      else asbestReden = 'Niet van toepassing';

      rows += '<li><span>Asbestbonus</span>' +
        (r.asbestBonus > 0 ? '<strong>' + fmt(r.asbestBonus) + '</strong>' : '<em>' + asbestReden + '</em>') +
        '</li>';
    }

    rows += '<li><span>Gemeentelijke premie' + (r.gemeente ? ' (' + r.gemeente + ')' : '') + '</span><em>Te bevestigen — varieert per gemeente</em></li>';

    var footnotes = '';
    if (sup1) {
      footnotes += '<p class="calc__placeholder" style="margin-top:16px;font-size:13px">&sup1; Zonder dakoppervlakte kunnen we geen premie berekenen.</p>';
    }
    if (sup2) {
      footnotes += '<p class="calc__placeholder" style="margin-top:16px;font-size:13px">&sup2; Zonder jaarinkomen kunnen we uw inkomenscategorie niet bepalen.</p>';
    }
    if (sup3) {
      footnotes += '<p class="calc__placeholder" style="margin-top:16px;font-size:13px">&sup3; Sinds 1 maart 2026 komen enkel inkomenscategorie 3 en 4 nog in aanmerking voor de dakisolatiepremie.</p>';
    }

    /* Geen premie: toch duidelijk maken dat het plaatsbezoek gratis is (feiten: gratis plaatsbezoek, offerte 48 u na het bezoek). */
    var zonderPremie = (r.totaal === 0 && r.inkomenIngevuld && !r.geenOppervlakte)
      ? '<p class="calc__placeholder" style="margin-top:12px;font-size:14px"><strong>Ook zonder premie</strong> komen we gratis langs voor een plaatsbezoek. Binnen 48 uur na het bezoek hebt u uw offerte.</p>'
      : '';

    /* Grenzen 2027 (zie GRENZEN). Tot 31/12/2026 kan iemand nog met de lagere grenzen van 2026 aanvragen:
       die zin valt op 1/1/2027 vanzelf weg. Simulatorlink elk jaar bijwerken (nu 2027). */
    var jaarNoot = r.inkomenIngevuld
      ? '<p class="calc__placeholder" style="margin-top:16px;font-size:13px">' +
        (new Date() < new Date(2027, 0, 1) ? 'Berekend met de inkomensgrenzen voor aanvragen vanaf 1 januari 2027. Dient u uw aanvraag nog in 2026 in, dan liggen die grenzen iets lager. ' : '') +
        'Zeker zijn? Gebruik de <a href="https://apps.energiesparen.be/simulator-mijnverbouwpremie-2027" target="_blank" rel="noopener">officiële simulator 2027</a> van de Vlaamse overheid.</p>'
      : '';

    var btwVoordeelRow = r.btw10jaar
      ? '<div class="calc__total"><span>Btw op de werken</span><strong>6 % i.p.v. 21 %</strong></div>'
      : '<p class="calc__placeholder" style="margin-top:12px;font-size:13px">Vink hierboven aan of uw woning ouder dan 10 jaar is voor het btw-voordeel.</p>';

    result.innerHTML =
      '<p class="calc__placeholder" style="margin-bottom:-4px"><strong>' + typeLabels[r.type] + ' — ' + r.dikte + ' cm PIR</strong></p>' +
      '<ul class="calc__breakdown">' + rows + '</ul>' +
      '<div class="calc__total"><span>Geschatte totale premie</span><strong>' + fmt(r.totaal) + '</strong></div>' +
      btwVoordeelRow +
      zonderPremie +
      '<a class="btn btn--line calc__cta" href="#contact" data-service="Premie-check" data-calc-cta><span>Laat dit nakijken tijdens een gratis plaatsbezoek</span></a>' +
      footnotes +
      jaarNoot;
  };

  /* Samenvatting voor de e-mail aan INGBELG (verborgen veld premie_summary): bevat ook het interne richtbedrag. */
  var summarize = function (r) {
    return typeLabels[r.type] + ', ' + r.m2 + ' m², ' + r.dikte + ' cm PIR' +
      (r.asbest ? ', incl. asbestverwijdering' : '') +
      (r.categorie ? ', ' + CATEGORIE_LABEL[r.categorie] : '') +
      ', btw ' + (r.btw10jaar ? '6 %' : '21 %') +
      ', geschatte premie ' + fmt(r.totaal) +
      ', intern richtbedrag werken ' + fmt(r.kostTotaal) + ' excl. btw (niet getoond aan de klant)';
  };

  /* Eén calculator activeren. root = [data-calc]. Rekent bij elke wijziging (live, geen knop).
     opts.onSummary(tekst): wat er met de samenvatting gebeurt; standaard het verborgen veld van het
     offerteformulier onderaan de pagina. Geeft { summary() } terug. */
  var init = function (root, opts) {
    opts = opts || {};
    var form = $('form', root);
    var result = $('[data-calc-result]', root);
    var cat = $('[data-calc-cat]', root);
    if (!form || !result || root.getAttribute('data-calc-ready')) return null;
    root.setAttribute('data-calc-ready', '1');

    var summary = '';
    var tracked = false;
    var timer = null;
    var shown = false;

    var update = function () {
      var r = calculate(readForm(form));
      if (cat) {
        cat.hidden = !r.categorie;
        cat.className = 'calc__cat' + (r.categorie ? ' calc__cat--' + r.categorie : '');
        cat.innerHTML = r.categorie ? CATEGORIE_UITLEG[r.categorie] : '';
      }
      /* Tot het inkomen ingevuld is, blijft de uitnodiging staan; daarna rekent elke wijziging mee. */
      if (!r.inkomenIngevuld && !shown) return;
      shown = true;
      render(r, result);
      summary = summarize(r);
      if (opts.onSummary) opts.onSummary(summary);
      else {
        var field = $('#offerteForm input[name="premie_summary"]');
        if (field) field.value = summary;
      }
      /* Eén meting per calculator: pas als er een echte berekening is (inkomen + oppervlakte). */
      if (!tracked && r.inkomenIngevuld && !r.geenOppervlakte) {
        tracked = true;
        if (window.ingbelgTrack) window.ingbelgTrack('premie_check_complete', { totaal: Math.round(r.totaal), plaats: opts.place || 'pagina' });
      }
    };

    var schedule = function (e) {
      clearTimeout(timer);
      timer = setTimeout(update, e && e.type === 'input' ? 250 : 0);
    };
    form.addEventListener('input', schedule);
    form.addEventListener('change', schedule);
    form.addEventListener('submit', function (e) { e.preventDefault(); update(); });

    return { summary: function () { return summary; } };
  };

  window.ingbelgCalc = { init: init };
  Array.prototype.forEach.call(document.querySelectorAll('[data-calc]'), function (root) { init(root); });
})();
