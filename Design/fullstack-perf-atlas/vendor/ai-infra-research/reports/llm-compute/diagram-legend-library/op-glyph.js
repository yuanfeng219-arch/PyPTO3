(function (root) {
  const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

  function drawCapsule({id, category, label, x = 0, y = 0, width, height, compact = false, theme = 'dark'}, detail = 1) {
    const icon = root.PtoOpIcons?.find(entry => entry.id === category);
    if (!icon || category === 'add') {
      throw new TypeError(`OP ${id}: unsupported capsule category "${category}"`);
    }
    if (![x, y, width, height].every(Number.isFinite) || height <= 0 || width <= height) {
      throw new RangeError(`OP ${id}: expected finite coordinates and width > height > 0`);
    }

    const fill = theme === 'light' ? '#d5d5d5' : '#505050';
    const ink = theme === 'light' ? '#161616' : '#eee';
    const center = height / 2;
    const iconSize = height * 15 / 32;
    const badgeX = center + (width / 2 - center) * (1 - detail);
    const iconStart = center - iconSize / 2;
    const textX = width / 2;
    return `<g data-object="${escape(id)}" data-kind="op" data-op-category="${escape(category)}" transform="translate(${x} ${y})">
  <rect data-op-surface="capsule" width="${width}" height="${height}" rx="${center}" fill="var(--op-glyph-fill, ${fill})" stroke="none"/>
${compact ? '' : `  <circle data-op-surface="badge" cx="${badgeX}" cy="${center}" r="${height * 11 / 32}" fill="#101010" stroke="none"/>
  <path d="${escape(icon.path)}" transform="translate(${badgeX - iconSize / 2} ${iconStart}) scale(${iconSize / 24})" fill="none" stroke="#eee" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`}
  ${detail < 1 ? `<svg x="${badgeX + center}" width="${Math.max(0, width - badgeX - center)}" height="${height}" overflow="hidden" aria-hidden="true">` : ''}<text x="${detail < 1 ? textX - badgeX - center : textX}"${detail < 1 ? ` opacity="${detail}"` : ''} y="${center}" fill="var(--op-glyph-ink, ${ink})" font-size="${height * (compact ? 5 / 8 : 5 / 16)}" font-weight="${compact ? 650 : 500}" text-anchor="middle" dominant-baseline="middle">${escape(label)}</text>${detail < 1 ? '</svg>' : ''}
</g>`;
  }

  // Run after mounting in the visible SVG, so wrapping uses the active font.
  function layoutArchitectureOp(glyph, {projection = false, controlInset = 0} = {}) {
    const surface = glyph.querySelector('[data-op-surface="capsule"]');
    const label = glyph.querySelector('text');
    const badge = glyph.querySelector('[data-op-surface="badge"]');
    const w = Number(surface.getAttribute('width')), h = Number(surface.getAttribute('height'));
    const ns = glyph.namespaceURI;
    if (projection) {
      const slant=h * Math.tan(Math.PI / 12);
      const body=document.createElementNS(ns,'path');
      body.dataset.opSurface='projection';
      const radius=2, side=Math.hypot(slant,h);
      const upper=radius*h/(side+slant), lower=radius*(side+slant)/h;
      const dx=slant/side, dy=h/side;
      const arc='A '+radius+' '+radius+' 0 0 1 ';
      body.setAttribute('d',[
        'M '+upper+' 0', 'H '+(w-upper), arc+(w+dx*upper)+' '+(dy*upper),
        'L '+(w+slant-dx*lower)+' '+(h-dy*lower), arc+(w+slant-lower)+' '+h,
        'H '+(-slant+lower), arc+(-slant+dx*lower)+' '+(h-dy*lower),
        'L '+(-dx*upper)+' '+(dy*upper), arc+upper+' 0', 'Z'
      ].join(' '));
      body.setAttribute('fill', surface.getAttribute('fill'));
      body.setAttribute('stroke', 'none');
      surface.replaceWith(body);
    }
    const inset = badge ? Number(badge.getAttribute('cx')) + Number(badge.getAttribute('r')) + 5 : 5;
    const available = w - 2 * Math.max(inset, controlInset);
    const title = label.textContent;
    if (label.getComputedTextLength() <= available) return;
    const words = title.split(/\s+/);
    const splits = [];
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0,i).join(' '), words.slice(i).join(' ')];
      const lengths = lines.map(line => {
        label.textContent = line;
        return label.getComputedTextLength();
      });
      splits.push({lines, width: Math.max(...lengths)});
    }
    const best = splits.sort((a,b) => a.width - b.width)[0];
    label.textContent = title;
    if (!best || best.width > available) throw new RangeError('Increase the architecture column width for '+title);
    const leading = Number(label.getAttribute('font-size')) + 2;
    label.replaceChildren(...best.lines.map((line,i) => {
      const span = document.createElementNS(ns,'tspan');
      span.setAttribute('x',w/2);
      span.setAttribute('y',h/2+(i-.5)*leading);
      span.textContent = line;
      return span;
    }));
  }

  function render(options) {
    return drawCapsule(options);
  }

  // x and y locate the fully expanded box in canvas coordinates.
  function renderZoom(options) {
    const {x = 0, y = 0, width, height, scale, compactAt = .38, fullAt = .60} = options;
    if (![scale, compactAt, fullAt, x, y, width, height].every(Number.isFinite)
        || scale <= 0 || compactAt <= 0 || fullAt <= compactAt || height <= 0 || width < 2 * height) {
      throw new RangeError('OP zoom requires positive ordered scales and full width >= 2 × height');
    }
    const t = Math.max(0, Math.min(1, (scale - compactAt) / (fullAt - compactAt)));
    const detail = t * t * (3 - 2 * t);
    const currentWidth = 2 * height + (width - 2 * height) * detail;
    const left = x + (width - currentWidth) / 2;
    const bounds = {x: left, y, width: currentWidth, height};
    const cy = y + height / 2;
    return {
      detail, bounds,
      ports: {left: {x: left, y: cy}, right: {x: left + currentWidth, y: cy}},
      svg: drawCapsule({...options, ...bounds, compact: false}, detail),
    };
  }

  function renderResidual({variant, cx, cy, diameter}) {
    const symbols = {add: 'M4 12h16M12 4v16', 'hc-merge': root.PtoOpIcons?.find(icon => icon.id === 'mix')?.path};
    if (!Object.hasOwn(symbols, variant) || !symbols[variant]) {
      throw new TypeError(`Unsupported residual variant "${variant}"`);
    }
    if (![cx, cy, diameter].every(Number.isFinite) || diameter <= 0) {
      throw new RangeError('Residual glyph requires finite coordinates and a positive diameter');
    }
    const scale = diameter / 48;
    return `<g class="residual-glyph" data-residual-variant="${variant}" transform="translate(${cx} ${cy}) scale(${scale})">
  <circle class="residual-circle" r="24" fill="var(--residual-fill, #111)" stroke="var(--residual-ring, #ddd)" stroke-width="${Math.max(1.2, diameter * 1.6 / 38) / scale}"/>
  <path class="add-mark" d="${escape(symbols[variant])}" transform="translate(-12 -12)" fill="none" stroke="var(--residual-ink, #eee)" stroke-width="${Math.max(1, diameter / 24) / scale}" pointer-events="none"/>
</g>`;
  }

  root.PtoOpGlyph = {render, renderZoom, renderResidual, layoutArchitectureOp};
})(typeof window === 'undefined' ? globalThis : window);
