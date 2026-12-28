import { SECTORS, SIGNALS } from '../config.js';
import { escapeHtml, formatNpr, formatPct, formatSurge } from '../utils/format.js';
import { iconHtml } from './icons.js';

const SORT_KEYS = {
  returnPct: function getReturnPct(row) {
    return row.metrics ? row.metrics.returnPct : 0;
  },
  ltp: function getLtp(row) {
    return row.ltp;
  },
  rsi14: function getRsi14(row) {
    return row.rsi14;
  },
  volumeSurge: function getVolumeSurge(row) {
    return row.metrics ? row.metrics.volumeSurge : 0;
  },
  // Phase 1: 5-day metrics
  returnPct5d: function getReturnPct5d(row) {
    return row.metrics5d && row.metrics5d.returnPct5d !== undefined 
      ? row.metrics5d.returnPct5d 
      : 0;
  },
  volumeSurge5d: function getVolumeSurge5d(row) {
    return row.metrics5d && row.metrics5d.volumeSurge5d !== undefined
      ? row.metrics5d.volumeSurge5d
      : 0;
  },
};

function matchesQuery(row, query) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return row.symbol.toLowerCase().indexOf(needle) !== -1 || row.companyName.toLowerCase().indexOf(needle) !== -1;
}

function matchesSignal(row, signal) {
  return !signal || signal === 'ALL' || row.signal === signal;
}

function matchesSector(row, sector) {
  return !sector || sector === 'ALL' || row.sector === sector;
}

export function applyFilters(annotated, filters) {
  const query = filters && filters.query ? filters.query : '';
  const signal = filters && filters.signal ? filters.signal : 'ALL';
  const sector = filters && filters.sector ? filters.sector : 'ALL';

  return annotated.filter(function matches(row) {
    return matchesQuery(row, query) && matchesSignal(row, signal) && matchesSector(row, sector);
  });
}

export function sortRows(rows, key, dir) {
  const getter = SORT_KEYS[key];
  if (!getter) return rows.slice();

  const multiplier = dir === 'asc' ? 1 : -1;

  return rows
    .map(function decorate(row, index) {
      return { row: row, index: index, value: getter(row) };
    })
    .sort(function compare(a, b) {
      if (a.value < b.value) return -1 * multiplier;
      if (a.value > b.value) return 1 * multiplier;
      return a.index - b.index;
    })
    .map(function unwrap(entry) {
      return entry.row;
    });
}

export function buildSectorOptions(rows, fallback) {
  const sectors = [];
  const seen = Object.create(null);

  function addSector(value) {
    const sector = typeof value === 'string' ? value.trim() : '';
    if (!sector || seen[sector]) return;
    seen[sector] = true;
    sectors.push(sector);
  }

  if (Array.isArray(rows)) {
    rows.forEach(function addRowSector(row) {
      if (row) addSector(row.sector);
    });
  }

  if (!sectors.length && Array.isArray(fallback)) {
    fallback.forEach(addSector);
  }

  return sectors.sort(function compareSectors(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  });
}

export function sectorOptionMarkup(sector) {
  const escaped = escapeHtml(sector);
  return '<option value="' + escaped + '">' + escaped + '</option>';
}

export function screenerCells(scrip) {
  return [
    '<td><span class="c-screener__symbol">' + escapeHtml(scrip.symbol) + '</span></td>',
    '<td>' + escapeHtml(scrip.sector) + '</td>',
    '<td class="c-table__num">' + formatNpr(scrip.ltp) + '</td>',
    '<td>' + returnMarkup(scrip.metrics.returnPct) + '</td>',
    '<td class="c-table__num">' + scrip.rsi14.toFixed(2) + '</td>',
    '<td class="c-table__num">' + formatSurge(scrip.metrics.volumeSurge) + '</td>',
    '<td>' + signalMarkup(scrip) + '</td>',
    // Phase 1: additional metrics in tooltip
    '<td class="c-table__num-small">' + (scrip.metrics5d ? scrip.metrics5d.returnPct5d.toFixed(1) + '%' : '-') + '</td>',
  ];
}

function signalClass(signal) {
  if (signal === SIGNALS.BUY) return 'c-badge--buy';
  if (signal === SIGNALS.SELL) return 'c-badge--sell';
  return 'c-badge--hold';
}

function returnMarkup(returnPct) {
  const up = returnPct >= 0;
  const arrow = up
    ? iconHtml('arrow-up', 'c-icon--rise')
    : iconHtml('arrow-down', 'c-icon--fall');
  const color = up ? 'var(--signal-buy)' : 'var(--signal-sell)';
  return '<span class="c-table__change" style="color:' + color + '">' + arrow + ' ' + formatPct(returnPct) + '</span>';
}

function signalMarkup(scrip) {
  const dot = scrip.signal === SIGNALS.BUY
    ? '<span class="c-dot" aria-hidden="true"></span>'
    : '';
  return '<span class="c-badge ' + signalClass(scrip.signal) + '">' + dot + escapeHtml(scrip.signal) + '</span>';
}

function rowMarkup(scrip, onSelect) {
  const row = document.createElement('tr');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', scrip.symbol + ' — open detail');

  row.innerHTML = screenerCells(scrip).join('');

  function open() {
    if (typeof onSelect === 'function') onSelect(scrip);
  }

  row.addEventListener('click', open);
  row.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  });

  return row;
}

function firstElement(container, selector) {
  if (container && typeof container.querySelector === 'function') {
    return container.querySelector(selector);
  }
  return document.querySelector(selector);
}

function populateSectorOptions(select, sectors) {
  if (!select) return;
  const list = Array.isArray(sectors) ? sectors : [];
  const options = ['<option value="ALL" selected>All sectors</option>'];
  list.forEach(function (sector) {
    options.push(sectorOptionMarkup(sector));
  });
  select.innerHTML = options.join('');
}

function syncSignalPills(group, signal) {
  if (!group) return;
  const buttons = Array.prototype.slice.call(group.querySelectorAll('[data-signal]'));
  buttons.forEach(function (button) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-signal') === signal));
  });
}

function syncSortState(table, sortKey, dir) {
  if (!table) return;
  const headers = Array.prototype.slice.call(table.querySelectorAll('th[data-sort]'));
  const value = dir === 'asc' ? 'ascending' : 'descending';
  headers.forEach(function (header) {
    header.setAttribute('aria-sort', header.getAttribute('data-sort') === sortKey ? value : 'none');
  });
}

export function initScreener(config) {
  const container = config.container || document;
  const annotated = Array.isArray(config.annotated) ? config.annotated : [];
  const onSelect = config.onSelect;

  const search = firstElement(container, '#screener-search');
  const signalGroup = firstElement(container, '#signal-filters');
  const sectorSelect = firstElement(container, '#sector-select');
  const resultCount = firstElement(container, '#result-count');
  const table = firstElement(container, '#screener-table');
  const tbody = firstElement(container, '#screener-body');
  const emptyRow = firstElement(container, '#empty-row');

  if (!tbody) return;

  const state = {
    query: '',
    signal: 'ALL',
    sector: 'ALL',
    sortKey: 'returnPct',
    dir: 'desc',
  };
  let searchTimer = null;

  function update() {
    const filtered = applyFilters(annotated, state);
    const rows = sortRows(filtered, state.sortKey, state.dir);

    tbody.replaceChildren();
    rows.forEach(function (row) {
      tbody.appendChild(rowMarkup(row, onSelect));
    });

    if (emptyRow) emptyRow.hidden = rows.length !== 0;
    if (resultCount) resultCount.textContent = rows.length + ' scrips match';
    syncSortState(table, state.sortKey, state.dir);
  }

  populateSectorOptions(sectorSelect, buildSectorOptions(annotated, SECTORS));
  syncSignalPills(signalGroup, state.signal);

  if (search) {
    search.addEventListener('input', function (event) {
      const value = event.target.value;
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = value;
        update();
      }, 200);
    });
  }

  if (signalGroup) {
    signalGroup.addEventListener('click', function (event) {
      const button = event.target.closest ? event.target.closest('[data-signal]') : null;
      if (!button) return;
      state.signal = button.getAttribute('data-signal') || 'ALL';
      syncSignalPills(signalGroup, state.signal);
      update();
    });
  }

  if (sectorSelect) {
    sectorSelect.addEventListener('change', function (event) {
      state.sector = event.target.value || 'ALL';
      update();
    });
  }

  if (table) {
    table.addEventListener('click', function (event) {
      const button = event.target.closest ? event.target.closest('[data-sort]') : null;
      if (!button) return;
      const key = button.getAttribute('data-sort');
      if (!SORT_KEYS[key]) return;
      if (state.sortKey === key) {
        state.dir = state.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        state.dir = 'desc';
      }
      update();
    });
  }

  update();
}
