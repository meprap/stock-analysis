---
name: bootstrap-frontend
description: Build distinctive, production-grade, accessible front-end interfaces with Bootstrap 5.3 (classes, components, utilities, CSS variables, color modes), custom SCSS, and a modular architecture, avoiding generic default-Bootstrap or AI-looking design. Use when creating or refactoring HTML/Blade/JSX templates, pages, or components, theming Bootstrap with Sass, writing utilities, or reviewing front-end code for design quality, consistency, accessibility, and performance.
---

# Bootstrap Front-End Skill

Target: **Bootstrap 6.0.0-alpha.2.x** (latest 6.0.0-alpha.2).

## 1. Core principles

1. **Markup first, CSS second.** Reach for Bootstrap classes and utilities before writing custom CSS.
2. **Customize through Sass variables and CSS variables, never by overriding compiled CSS.** No `!important` wars, no editing `node_modules`.
3. **Mobile-first.** Base styles are for the smallest screen; scale up with `-sm`, `-md`, `-lg`, `-xl`, `-xxl`.
4. **Modular.** One component = one partial = one responsibility. Import only what you use.
5. **Accessible by default.** Semantic HTML, keyboard support, ARIA only when native semantics are not enough.
6. **Don't reinvent.** If a Bootstrap component/utility covers 80% of the need, extend it with a modifier class instead of building a new one.
7. **Design with intent.** Bootstrap provides structure; aesthetics (type, color, motion, composition, detail) come from deliberate choices made in sections 2 and 3, not from defaults.

## 2. Design direction (decide this BEFORE coding)

Bootstrap is a foundation, not a look. Unstyled Bootstrap (default blue, default type, centered container, three equal cards) is exactly the generic result to avoid. Commit to a clear aesthetic direction, then build it on top of Bootstrap's structure.

Answer these first (state the answers in 2 to 4 lines before writing code):
- **Purpose**: What problem does this interface solve? Who uses it?
- **Tone**: Pick a clear direction and commit: brutally minimal, maximalist, retro-futuristic, organic/natural, luxury/refined, playful/toy-like, editorial/magazine, brutalist/raw, art deco/geometric, soft/pastel, industrial/utilitarian, etc.
- **Constraints**: Framework, performance budget, accessibility level, browser support, existing brand guidelines.
- **Differentiation**: What is the one thing someone will remember about this interface?

Rules:
- **Intentionality over intensity.** Bold maximalism and refined minimalism both work; timid, half-committed design does not.
- **Match implementation complexity to the vision.** Maximalist = layered effects, rich motion, elaborate SCSS. Minimalist = restraint, precision in spacing, type, and small details.
- **Existing brand or design system wins.** If the project already has tokens, fonts, or guidelines, use them; apply the rest of this section within those limits.
- **No two projects should look the same.** Vary fonts, palettes, themes (light/dark), and layouts between tasks. Don't converge on the same "safe" choices every time.
- **Distinctive does not mean inaccessible.** Keep semantic markup, contrast, focus states, and reduced-motion support while being bold.

## 3. Distinctive aesthetics with Bootstrap

Keep Bootstrap's markup, grid, and JS behavior; change the look through tokens (Sass variables, CSS variables, maps) plus a small amount of custom SCSS.

### Typography
- Choose a distinctive display font paired with a refined body font. Avoid defaulting to Inter, Roboto, Arial, or system-font stacks unless the brand requires it.
- Wire it through variables, not per-element rules: `$font-family-sans-serif`, `$headings-font-family`, `$display-font-family`, `$headings-font-weight`, `$display-font-weight`, `$headings-line-height`.
- Use a real typographic scale and contrast between sizes: oversized display headings, small tracked-out labels, tight or generous leading to match the tone.
- Fluid type: keep RFS (`$enable-rfs: true`) or use `clamp()` tokens for headings.
- Self-host fonts, subset them, use `font-display: swap`, and always provide a fallback stack.

### Color and theme
- Commit to a cohesive palette: **one dominant color + one or two sharp accents** beats evenly distributed timid palettes.
- Replace Bootstrap's default `$primary` and the rest of `$theme-colors`; never ship the default blue by accident.
- Drive everything through CSS variables (`--bs-*` plus project tokens such as `--brand-ink`, `--brand-paper`, `--brand-accent`) so light and dark modes stay consistent.
- Avoid cliches: purple gradients on white, generic blue-to-teal gradients, grey-on-white cards with soft drop shadows.
- Always verify contrast (`$min-contrast-ratio: 4.5`) after choosing bold colors.

### Motion
- Prioritize **one orchestrated page-load moment** (staggered reveal) over scattered micro-interactions; add focused hover/focus/scroll effects where they carry meaning.
- Animate `transform` and `opacity` only; use Bootstrap's `$transition-base` / `$transition-fade` or your own easing tokens.
- Always provide a `prefers-reduced-motion` fallback.
- For complex scroll or timeline work, a library (GSAP/ScrollTrigger, Lenis) is fine; keep it in its own JS module and don't fight Bootstrap's component JS.

```scss
// components/_reveal.scss
.reveal > * {
  opacity: 0;
  transform: translateY(1.5rem);
  animation: reveal .8s cubic-bezier(.2, .7, .2, 1) forwards;
  animation-delay: calc(var(--i, 0) * 80ms + 150ms);   // <h1 style="--i:0"> <p style="--i:1">
}
@keyframes reveal { to { opacity: 1; transform: none; } }

@media (prefers-reduced-motion: reduce) {
  .reveal > * { animation: none; opacity: 1; transform: none; }
}
```

### Spatial composition
- Break the "centered container + equal columns" habit: asymmetric columns (`col-lg-7` / `col-lg-4 offset-lg-1`), overlap (negative margins with `$enable-negative-margins`, `position-*` + `translate-middle`), diagonal flow (`clip-path`, rotated blocks), grid-breaking elements (`mx-n*`, full-bleed sections).
- Choose **generous negative space OR controlled density** and apply it consistently.
- Use `d-grid` / CSS Grid with `grid-template-areas` when the layout is editorial or irregular; use the Bootstrap grid when it is a standard content flow.

### Backgrounds and visual details
- Create atmosphere and depth instead of flat solid colors: gradient meshes, noise/grain textures, geometric patterns, layered transparencies, dramatic shadows, decorative borders, custom cursors, SVG shapes.
- Put them in CSS variables or `background` layers so they adapt to color modes; keep decorative layers `aria-hidden` / `pointer-events: none`.
- Keep image and effect weight in check (inline SVG, CSS gradients, small tiled textures).

### Reskinning components (instead of accepting defaults)
Change the component tokens so buttons, cards, forms, and navs look designed:

```scss
// Sharp, brutalist direction (example only; choose per project)
$border-radius: 0;
$border-width: 2px;
$btn-border-width: 2px;
$btn-font-weight: 700;
$btn-box-shadow: 4px 4px 0 var(--bs-body-color);
$card-border-radius: 0;
$headings-font-weight: 800;

// Soft, refined direction (example only)
$border-radius: 1.25rem;
$box-shadow: 0 1.5rem 3rem -1rem rgba(0, 0, 0, .15);
$headings-font-weight: 400;
$spacer: 1.25rem;
```

| Tone | Typical token moves |
|------|---------------------|
| Brutalist / raw | 0 radius, thick borders, hard offset shadows, monospace or heavy grotesk, stark palette |
| Luxury / refined | Serif display, hairline borders, generous `$spacer`, muted dark palette, slow easing |
| Playful / toy-like | Large radii, saturated palette, chunky type, bouncy easing, sticker-like shadows |
| Editorial / magazine | Oversized display type, strong typographic hierarchy, asymmetric columns, rules and captions |
| Industrial / utilitarian | Tight spacing, monospace labels, grid lines, restrained palette with one signal color |
| Soft / pastel | Tinted neutrals, large radii, low-contrast surfaces with a single confident accent (still pass contrast) |

## 4. Breakpoints and grid

| Name | Prefix | Min width |
|------|--------|-----------|
| Extra small | (none) | 0 |
| Small | `sm` | 576px |
| Medium | `md` | 768px |
| Large | `lg` | 992px |
| Extra large | `xl` | 1200px |
| XXL | `xxl` | 1400px |

```html
<div class="container">                       <!-- or container-fluid / container-lg -->
  <div class="row g-3 g-lg-4">                <!-- gutters: g-*, gx-*, gy-* -->
    <div class="col-12 col-md-6 col-xl-4">…</div>
    <div class="col-12 col-md-6 col-xl-4">…</div>
  </div>
</div>
```

- Use `row-cols-1 row-cols-md-2 row-cols-lg-3` for equal-width card grids.
- Use `offset-*`, `order-*`, `order-md-*` sparingly; prefer logical source order for accessibility.
- Every `.col*` must be a direct child of `.row`; every `.row` must be inside a `.container*` (or another `.col*`).
- For layouts that grids can't express, use flex utilities (`d-flex`, `justify-content-*`, `align-items-*`, `gap-*`) or CSS Grid (`d-grid` + `gap-*`, or the opt-in Sass CSS Grid via `$enable-cssgrid`).

## 5. Utility classes cheat sheet

**Spacing** – `{m|p}{t|b|s|e|x|y}-{bp}-{0-5|auto}`, plus `gap-*`, `row-gap-*`, `column-gap-*`. Negative margins are off by default (`$enable-negative-margins`).

**Display / flex** – `d-none d-md-block`, `d-flex`, `d-inline-flex`, `d-grid`, `flex-column`, `flex-wrap`, `flex-grow-1`, `flex-shrink-0`, `justify-content-between`, `align-items-center`, `align-self-*`, `order-*`.

**Sizing** – `w-25 w-50 w-75 w-100 w-auto`, `h-100`, `mw-100`, `vh-100`, `min-vh-100`, `vw-100`.

**Typography** – `fs-1…fs-6`, `display-1…display-6`, `fw-light|normal|medium|semibold|bold`, `fst-italic`, `lh-1|sm|base|lg`, `text-start|center|end` (+ responsive), `text-wrap|text-nowrap|text-truncate`, `text-break`, `text-uppercase`, `font-monospace`.

**Color (5.3 aware of color modes)**
- Text: `text-primary`, `text-primary-emphasis`, `text-body`, `text-body-secondary`, `text-body-tertiary`, `text-opacity-*`
- Background: `bg-primary`, `bg-primary-subtle`, `bg-body`, `bg-body-secondary`, `bg-body-tertiary`, `bg-opacity-*`, `bg-gradient`
- Combined: `text-bg-primary` (auto-contrast text on a colored background)
- Border: `border`, `border-top`, `border-0`, `border-primary-subtle`, `border-opacity-*`, `border-1…border-5`
- Links: `link-primary`, `link-body-emphasis`, `link-opacity-*`, `link-offset-*`, `link-underline-*`, `link-underline-opacity-*`, `icon-link`

**Shape and depth** – `rounded`, `rounded-0…5`, `rounded-circle`, `rounded-pill`, `rounded-top|end|bottom|start`, `shadow-none|sm|(default)|lg`.

**Position** – `position-relative|absolute|fixed|sticky`, `top-0 start-0 end-0 bottom-0`, `top-50 start-50 translate-middle`, `fixed-top`, `sticky-top`, `sticky-{bp}-top`.

**Layering and overflow** – `z-n1 z-0 z-1 z-2 z-3`, `overflow-auto|hidden|visible|scroll`, `overflow-x-*`, `overflow-y-*`.

**Media** – `img-fluid`, `object-fit-cover|contain|fill|scale|none`, `ratio ratio-16x9` (also `ratio-1x1`, `ratio-4x3`, `ratio-21x9`; custom via `--bs-aspect-ratio`).

**Helpers** – `stretched-link`, `visually-hidden`, `visually-hidden-focusable`, `vstack`, `hstack`, `vr`, `clearfix`, `focus-ring`, `focus-ring-*`, `text-decoration-none`, `user-select-none`, `pe-none`, `pe-auto`, `placeholder-glow`.

**Visibility and accessibility** – `visible`, `invisible`, `d-print-none`, `d-print-block`.

Prefer a small, readable class list. If a single element needs more than roughly 8 to 10 utilities repeatedly, extract a component class in SCSS (`@extend` is discouraged; use mixins and CSS variables).

## 6. Components (what to use, key pointers)

Use Bootstrap's documented markup exactly; structure and class names matter for JS and styling.

- **Navbar**: `navbar navbar-expand-lg` + `navbar-brand`, `navbar-toggler` (with `aria-controls`, `aria-expanded`, `aria-label`), `collapse navbar-collapse`, `navbar-nav`, `nav-link active` + `aria-current="page"`. Use `data-bs-theme="dark"` on the navbar for dark nav (the old `navbar-dark` is deprecated).
- **Offcanvas**: mobile menus, filters, carts. `offcanvas offcanvas-start|end|top|bottom`, `data-bs-toggle="offcanvas"`. Use `offcanvas-lg` etc. for responsive "offcanvas below a breakpoint".
- **Modal**: `modal fade` > `modal-dialog modal-dialog-centered modal-dialog-scrollable` > `modal-content`. Use `aria-labelledby`, `tabindex="-1"`. Prefer `modal-fullscreen-md-down` for small screens.
- **Dropdown**: `dropdown`, `dropdown-toggle`, `dropdown-menu`, `dropdown-item`; use `data-bs-auto-close`, `data-bs-display="static"` when inside navbars needing no Popper.
- **Cards**: `card`, `card-body`, `card-title`, `card-img-top`, `card-footer`; use `h-100` for equal heights in rows; `stretched-link` for clickable cards (only one per card).
- **Accordion**: `accordion` > `accordion-item` > `accordion-header` + `accordion-collapse collapse`; add `data-bs-parent` for single-open, `accordion-flush` for borderless.
- **Tabs and pills**: `nav nav-tabs|nav-pills` with `role="tablist"`, `data-bs-toggle="tab"`, panes with `tab-pane fade show active`.
- **Forms**: `form-label`, `form-control`, `form-select`, `form-check`, `form-switch`, `form-range`, `input-group`, `form-floating`, `form-text`; validation via `needs-validation` + `was-validated` or `is-valid` / `is-invalid` with `valid-feedback` / `invalid-feedback`. Always pair labels with inputs (`for`/`id`).
- **Buttons**: `btn btn-primary|secondary|…`, `btn-outline-*`, `btn-sm|lg`, `btn-close`, `btn-group`, `btn-toolbar`. Use `<button>` for actions, `<a>` for navigation. Never `<a class="btn">` without `href` for actions.
- **Alerts / toasts / badges**: `alert alert-*` + `role="alert"`; `toast` inside `toast-container position-fixed`; `badge text-bg-*`, `position-absolute translate-middle` for notification dots.
- **Other**: `breadcrumb`, `pagination`, `list-group`, `progress`, `spinner-border|grow`, `placeholder`, `carousel`, `collapse`, `scrollspy`, tooltips, popovers.

### Component-level CSS variables (preferred override path)

Bootstrap 5.3 exposes variables on components. Override locally instead of writing new rules:

```scss
.btn-brand {
  --bs-btn-color: #fff;
  --bs-btn-bg: var(--brand);
  --bs-btn-border-color: var(--brand);
  --bs-btn-hover-bg: #{shade-color($brand, 10%)};
  --bs-btn-hover-border-color: #{shade-color($brand, 12%)};
  --bs-btn-focus-shadow-rgb: 49, 132, 253;
  --bs-btn-active-bg: #{shade-color($brand, 20%)};
  --bs-btn-disabled-bg: var(--brand);
}
```

```html
<div class="card" style="--bs-card-spacer-y: 2rem; --bs-card-border-radius: 1rem;">…</div>
```

## 7. Color modes (light / dark / auto)

- Set `data-bs-theme="light|dark"` on `<html>` (global) or on any element (scoped).
- Write theme-aware CSS using Bootstrap's variables: `var(--bs-body-bg)`, `var(--bs-body-color)`, `var(--bs-border-color)`, `var(--bs-secondary-bg)`, `var(--bs-primary-text-emphasis)`, `var(--bs-primary-bg-subtle)`.
- In Sass use the `color-mode(dark)` mixin for dark overrides:

```scss
.hero {
  background: var(--bs-body-bg);
  @include color-mode(dark) {
    background: var(--bs-tertiary-bg);
  }
}
```

- Persist the choice in `localStorage` and respect `prefers-color-scheme` when set to `auto`. Set the attribute in an inline `<head>` script to prevent a flash of the wrong theme.
- Import `variables-dark` so custom dark values are available (`@import "bootstrap/scss/variables-dark";`).
- Never hard-code `#fff` / `#000` for surfaces or text.

## 8. SCSS setup (Bootstrap 5.3)

Install: `npm i bootstrap @popperjs/core` (+ `sass`, `bootstrap-icons` if needed).

Bootstrap 5.3 is still authored with `@import`. Dart Sass warns about `@import` deprecation; either silence it or keep Bootstrap pinned until v6 migrates to `@use`.

```scss
// vite.config.js → css.preprocessorOptions.scss: { quietDeps: true, silenceDeprecations: ['import','global-builtin','color-functions','mixed-decls'] }
```

**Correct import order** in `main.scss`:

```scss
// 1. Functions first (needed to compute variables)
@import "bootstrap/scss/functions";

// 2. Your variable overrides (BEFORE Bootstrap's variables, so !default works)
@import "abstracts/variables";

// 3. Bootstrap variables, dark variables, maps, mixins, root
@import "bootstrap/scss/variables";
@import "bootstrap/scss/variables-dark";
@import "bootstrap/scss/maps";
@import "bootstrap/scss/mixins";
@import "bootstrap/scss/utilities";

// 4. Optional: modify maps AFTER variables, BEFORE the rest
@import "abstracts/maps";          // $theme-colors, $grid-breakpoints, $utilities tweaks

// 5. Layout and content (import only what the project uses)
@import "bootstrap/scss/root";
@import "bootstrap/scss/reboot";
@import "bootstrap/scss/type";
@import "bootstrap/scss/images";
@import "bootstrap/scss/containers";
@import "bootstrap/scss/grid";
@import "bootstrap/scss/helpers";

// 6. Components (comment out what you don't need)
@import "bootstrap/scss/buttons";
@import "bootstrap/scss/forms";
@import "bootstrap/scss/nav";
@import "bootstrap/scss/navbar";
@import "bootstrap/scss/card";
@import "bootstrap/scss/dropdown";
@import "bootstrap/scss/modal";
@import "bootstrap/scss/offcanvas";
@import "bootstrap/scss/transitions";
// …accordion, alert, badge, breadcrumb, close, list-group, pagination, progress, spinners, toasts, tooltip, popover

// 7. Utilities API (must come after the components/helpers it extends)
@import "bootstrap/scss/utilities/api";

// 8. Your project code
@import "base/index";
@import "layout/index";
@import "components/index";
@import "pages/index";
@import "utilities/index";
```

### Common variable overrides

```scss
// abstracts/_variables.scss
// Example values only: pick a palette per project, never ship Bootstrap defaults
$primary:   #d94f30;
$secondary: #2b2d42;
$enable-shadows: false;
$enable-gradients: false;
$enable-negative-margins: true;
$enable-cssgrid: false;
$enable-dark-mode: true;
$enable-reduced-motion: true;
// Example only: choose distinctive fonts per project (avoid defaulting to Inter/Roboto/Arial/system)
$font-family-sans-serif: "Instrument Sans", "Helvetica Neue", Arial, sans-serif;
$headings-font-family: "Fraunces", Georgia, serif;
$display-font-family: $headings-font-family;
$font-size-base: 1rem;
$border-radius: .5rem;
$spacer: 1rem;
$btn-focus-width: .2rem;
$grid-gutter-width: 1.5rem;
$container-max-widths: (sm: 540px, md: 720px, lg: 960px, xl: 1140px, xxl: 1320px);
$min-contrast-ratio: 4.5;   // WCAG AA
```

### Extending maps

```scss
$custom-colors: ("brand": #d94f30, "accent": #1b998b);   // example values
$theme-colors: map-merge($theme-colors, $custom-colors);   // generates .btn-brand, .text-bg-brand, .alert-brand, etc.
$theme-colors-rgb: map-loop($theme-colors, to-rgb, "$value");
```

For 5.3 subtle/emphasis variants of custom colors, also extend `$theme-colors-text`, `$theme-colors-bg-subtle`, `$theme-colors-border-subtle` (and their `-dark` counterparts).

### Custom breakpoints / spacers

```scss
$spacers: map-merge($spacers, (6: $spacer * 4, 7: $spacer * 6));
$grid-breakpoints: (xs: 0, sm: 576px, md: 768px, lg: 992px, xl: 1200px, xxl: 1400px);
```

### Utilities API

```scss
$utilities: map-merge($utilities, (
  "cursor": (
    property: cursor,
    class: cursor,
    responsive: false,
    values: auto pointer grab,
  ),
  "max-width": (
    property: max-width,
    class: mw,
    responsive: true,
    values: (320: 320px, 480: 480px, 640: 640px, prose: 65ch),
  ),
));
// Remove what you don't need to shrink CSS:
$utilities: map-remove($utilities, "float", "user-select");
```

### Useful mixins and functions

`media-breakpoint-up(md)`, `media-breakpoint-down(lg)`, `media-breakpoint-between(md, xl)`, `media-breakpoint-only(md)`, `button-variant()`, `color-mode()`, `tint-color()`, `shade-color()`, `shift-color()`, `rgba()`, `to-rgb()`, `color-contrast()`, `divide()`, `add()`, `subtract()`, `escape-svg()`, `make-col()`, `make-row()`.

Never use `@extend .btn` or other Bootstrap classes; prefer mixins, `@include`, or CSS variables.

## 9. Modular SCSS architecture (7-1, adapted)

```
src/
├─ scss/
│  ├─ main.scss                 # single entry; only @imports
│  ├─ abstracts/
│  │  ├─ _variables.scss        # Bootstrap + project variable overrides
│  │  ├─ _maps.scss             # $theme-colors, $utilities, etc.
│  │  ├─ _mixins.scss           # project mixins
│  │  ├─ _functions.scss        # project functions
│  │  └─ _index.scss
│  ├─ base/
│  │  ├─ _reboot-overrides.scss
│  │  ├─ _typography.scss
│  │  ├─ _a11y.scss             # skip link, focus rings, reduced motion
│  │  └─ _index.scss
│  ├─ layout/
│  │  ├─ _header.scss
│  │  ├─ _footer.scss
│  │  ├─ _section.scss
│  │  └─ _index.scss
│  ├─ components/               # one file per component
│  │  ├─ _hero.scss
│  │  ├─ _card-product.scss
│  │  ├─ _btn-brand.scss
│  │  └─ _index.scss
│  ├─ pages/                    # page-specific only when truly unique
│  │  └─ _home.scss
│  ├─ utilities/                # custom utility classes (non-API)
│  └─ vendors/                  # 3rd-party CSS (swiper, glightbox…)
└─ js/
   ├─ main.js
   ├─ bootstrap.js              # selective Bootstrap JS imports
   └─ components/               # one module per interactive component
```

**Rules**
- One file, one component. File name = class name (`_card-product.scss` → `.card-product`).
- Naming: **BEM** (`.card-product__title`, `.card-product--featured`). Keep Bootstrap classes in markup, project classes for project-specific design.
- Max nesting depth: **3**. Never nest by DOM structure.
- No magic numbers; use variables or Bootstrap's functions (`$spacer * .5`).
- Use `@include media-breakpoint-up(md) { … }` instead of raw `@media`.
- Component styles must work when dropped anywhere (no dependence on a parent page class).
- Keep the specificity flat: one class per selector where possible; no IDs for styling; no `!important` (the one exception is a documented utility).
- Prefer logical properties (`margin-inline`, `padding-block`, `inset-inline-start`) for RTL-readiness; Bootstrap uses `start` / `end`, never `left` / `right`, in utilities.

### Component template

```scss
// components/_card-product.scss
.card-product {
  --card-product-gap: #{$spacer};
  --card-product-radius: var(--bs-border-radius-lg);

  display: flex;
  flex-direction: column;
  gap: var(--card-product-gap);
  border-radius: var(--card-product-radius);
  background: var(--bs-body-bg);
  border: var(--bs-border-width) solid var(--bs-border-color);

  &__media { aspect-ratio: 4 / 3; object-fit: cover; }
  &__title { font-size: $h5-font-size; margin: 0; }

  &--featured { border-color: var(--bs-primary); }

  @include media-breakpoint-up(lg) {
    --card-product-gap: #{$spacer * 1.5};
  }
}
```

## 10. JavaScript

- Use Bootstrap **ES modules** and import only what you need:

```js
// js/bootstrap.js
import { Collapse, Dropdown, Modal, Offcanvas, Tooltip, Toast } from 'bootstrap';

document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => new Tooltip(el));
```

- Dropdowns, tooltips, popovers need `@popperjs/core` (the `bootstrap.bundle` includes it; with ES modules install it as a peer dependency).
- Use `Modal.getOrCreateInstance(el)` instead of `new Modal(el)` repeatedly. Call `.dispose()` when removing elements from the DOM (SPA, Swup, Turbo, Livewire).
- Listen to events on the element: `show.bs.modal`, `shown.bs.modal`, `hide.bs.modal`, `hidden.bs.modal`; `e.preventDefault()` on `show/hide` events to cancel.
- Prefer data attributes for simple behavior; JS API for dynamic behavior.
- Do not use jQuery; Bootstrap 5 does not need it.
- Respect `prefers-reduced-motion`; Bootstrap handles its own transitions when `$enable-reduced-motion` is true.
- Structure custom JS as small modules with an `init()` that accepts a root element (re-runnable after page transitions or AJAX inserts).

```js
// js/components/menu.js
export function initMenu(root = document) {
  root.querySelectorAll('[data-menu]').forEach((el) => { /* … */ });
}
```

## 11. Accessibility checklist

- Landmarks: one `<header>`, `<nav aria-label>`, one `<main id="main">`, `<footer>`. Add a skip link: `<a class="visually-hidden-focusable" href="#main">Skip to content</a>`.
- Heading levels are sequential (`h1` → `h2` → `h3`). Use `.h3` or `.fs-*` to restyle, never to change structure.
- Interactive elements are real `<button>` / `<a>`; every icon-only button has `aria-label`; decorative icons have `aria-hidden="true"`.
- Color contrast: 4.5:1 text, 3:1 large text and UI components. Verify in both light and dark modes.
- Focus is always visible (don't remove outlines; use `.focus-ring` or `$focus-ring-*` variables).
- Forms: label every input, link help text with `aria-describedby`, show errors with text, not color alone.
- Modals/offcanvas: titled with `aria-labelledby`; focus returns to trigger on close (Bootstrap handles it if markup is correct).
- Images: meaningful `alt`; decorative `alt=""`. Videos: captions.
- Honor `prefers-reduced-motion` for any custom animations (GSAP, CSS).

## 12. Performance

- Import only the Sass partials and JS plugins used. Remove unused utilities via `map-remove`.
- Build with Vite/Webpack in production mode; enable CSS minification (cssnano/Lightning CSS) and optionally PurgeCSS/Lightning CSS tree-shaking with a safelist for dynamic classes (`show`, `collapsing`, `fade`, `modal-backdrop`, `data-bs-*`, `tooltip`, `popover`, `bs-*`).
- Self-host fonts, use `font-display: swap`, preload the critical font file(s), subset when possible.
- Images: `loading="lazy"` below the fold, `fetchpriority="high"` for the LCP image, explicit `width`/`height` or `ratio` to prevent layout shift, modern formats (AVIF/WebP), `srcset` + `sizes`.
- Load JS with `type="module"` / `defer`. Avoid render-blocking third-party scripts.
- Bootstrap Icons: prefer inline SVG or an SVG sprite over the full icon font.
- Avoid layout thrash in scroll handlers; use `IntersectionObserver` and `requestAnimationFrame`.

## 13. Framework and build integration

**Vite**
```js
// vite.config.js
export default {
  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
        silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls'],
        loadPaths: ['node_modules'],
      },
    },
  },
};
```
Entry points: `resources/scss/main.scss` and `resources/js/main.js`.

**Laravel Blade / WordPress Sage 10 (Blade)**
- Make repeated UI into **Blade components** (`<x-card :title="$t">`), with class lists passed via `$attributes->merge(['class' => 'card h-100'])`.
- Keep Bootstrap markup in components/partials; page templates compose them.
- Use `@vite(['resources/scss/main.scss', 'resources/js/main.js'])` (Laravel) or the Sage Vite helpers.
- Escape output (`{{ }}`); use `{!! !!}` only for trusted HTML.
- With Contact Form 7 or other plugin-generated markup, add Bootstrap classes via filters or style the plugin's selectors in a dedicated `components/_cf7.scss` using Bootstrap mixins/variables (`@include form-control()` style tokens) rather than overriding with `!important`.

**React / Vue**
- Use plain Bootstrap classes + `bootstrap` JS or a wrapper library (React-Bootstrap, BootstrapVue Next). Do not mix Bootstrap's JS DOM manipulation with the framework's virtual DOM on the same node.

## 14. Tooling and quality

- **Stylelint** with `stylelint-config-standard-scss`, order plugin, BEM pattern rule, max-nesting-depth 3.
- **Prettier** for SCSS/HTML/JS; **ESLint** for JS.
- **Autoprefixer** + `browserslist` (`defaults`, `not dead`).
- Validate HTML (W3C), run **axe** / Lighthouse accessibility checks, test keyboard navigation and screen reader basics.
- Test breakpoints at 360, 576, 768, 992, 1200, 1400 px and in light/dark modes.
- Document custom components in a lightweight style guide page (a single Blade/HTML route listing all components and states).

## 15. Do and don't

**Do**
- Use `.container` → `.row` → `.col` structure correctly.
- Use `data-bs-*` attributes (never the old `data-*` form from Bootstrap 4).
- Use `.text-bg-*`, `.*-subtle`, `.*-emphasis` classes so dark mode works automatically.
- Use `ms-*`/`me-*`/`ps-*`/`pe-*` (start/end), not `ml-*`/`mr-*`.
- Use `gap-*` and `g-*` for spacing between items instead of margin hacks.
- Use `.visually-hidden` for screen-reader-only text.

**Don't**
- Don't use removed or renamed v4 classes: `.float-left`, `.ml-*`, `.mr-*`, `.pl-*`, `.pr-*`, `.text-left`, `.badge-*`, `.form-group`, `.form-row`, `.custom-*`, `.media`, `.jumbotron`, `.card-deck`, `.no-gutters`, `.sr-only`, `.font-weight-*`, `.font-italic`, `.text-monospace`, `.rounded-sm|lg` (v5 uses `.rounded-1|3`), `data-toggle`, `data-target`.
- Don't use `.navbar-dark` / `.btn-close-white` in 5.3; use `data-bs-theme="dark"`.
- Don't nest `.container`s or put `.row` directly in `.container` with extra wrappers that break gutters.
- Don't hard-code pixel breakpoints in CSS; use mixins/variables.
- Don't override Bootstrap with higher specificity selectors; change variables or scope with a component class.
- Don't load Bootstrap's full CSS/JS if only a few components are used.
- Don't use `!important` unless it's in a documented utility.
- Don't ship default Bootstrap styling (default blue, default type, default radii) as the final design.
- Don't default to overused fonts (Inter, Roboto, Arial, system stacks), purple-gradient-on-white palettes, or predictable centered three-card layouts.
- Don't use decoration that hurts accessibility or performance (low-contrast text, motion without reduced-motion fallback, heavy unoptimized effects).
- Don't invent classes. If unsure a Bootstrap class exists, check the docs (getbootstrap.com/docs/5.3) before using it.

## 16. Workflow when implementing a UI task

1. **Understand and set direction**: identify purpose, audience, layout, components, states, breakpoints, and themes; choose the aesthetic direction and write the 2 to 4 line design brief (section 2).
2. **Map to Bootstrap**: choose grid, utilities, and components that already exist.
3. **Tokens first**: add or adjust Sass variables / CSS variables for colors, type, spacing, radius, shadows, motion; reskin components via their variables (section 3).
4. **Build markup** semantically and accessibly, with Bootstrap classes.
5. **Add SCSS modules** only for what Bootstrap can't express; BEM + variables + mixins.
6. **Add JS** only when needed, as small importable modules.
7. **Verify**: does it match the chosen direction and have one memorable element? Then responsive, light/dark, keyboard, reduced motion, contrast, Lighthouse.
8. **Optimize**: remove unused imports/utilities, check bundle size, lazy-load media.

## 17. Output expectations (for the AI agent)

- Start with the short design brief (purpose, tone, constraints, the memorable element), then code.
- Provide complete, working snippets (HTML + SCSS + JS) with file paths.
- Match code complexity to the aesthetic: elaborate effects for maximalist directions, restraint and precision for minimal ones.
- Follow the folder structure in section 9 and the naming rules.
- Use Bootstrap 5.3 class names only; mention when a custom class or variable is introduced.
- Explain trade-offs briefly when choosing between a utility, a component, and custom SCSS.
- Never output deprecated Bootstrap 4 syntax or unreleased Bootstrap 6 features.

## 18. References

- Docs: https://getbootstrap.com/docs/5.3
- Customize / Sass / CSS variables / Utilities API: https://getbootstrap.com/docs/5.3/customize/overview/
- Color modes: https://getbootstrap.com/docs/5.3/customize/color-modes/
- Migration (v4 → v5): https://getbootstrap.com/docs/5.3/migration/
- Bootstrap Icons: https://icons.getbootstrap.com
- Release notes: https://blog.getbootstrap.com
