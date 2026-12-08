import { SECTORS, SIGNALS } from '../config.js';
import { formatNpr, formatPct, formatSurge } from '../utils/format.js';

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

function signalClass(signal) {
  if (signal === SIGNALS.BUY) return 'c-badge--buy';
  if (signal === SIGNALS.SELL) return 'c-badge--sell';
  return 'c-badge--hold';
}

function returnMarkup(returnPct) {
  const glyph = returnPct >= 0 ? '▲' : '▼';
  const color = returnPct >= 0 ? 'var(--signal-buy)' : 'var(--signal-sell)';
  return '<span class="num" style="color:' + color + '">' + glyph + ' ' + formatPct(returnPct) + '</span>';
}

function signalMarkup(scrip) {
  const pulse = scrip.signal === SIGNALS.BUY
    ? '<span class="c-pulse-dot" aria-hidden="true"></span> '
    : '';
  return '<span class="' + signalClass(scrip.signal) + '">' + pulse + scrip.signal + '</span>';
}

function rowMarkup(scrip, onSelect) {
  const row = document.createElement('tr');
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', scrip.symbol + ' — open detail');

  row.innerHTML = [
    '<td class="c-screener__symbol"><span class="fw-semibold num">' + scrip.symbol + '</span></td>',
    '<td>' + scrip.sector + '</td>',
    '<td class="num">' + formatNpr(scrip.ltp) + '</td>',
    '<td>' + returnMarkup(scrip.metrics.returnPct) + '</td>',
    '<td class="num">' + scrip.rsi14.toFixed(2) + '</td>',
    '<td class="num">' + formatSurge(scrip.metrics.volumeSurge) + '</td>',
    '<td>' + signalMarkup(scrip) + '</td>',
  ].join('');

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

function populateSectorOptions(select) {
  if (!select) return;
  const options = ['<option value="ALL" selected>All sectors</option>'];
  SECTORS.forEach(function (sector) {
    options.push('<option value="' + sector + '">' + sector + '</option>');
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

  populateSectorOptions(sectorSelect);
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
