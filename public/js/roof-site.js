/* INGBELG — koppelt de 3D-dakmodule (/ingbelg-roof/, ongewijzigd) aan deze site.
   1. Laadt de module pas na de eerste interactie: de hero en de telefoon blijven snel.
   2. Schuift de onderkant van het 3D-beeld boven de vaste balk 'Bellen / WhatsApp / Plaatsbezoek' op de telefoon.
   3. Zonder videoversnelling (software-WebGL) bevriest de scène de pagina seconden lang: dan meteen de platte
      doorsnede van de module.
   4. De calculator van de module (demoprijzen) staat uit: 'Bereken uw prijs' opent ons eigen venster 'Wat kost uw dak?'
      (offerte.js, dakprijs.js) en neemt de gekozen pannenkleur mee. Zolang die prijzen niet actief zijn, is het 'Gratis plaatsbezoek' met het gewone keuzemenu.
   5. Houdt de pagina op haar plaats als de module start (menu-klik onderweg, of bezoeker al voorbij het blok). */
(function () {
  var roof = document.querySelector('ingbelg-roof');
  if (!roof) return;
  var files = ['/ingbelg-roof/bridge-v6.js?v=6', '/ingbelg-roof/roof.js?v=7'];
  var events = ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'keydown'];
  var started = false, target = null, targetAt = 0;

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    var id = a && a.getAttribute('href').slice(1);
    if (id && document.getElementById(id)) { target = document.getElementById(id); targetAt = Date.now(); }
  });

  function fastGpu() {
    try {
      var gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (!gl) return false;
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
    } catch (e) { return false; }
  }

  function start() {
    if (started) return;
    started = true;
    if (!fastGpu()) {
      var original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type) {
        // enkel het canvas van de dakmodule krijgt geen WebGL: de module schakelt dan zelf over op de doorsnede
        return this.id === 'dakcanvas' && /webgl/.test(type) ? null : original.apply(this, arguments);
      };
    }
    events.forEach(function (e) { removeEventListener(e, start); });
    files.forEach(function (src, i) {
      var s = document.createElement('script');
      s.src = src; s.async = false;               // volgorde behouden: eerst bridge, dan roof
      if (i === files.length - 1) s.onload = ready;
      document.body.appendChild(s);
    });
  }

  var anchors = window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto');
  var before = roof.offsetHeight;
  if (window.ResizeObserver) new ResizeObserver(function () {
    if (!roof.shadowRoot) { before = roof.offsetHeight; }
  }).observe(roof);

  function prijsActief() {
    var tpl = document.getElementById('offerteTpl');
    var dlg = document.querySelector('dialog.ovl') || (tpl && tpl.content.querySelector('dialog'));
    var stand = dlg && dlg.getAttribute('data-prijs-actief');
    return (stand && stand !== '0') || /[?&]voorbeeld=prijs(&|$)/.test(location.search);
  }

  function useOwnCalculator(shadow) {
    var prijs = prijsActief();
    shadow.querySelectorAll('a[href="#dakprijs"]').forEach(function (a) {
      var arrow = a.querySelector('span');
      a.textContent = prijs ? 'Bereken uw prijs' : 'Gratis plaatsbezoek';
      if (arrow) { a.append(' ', arrow); arrow.textContent = '\u2197'; }
      a.setAttribute('href', '#contact');
      a.onclick = function (e) {
        e.preventDefault();
        var pan = shadow.querySelector('#dtiles [aria-pressed="true"]');   // gekozen pannenkleur gaat mee naar het venster
        if (window.ingbelgOfferte && window.HTMLDialogElement) window.ingbelgOfferte.open(prijs ? 'prijs' : 'menu', { kleur: pan && pan.getAttribute('data-idx') });
        else document.getElementById('contact').scrollIntoView();
      };
    });
    var label = shadow.querySelector('.dtop .dlabel');
    if (label) label.textContent = 'Dakopbouw in 3D';
  }

  function ready() {
    if (!roof.shadowRoot) return;
    var style = document.createElement('style');
    style.textContent = '#dakprijs{display:none}.dbottom{margin-bottom:var(--site-bar,0px)}' +
      // prijsknop boven: volle rode knop zoals de rest van de site (vraag van de klant, 30/12/2026)
      '.dtop .dlink{display:inline-block;padding:15px 26px;border-radius:32px;background:var(--red,#D3372C);color:#fff;font-size:18px;font-weight:700;line-height:1.1;white-space:nowrap;text-shadow:none;box-shadow:0 10px 28px -8px #000a;transition:background .2s}' +
      '.dtop .dlink span,.dtop .dlink:hover{color:#fff}.dtop .dlink:hover{background:var(--red-dark,#A8271E)}' +
      '.dtop .dlink:focus-visible{outline:3px solid #fff;outline-offset:3px}' +
      '@media(max-width:760px){.dtop .dlink{padding:13px 18px;font-size:16px}}@media(max-width:350px){.dtop .dlink{padding:12px 14px;font-size:15px}}';
    roof.shadowRoot.appendChild(style);
    useOwnCalculator(roof.shadowRoot);
    var delta = roof.offsetHeight - before;
    if (target && Date.now() - targetAt < 4000) {
      if (target !== roof) target.scrollIntoView();   // menu-klik was nog onderweg
    } else if (!anchors && roof.getBoundingClientRect().bottom - delta < 0) {
      scrollBy({ top: delta, behavior: 'instant' });  // Safari kent geen scroll anchoring
    }
    var bar = document.querySelector('.mobilebar');
    if (!bar || !window.ResizeObserver) return;
    new ResizeObserver(function () { roof.style.setProperty('--site-bar', bar.offsetHeight + 'px'); }).observe(bar);
  }

  events.forEach(function (e) { addEventListener(e, start, { passive: true }); });
  if (location.hash === '#dakopbouw') addEventListener('load', start);
})();
