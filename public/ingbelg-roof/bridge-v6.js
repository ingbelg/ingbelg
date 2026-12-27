/* Site-specific connector. No remote requests, no automatic form submission. */
(() => {
  const block = document.querySelector('ingbelg-roof#dakopbouw');
  if (!block || block.hasAttribute('data-adapter')) return;
  block.dataset.adapter = 'v6';
  const header = document.querySelector('#header');
  const measure = () => {
    const fixed = header && ['fixed','sticky'].includes(getComputedStyle(header).position);
    const height = header ? (fixed ? Math.ceil(header.getBoundingClientRect().height) : 0) : Number(block.getAttribute('header-offset') || 0);
    block.style.scrollMarginTop = height+'px';
    if (block.getAttribute('header-offset') !== String(height)) {
      block.setAttribute('header-offset',String(height));
      block.dispatchEvent(new Event('ingbelg-resize'));
    }
  };
  measure();
  if (header && window.ResizeObserver) new ResizeObserver(measure).observe(header);
  addEventListener('resize',measure,{passive:true});
  // Only update the quote in the main contact form. Keep any message the visitor has written.
  let previous = '';
  block.addEventListener('ingbelg:quote', ev => {
    if (ev.defaultPrevented) return;
    const field = document.querySelector('#contact #offerteForm textarea[name="bericht"]');
    const section = document.getElementById('contact');
    const root = block.shadowRoot;
    const summary = ev.detail.summary;
    if (!field || !section || field.disabled || field.readOnly || !field.getClientRects().length) {
      const copy = root && root.getElementById('estimateCopy');
      if (copy) {
        ev.preventDefault(); copy.hidden=false; copy.value=summary; copy.focus(); copy.select();
      }
      return;
    }
    ev.preventDefault();
    let message = field.value;
    if (previous && message.includes(previous)) message = message.replace(previous,'');
    if (!message.includes(summary)) message += (message && !message.endsWith('\n\n') ? '\n\n' : '')+summary;
    field.value = message;
    previous=summary;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
    section.scrollIntoView({block:'start'});
  });
})();
