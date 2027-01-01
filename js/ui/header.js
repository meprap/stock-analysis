// Reusable site header (masthead + navigation) for all pages.
// Renders into a <header id="site-header"></header> container.
// Options:
//   brandLabel   - eyebrow text above the title
//   brandTitle   - main site title
//   brandUrl     - link for the brand
//   activePage   - 'home' | 'news'  (controls link targets)
//   showCategoryPills - show news category filter pills (news page only)

export function renderHeader(container, options = {}) {
  const {
    brandLabel = 'NEPSE market intelligence',
    brandTitle = 'NEPSE 30-Day Signal & Top 10 Screener',
    brandUrl = '/',
    activePage = 'home',
    showCategoryPills = false,
    backUrl = null,
  } = options;

  const isNews = activePage === 'news';
  const base = isNews ? '../' : '/';

  const dropdownItems = [
    { label: 'Market Summary', href: base + 'index.html#kpi-heading' },
    { label: 'Market Outlook', href: base + 'index.html#market-prediction-heading' },
    { label: 'Top 10', href: base + 'index.html#top10-heading' },
    { label: 'Top 10 Losers', href: base + 'index.html#top10-losers-heading' },
    { label: 'Screener', href: base + 'index.html#screener-heading' },
  ];

  const categoryPills = [
    { label: 'Share Market', key: 'share-market' },
    { label: 'Gold & Silver', key: 'gold-silver' },
    { label: 'Economy', key: 'economy' },
    { label: 'Markets', key: 'markets' },
  ];

  const dropdownHtml = `
    <li class="c-nav__dropdown">
      <button class="c-nav__link c-nav__dropdown-toggle" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="nepse-index-dropdown">
        NEPSE Index <span class="c-nav__dropdown-caret" aria-hidden="true">▾</span>
      </button>
      <ul class="c-nav__dropdown-menu" id="nepse-index-dropdown" role="menu">
        ${dropdownItems.map((item) => `
          <li role="none"><a class="c-nav__dropdown-link" role="menuitem" href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>
        `).join('')}
      </ul>
    </li>
  `;

  const pillsHtml = showCategoryPills
    ? categoryPills.map((pill) => `
        <li><a class="c-nav__link category-pill" href="news.html?category=${escapeHtml(pill.key)}">${escapeHtml(pill.label)}</a></li>
      `).join('')
    : '';

  const html = `
    <header class="c-masthead${isNews ? ' c-masthead--news' : ''}">
      <div class="c-masthead__inner container-fluid row g-5">
        <div class="c-masthead__brand d-flex align-items-center gap-2 col">
          <a href="${escapeHtml(brandUrl)}" class="c-masthead__brand-link text-decoration-none d-flex align-items-center gap-2">
            <span class="c-masthead__mark" aria-hidden="true">
              <svg class="c-icon c-icon--lg c-icon--accent" viewBox="0 0 24 24" focusable="false">
                <circle cx="12" cy="12" r="9" fill="none"/>
                <polyline points="6 18 9 13 12 16 15 11 18 8" fill="none"/>
              </svg>
            </span>
            <div>
              <p class="c-masthead__eyebrow mb-0">${escapeHtml(brandLabel)}</p>
              <h1 class="c-masthead__title h3 mb-0">${escapeHtml(brandTitle)}</h1>
            </div>
          </a>
        </div>
        <div class="c-masthead__meta col-auto">
          <p id="last-updated" class="c-masthead__updated"></p>
          <button id="js-theme-toggle" class="c-button c-button--icon js-theme-toggle" type="button" aria-label="Switch to dark mode">
            <span class="js-theme-icon" aria-hidden="true">☾</span>
          </button>
          ${backUrl ? `
            <a href="${escapeHtml(backUrl)}" class="c-button c-button--icon" type="button" aria-label="Go back">
              <svg class="c-icon c-icon--lg c-icon--muted" viewBox="0 0 24 24" focusable="false">
                <path d="M11 18l-6-6 6-6M5 12h14" fill="none"/>
              </svg>
            </a>
          ` : ''}
        </div>
      </div>
      <nav class="c-nav" aria-label="Main navigation">
        <div class="container-fluid">
          <ul class="c-nav__list">
            <li><a class="c-nav__link${activePage === 'home' ? ' is-active' : ''}" href="${isNews ? '../' : '/'}">Home</a></li>
            ${dropdownHtml}
            ${pillsHtml}
          </ul>
        </div>
      </nav>
    </header>
  `;

  container.innerHTML = html;

  // Dropdown toggle behavior (click outside to close, keyboard support)
  const toggle = container.querySelector('.c-nav__dropdown-toggle');
  const menu = container.querySelector('.c-nav__dropdown-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      menu.hidden = expanded;
    });

    // Close on Escape
    toggle.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        toggle.setAttribute('aria-expanded', 'false');
        menu.hidden = true;
        toggle.focus();
      }
    });

    // Close when clicking outside
    document.addEventListener('click', (event) => {
      if (!container.contains(event.target)) {
        toggle.setAttribute('aria-expanded', 'false');
        menu.hidden = true;
      }
    });
  }
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
