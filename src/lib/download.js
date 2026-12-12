/**
 * Browser-side file output: downloads via Blob URLs and chart image export.
 * No network calls; everything is generated in memory.
 */

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(text, fileName, mime = 'text/plain') {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), fileName);
}

/** Read CSS custom properties so exported images match the current theme. */
function themeVars() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name) => cs.getPropertyValue(name).trim();
  const slots = [0, 1, 2, 3, 4, 5, 6, 7, 'none'];
  return {
    map: v('--map'),
    ink: v('--ink'),
    muted: v('--muted'),
    ground: v('--ground'),
    stationFill: v('--station-fill'),
    stationRing: v('--station-ring'),
    wide: v('--wide'),
    wideChip: v('--wide-chip'),
    wideChipInk: v('--wide-chip-ink'),
    narrowRing: v('--narrow-ring'),
    narrowChip: v('--narrow-chip'),
    narrowChipInk: v('--narrow-chip-ink'),
    accent: v('--accent'),
    accentTint: v('--accent-tint'),
    lines: slots.map((s) => [s, v(`--line-${s}`), v(`--bt-${s}`)])
  };
}

/** Standalone stylesheet embedded into exported SVGs (CSS vars resolved to literal colours). */
function exportCss(t) {
  const lineRules = t.lines.map(([s, c, bt]) => `.ln-${s}{stroke:${c}} .bf-${s}{fill:${c}} .bt-${s}{fill:${bt}}`).join('\n  ');
  return `
  text{font-family:'Rethink Sans',system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;fill:${t.ink}}
  .casing{fill:none;stroke:${t.map};stroke-width:10;stroke-linejoin:round;stroke-linecap:round}
  .ln{fill:none;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}
  .ln.dashed,.casing.dashed{stroke-dasharray:2 7} .ln.dashed{stroke-width:4}
  ${lineRules}
  .hit{fill:transparent}
  .highlight .hit{fill:${t.accentTint};stroke:${t.accent};stroke-width:2}
  .interchange{fill:${t.stationFill};stroke:${t.stationRing};stroke-width:3.5}
  .interchange.virtual{stroke-dasharray:4 3}
  .halo{fill:none;stroke-width:3} .halo.wide{stroke:${t.wide}} .halo.narrow{stroke:${t.narrowRing};stroke-dasharray:4 3}
  .station-name{font-size:14px;font-weight:700}
  .station-title,.stop-title,.station-meta{font-size:11.5px;fill:${t.muted}} .station-meta{font-weight:600}
  .stop-name{font-size:13px;font-weight:700}
  .bullet-code{font-size:8px;font-weight:700}
  .chip.wide{fill:${t.wideChip}} .chip.narrow{fill:${t.narrowChip}}
  .chip-text{font-size:9.5px;font-weight:700;letter-spacing:.04em} .chip-text.wide{fill:${t.wideChipInk}} .chip-text.narrow{fill:${t.narrowChipInk}}
  .more rect{fill:${t.ground};stroke:${t.ink};stroke-width:2} .more text{font-size:11px;font-weight:700}
  .dim{opacity:.16}
  `;
}

/**
 * Serialize the visible chart (current zoom/pan) to a standalone SVG string.
 */
export function chartToSvgString(svgEl) {
  const t = themeVars();
  const { width, height } = svgEl.getBoundingClientRect();
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(Math.round(width)));
  clone.setAttribute('height', String(Math.round(height)));
  clone.setAttribute('viewBox', `0 0 ${Math.round(width)} ${Math.round(height)}`);
  clone.removeAttribute('class');
  clone.removeAttribute('style');
  // Strip interactive-only attributes
  clone.querySelectorAll('[tabindex]').forEach((el) => el.removeAttribute('tabindex'));
  clone.querySelectorAll('[role],[aria-label],[aria-expanded]').forEach((el) => ['role', 'aria-label', 'aria-expanded'].forEach((a) => el.removeAttribute(a)));
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = exportCss(t);
  clone.insertBefore(style, clone.firstChild);
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', t.map || '#ffffff');
  clone.insertBefore(bg, style.nextSibling);
  return { svg: new XMLSerializer().serializeToString(clone), width, height };
}

export function exportSvg(svgEl, fileName = 'spanscope-org-chart.svg') {
  const { svg } = chartToSvgString(svgEl);
  downloadText('<?xml version="1.0" encoding="UTF-8"?>\n' + svg, fileName, 'image/svg+xml');
}

/** Rasterize the SVG via an offscreen canvas at 2x for crisp output. */
export function exportPng(svgEl, fileName = 'spanscope-org-chart.png', scale = 2) {
  const { svg, width, height } = chartToSvgString(svgEl);
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (blob) {
            downloadBlob(blob, fileName);
            resolve();
          } else reject(new Error('PNG encoding failed'));
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not render chart image'));
    };
    img.src = url;
  });
}
