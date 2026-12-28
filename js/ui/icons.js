// SVG icon set for the NEPSE screener sections.
// Every icon is stroke-based with `viewBox="0 0 24 24"` and uses `currentColor`,
// so it inherits text color and can be recoloured with the `.c-icon--*` modifiers
// defined in assets/scss/components/_icons.scss.
//
// Decorative icons are rendered with `aria-hidden="true"` by the caller.
// Functional icons (e.g. inside a button) expose an accessible name on the parent.

const ICONS = {
  // Brand / section marks
  brand: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none"/>
      <polyline points="6 18 9 13 12 16 15 11 18 8" fill="none"/>
    </svg>`,

  // Data / trend
  chart: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <polyline points="3 12 6 9 9 14 12 8 15 13 18 11 21 16" fill="none"/>
      <circle cx="21" cy="16" r="1.2" fill="currentColor"/>
    </svg>`,

  // Money / price
  currency: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8" fill="none"/>
      <path d="M8 8h8M16 8l-4 4M12 13v4M7 15h10" fill="none"/>
    </svg>`,

  // Time / published
  clock: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none"/>
      <polyline points="12 12 12 6" fill="none"/>
      <polyline points="12 12 16.5 12" fill="none"/>
    </svg>`,

  // Directional trend (replaces ▲ / ▼ glyphs)
  "arrow-up": `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 20v-16M12 4l4 4M12 4l-4 4" fill="none"/>
    </svg>`,
  "arrow-down": `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 4v16M12 20l4-4M12 20l-4-4" fill="none"/>
    </svg>`,

  // Actions
  refresh: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M21 12a9 9 0 0 0-9-9 9.5 9.5 0 0 0-5 2.12l1.5 1.5" fill="none"/>
      <path d="M3 12a9 9 0 0 0 9 9 9.5 9.5 0 0 0 5-2.12l-1.5-1.5" fill="none"/>
    </svg>`,
  search: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="8" fill="none"/>
      <path d="M21 21l-4.3-4.3" fill="none"/>
    </svg>`,
  sort: `
    <svg class="c-icon c-icon--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 4v16M7 10l5-5 5 5M7 14l5 5 5-5" fill="none"/>
    </svg>`,

  // Signal pass / fail (replaces ✓ / ✗ glyphs)
  check: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <polyline points="20 6 9 17 4 12" fill="none"/>
    </svg>`,
  close: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6L6 18" fill="none"/>
    </svg>`,

  // Achievement / top performer
  trophy: `
    <svg class="c-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2l-1 15l10 3l-1 2H3l1-2l10-3zM9 12l2 2l4-4m-6 0l2-2l-2-2" fill="none"/>
      <path d="M9 12l2 2l4-4M7 12l2-2l-2-2" fill="none"/>
    </svg>`,

  // Document / source
  document: `
    <svg class="c-icon c-icon--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none"/>
      <polyline points="14 2 14 8 20 8" fill="none"/>
    </svg>`,
  "external-link": `
    <svg class="c-icon c-icon--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M18 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6M15 3h6v6" fill="none"/>
    </svg>`,
};

export function icon(name) {
  const svg = ICONS[name];
  if (!svg) return '';
  return svg;
}

export function iconHtml(name, extraClasses = '') {
  const svg = icon(name);
  if (!svg) return '';
  return svg.replace('<svg ', '<svg class="c-icon ' + extraClasses + '" ');
}
