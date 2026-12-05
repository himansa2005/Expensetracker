(() => {
  'use strict';

  const STORAGE_KEY = 'et2_expenses';
  const THEME_KEY = 'et2_theme';
  const CURRENCY_KEY = 'et2_currency';

  const PALETTE = [
    '#4f46e5',
    '#0ea5e9',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#8b5cf6',
    '#14b8a6',
    '#f97316',
    '#06b6d4',
    '#ef4444'
  ];

  class ExpenseTracker {
    constructor() {
      this.items = this.loadData();
      this.id = this.getNextId();
      this.saveData();
    }

    getNextId() {
      if (!this.items.length) return 1;
      const maxId = this.items.reduce((max, item) => {
        const numericId = Number(item.id);
        return Number.isFinite(numericId) && numericId > max ? numericId : max;
      }, 0);
      return maxId + 1;
    }

    static formatCategory(category) {
      return String(category).trim().toUpperCase();
    }

    static validatePrice(amount) {
      const num = Number(amount);
      if (!Number.isFinite(num) || num <= 0) {
        throw new Error('Amount must be a positive number greater than 0.');
      }
      return Math.round(num * 100) / 100;
    }

    addExpense(category, amount) {
      const formatted = ExpenseTracker.formatCategory(category);
      if (!formatted) {
        throw new Error('Please enter a category name.');
      }
      const validAmount = ExpenseTracker.validatePrice(amount);

      const existing = this.items.find(
        (item) => item.key.toLowerCase() === formatted.toLowerCase()
      );

      if (existing) {
        existing.value = Math.round((existing.value + validAmount) * 100) / 100;
        this.saveData();
        return { item: existing, merged: true };
      }

      const entry = {
        id: this.id,
        key: formatted,
        value: validAmount
      };
      this.items.push(entry);
      this.id += 1;
      this.saveData();
      return { item: entry, merged: false };
    }

    updateExpenseValue(id, newValue) {
      const validAmount = ExpenseTracker.validatePrice(newValue);
      const target = this.items.find((item) => item.id === id);
      if (!target) return false;
      target.value = validAmount;
      this.saveData();
      return true;
    }

    deleteExpense(id) {
      const initialLength = this.items.length;
      this.items = this.items.filter((item) => item.id !== id);
      if (this.items.length !== initialLength) {
        this.id = this.getNextId();
        this.saveData();
        return true;
      }
      return false;
    }

    clearAll() {
      this.items = [];
      this.id = 1;
      this.saveData();
    }

    replaceAll(rawItems) {
      if (!Array.isArray(rawItems)) {
        throw new Error('Imported JSON must be an array of expense objects.');
      }
      const sanitized = [];
      for (const raw of rawItems) {
        if (!raw || typeof raw !== 'object') continue;
        const key = ExpenseTracker.formatCategory(raw.key ?? '');
        const value = Number(raw.value);
        const id = Number(raw.id);
        if (!key || !Number.isFinite(value) || value <= 0) continue;
        sanitized.push({
          id: Number.isInteger(id) && id > 0 ? id : sanitized.length + 1,
          key,
          value: Math.round(value * 100) / 100
        });
      }
      this.items = sanitized;
      this.id = this.getNextId();
      this.saveData();
      return sanitized.length;
    }

    saveData() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
      } catch (err) {
        console.error('Failed to save to localStorage:', err);
      }
    }

    loadData() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
          (item) =>
            item &&
            typeof item.key === 'string' &&
            Number.isFinite(Number(item.value)) &&
            Number(item.value) > 0
        );
      } catch {
        return [];
      }
    }
  }

  // DOM References
  const els = {
    themeToggle: document.getElementById('themeToggle'),
    themeLabel: document.getElementById('themeLabel'),
    currencySelect: document.getElementById('currencySelect'),
    amountCurrencyPrefix: document.getElementById('amountCurrencyPrefix'),
    importBtn: document.getElementById('importBtn'),
    importFileInput: document.getElementById('importFileInput'),
    exportBtn: document.getElementById('exportBtn'),

    totalSpentValue: document.getElementById('totalSpentValue'),
    totalEntriesMeta: document.getElementById('totalEntriesMeta'),
    topCategoryName: document.getElementById('topCategoryName'),
    topCategoryAmount: document.getElementById('topCategoryAmount'),
    avgCategoryValue: document.getElementById('avgCategoryValue'),
    nextIdMeta: document.getElementById('nextIdMeta'),

    expenseForm: document.getElementById('expenseForm'),
    categoryInput: document.getElementById('categoryInput'),
    amountInput: document.getElementById('amountInput'),
    formFeedback: document.getElementById('formFeedback'),
    quickChips: document.querySelectorAll('.chip[data-category]'),

    donutSegments: document.getElementById('donutSegments'),
    donutTotalLabel: document.getElementById('donutTotalLabel'),
    chartLegend: document.getElementById('chartLegend'),

    searchInput: document.getElementById('searchInput'),
    sortSelect: document.getElementById('sortSelect'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    emptyState: document.getElementById('emptyState'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    tableWrapper: document.getElementById('tableWrapper'),
    expenseTableBody: document.getElementById('expenseTableBody'),
    toast: document.getElementById('toast')
  };

  const tracker = new ExpenseTracker();
  let currentCurrency = localStorage.getItem(CURRENCY_KEY) || '₹';
  let editingId = null;
  let clearConfirmTimer = null;
  let toastTimer = null;

  // Helpers
  function formatMoney(amount) {
    const num = Number(amount) || 0;
    const formatted = Number.isInteger(num)
      ? num.toLocaleString()
      : num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${currentCurrency}${formatted}`;
  }

  function colorForIndex(index) {
    return PALETTE[index % PALETTE.length];
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function setFormFeedback(message, isSuccess = false) {
    els.formFeedback.textContent = message;
    els.formFeedback.classList.toggle('is-success', isSuccess);
  }

  // Theme Management
  function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    localStorage.setItem(THEME_KEY, normalized);
    els.themeToggle.setAttribute('aria-pressed', String(normalized === 'dark'));
    els.themeLabel.textContent = normalized === 'dark' ? 'Dark' : 'Light';
  }

  function initTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current);
  }

  // Currency Management
  function applyCurrency(symbol) {
    const validValues = Array.from(els.currencySelect.options, (opt) => opt.value);
    const normalized = validValues.includes(symbol) ? symbol : '₹';
    currentCurrency = normalized;
    localStorage.setItem(CURRENCY_KEY, normalized);
    els.currencySelect.value = normalized;
    els.amountCurrencyPrefix.textContent = normalized.trim();
    render();
  }

  // Rendering
  function getColorMap(items) {
    const map = new Map();
    const sortedById = [...items].sort((a, b) => a.id - b.id);
    sortedById.forEach((item, idx) => {
      map.set(item.id, colorForIndex(idx));
    });
    return map;
  }

  function getFilteredAndSorted(items) {
    const query = els.searchInput.value.trim().toLowerCase();
    const filtered = query
      ? items.filter(
          (item) =>
            item.key.toLowerCase().includes(query) ||
            String(item.id).includes(query)
        )
      : [...items];

    const sortMode = els.sortSelect.value;
    filtered.sort((a, b) => {
      switch (sortMode) {
        case 'id-desc':
          return b.id - a.id;
        case 'value-desc':
          return b.value - a.value;
        case 'value-asc':
          return a.value - b.value;
        case 'key-asc':
          return a.key.localeCompare(b.key);
        case 'id-asc':
        default:
          return a.id - b.id;
      }
    });

    return filtered;
  }

  function renderKPIs(items, total) {
    els.totalSpentValue.textContent = formatMoney(total);
    const count = items.length;
    els.totalEntriesMeta.textContent = `${count} active ${count === 1 ? 'category' : 'categories'}`;

    if (count === 0) {
      els.topCategoryName.textContent = '—';
      els.topCategoryAmount.textContent = 'No expenses recorded yet';
      els.avgCategoryValue.textContent = formatMoney(0);
    } else {
      const top = items.reduce((best, cur) => (cur.value > best.value ? cur : best), items[0]);
      const share = total > 0 ? Math.round((top.value / total) * 100) : 0;
      els.topCategoryName.textContent = top.key;
      els.topCategoryAmount.textContent = `${formatMoney(top.value)} (${share}% of total)`;
      els.avgCategoryValue.textContent = formatMoney(total / count);
    }

    els.nextIdMeta.textContent = `Next ID: #${tracker.id}`;
  }

  function renderChart(items, total, colorMap) {
    els.donutTotalLabel.textContent = formatMoney(total);
    els.donutSegments.innerHTML = '';
    els.chartLegend.innerHTML = '';

    if (!items.length || total <= 0) {
      const li = document.createElement('li');
      li.className = 'legend-item';
      li.innerHTML = '<span class="legend-left"><span class="legend-name" style="color:var(--text-muted)">Add expenses to see breakdown</span></span>';
      els.chartLegend.appendChild(li);
      return;
    }

    const radius = 68;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const sorted = [...items].sort((a, b) => b.value - a.value);

    sorted.forEach((item) => {
      const fraction = item.value / total;
      const segLength = fraction * circumference;
      const color = colorMap.get(item.id) || PALETTE[0];

      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '90');
      circle.setAttribute('cy', '90');
      circle.setAttribute('r', String(radius));
      circle.setAttribute('class', 'donut-segment');
      circle.setAttribute('stroke', color);
      circle.setAttribute('stroke-dasharray', `${segLength} ${circumference - segLength}`);
      circle.setAttribute('stroke-dashoffset', String(-offset));
      els.donutSegments.appendChild(circle);

      offset += segLength;

      const pct = Math.round(fraction * 1000) / 10;
      const li = document.createElement('li');
      li.className = 'legend-item';

      const left = document.createElement('span');
      left.className = 'legend-left';
      const dot = document.createElement('span');
      dot.className = 'legend-dot';
      dot.style.backgroundColor = color;
      const name = document.createElement('span');
      name.className = 'legend-name';
      name.textContent = item.key;
      left.append(dot, name);

      const right = document.createElement('span');
      right.className = 'legend-right mono';
      right.textContent = `${pct}%`;

      li.append(left, right);
      els.chartLegend.appendChild(li);
    });
  }

  function renderTable(items, total, colorMap) {
    const hasAny = items.length > 0;
    els.emptyState.hidden = hasAny;
    els.tableWrapper.hidden = !hasAny;

    if (!hasAny) {
      els.expenseTableBody.innerHTML = '';
      return;
    }

    const rows = getFilteredAndSorted(items);
    els.expenseTableBody.innerHTML = '';

    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.style.textAlign = 'center';
      td.style.padding = '32px 12px';
      td.style.color = 'var(--text-muted)';
      td.textContent = 'No categories match your filter.';
      tr.appendChild(td);
      els.expenseTableBody.appendChild(tr);
      return;
    }

    rows.forEach((item) => {
      const tr = document.createElement('tr');
      const color = colorMap.get(item.id) || PALETTE[0];
      const pct = total > 0 ? Math.round((item.value / total) * 1000) / 10 : 0;

      // ID cell
      const tdId = document.createElement('td');
      const idBadge = document.createElement('span');
      idBadge.className = 'id-badge';
      idBadge.textContent = `#${item.id}`;
      tdId.appendChild(idBadge);

      // Category cell
      const tdCat = document.createElement('td');
      const catWrap = document.createElement('span');
      catWrap.className = 'category-cell';
      const dot = document.createElement('span');
      dot.className = 'category-dot';
      dot.style.backgroundColor = color;
      const catName = document.createElement('span');
      catName.textContent = item.key;
      catWrap.append(dot, catName);
      tdCat.appendChild(catWrap);

      // Share cell
      const tdShare = document.createElement('td');
      const shareWrap = document.createElement('div');
      shareWrap.className = 'share-bar-wrap';
      const bar = document.createElement('div');
      bar.className = 'share-bar';
      const fill = document.createElement('div');
      fill.className = 'share-bar-fill';
      fill.style.width = `${Math.min(100, pct)}%`;
      fill.style.backgroundColor = color;
      bar.appendChild(fill);
      const pctLabel = document.createElement('span');
      pctLabel.className = 'share-pct mono';
      pctLabel.textContent = `${pct}%`;
      shareWrap.append(bar, pctLabel);
      tdShare.appendChild(shareWrap);

      // Value cell
      const tdVal = document.createElement('td');
      tdVal.className = 'text-right mono';
      if (editingId === item.id) {
        const editInput = document.createElement('input');
        editInput.type = 'number';
        editInput.step = 'any';
        editInput.min = '0.01';
        editInput.value = String(item.value);
        editInput.className = 'input-control';
        editInput.style.width = '110px';
        editInput.style.padding = '5px 8px';
        editInput.style.textAlign = 'right';
        editInput.setAttribute('aria-label', `Edit amount for ${item.key}`);
        editInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') saveEdit(item.id, editInput.value);
          if (e.key === 'Escape') {
            editingId = null;
            render();
          }
        });
        tdVal.appendChild(editInput);
        setTimeout(() => editInput.focus(), 0);
      } else {
        tdVal.style.fontWeight = '600';
        tdVal.textContent = formatMoney(item.value);
      }

      // Actions cell
      const tdActions = document.createElement('td');
      tdActions.className = 'text-right';
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'row-actions';

      if (editingId === item.id) {
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-primary';
        saveBtn.style.padding = '5px 10px';
        saveBtn.style.fontSize = '0.78rem';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', () => {
          const input = tdVal.querySelector('input');
          if (input) saveEdit(item.id, input.value);
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-ghost';
        cancelBtn.style.padding = '5px 8px';
        cancelBtn.style.fontSize = '0.78rem';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => {
          editingId = null;
          render();
        });

        actionsWrap.append(saveBtn, cancelBtn);
      } else {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'icon-btn';
        editBtn.title = `Edit ${item.key}`;
        editBtn.setAttribute('aria-label', `Edit ${item.key}`);
        editBtn.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
        editBtn.addEventListener('click', () => {
          editingId = item.id;
          render();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn delete';
        delBtn.title = `Delete ${item.key}`;
        delBtn.setAttribute('aria-label', `Delete ${item.key}`);
        delBtn.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
        delBtn.addEventListener('click', () => {
          tracker.deleteExpense(item.id);
          if (editingId === item.id) editingId = null;
          showToast(`Removed ${item.key}`);
          render();
        });

        actionsWrap.append(editBtn, delBtn);
      }

      tdActions.appendChild(actionsWrap);
      tr.append(tdId, tdCat, tdShare, tdVal, tdActions);
      els.expenseTableBody.appendChild(tr);
    });
  }

  function saveEdit(id, rawValue) {
    try {
      tracker.updateExpenseValue(id, rawValue);
      editingId = null;
      showToast('Updated expense amount');
      render();
    } catch (err) {
      showToast(err.message);
    }
  }

  function render() {
    const items = tracker.items;
    const total = items.reduce((sum, item) => sum + item.value, 0);
    const colorMap = getColorMap(items);

    renderKPIs(items, total);
    renderChart(items, total, colorMap);
    renderTable(items, total, colorMap);
  }

  // Event Listeners
  els.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  els.currencySelect.addEventListener('change', (e) => {
    applyCurrency(e.target.value);
  });

  els.quickChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      els.categoryInput.value = chip.dataset.category;
      els.amountInput.focus();
    });
  });

  els.expenseForm.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const result = tracker.addExpense(els.categoryInput.value, els.amountInput.value);
      setFormFeedback(
        result.merged
          ? `Added to existing category ${result.item.key} (new total: ${formatMoney(result.item.value)}).`
          : `Created #${result.item.id} • ${result.item.key} (${formatMoney(result.item.value)}).`,
        true
      );
      els.categoryInput.value = '';
      els.amountInput.value = '';
      els.categoryInput.focus();
      render();
    } catch (err) {
      setFormFeedback(err.message, false);
    }
  });

  els.searchInput.addEventListener('input', render);
  els.sortSelect.addEventListener('change', render);

  els.clearAllBtn.addEventListener('click', () => {
    if (!tracker.items.length) {
      showToast('Ledger is already empty');
      return;
    }

    if (els.clearAllBtn.dataset.confirming === 'true') {
      clearTimeout(clearConfirmTimer);
      delete els.clearAllBtn.dataset.confirming;
      els.clearAllBtn.textContent = 'Clear All';
      tracker.clearAll();
      editingId = null;
      showToast('All expenses cleared');
      render();
      return;
    }

    els.clearAllBtn.dataset.confirming = 'true';
    els.clearAllBtn.textContent = 'Confirm Clear?';
    clearConfirmTimer = setTimeout(() => {
      delete els.clearAllBtn.dataset.confirming;
      els.clearAllBtn.textContent = 'Clear All';
    }, 3000);
  });

  els.loadSampleBtn.addEventListener('click', () => {
    const samples = [
      { id: 1, key: 'FOOD', value: 1450 },
      { id: 2, key: 'TRAVEL', value: 820 },
      { id: 3, key: 'UTILITIES', value: 1100 },
      { id: 4, key: 'ENTERTAINMENT', value: 540 }
    ];
    tracker.replaceAll(samples);
    showToast('Loaded sample expenses');
    render();
  });

  els.exportBtn.addEventListener('click', () => {
    const json = JSON.stringify(tracker.items, null, 4);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported data.txt');
  });

  els.importBtn.addEventListener('click', () => {
    els.importFileInput.click();
  });

  els.importFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const count = tracker.replaceAll(parsed);
      editingId = null;
      showToast(`Imported ${count} ${count === 1 ? 'category' : 'categories'} from ${file.name}`);
      render();
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    } finally {
      els.importFileInput.value = '';
    }
  });

  // Initialize
  initTheme();
  applyCurrency(currentCurrency);
})();
