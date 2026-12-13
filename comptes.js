(function () {
  const STORAGE_API_KEY = 'PLANNING_WEBAPP_URL';

  function getApiUrl() {
    // Récupère l'URL de ton Web App Apps Script depuis ta config globale si présente, sinon localStorage
    if (window.PLANNING_API_URL) return window.PLANNING_API_URL;
    if (window.API_URL) return window.API_URL;
    try {
      return localStorage.getItem(STORAGE_API_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function formatEuro(val) {
    const n = Number(val || 0);
    return n.toFixed(2).replace('.', ',') + ' €';
  }

  function todayInputValue() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function computeLocalBalance(items) {
    let thomasOwesPaola = 0;
    (items || []).forEach(item => {
      const amount = Number(item.amount || 0);
      if (!amount || amount <= 0) return;
      if (item.qui === 'Paola') {
        if (item.pourQui === 'Les deux') thomasOwesPaola += amount * 0.5;
        else if (item.pourQui === 'Thomas') thomasOwesPaola += amount;
      } else if (item.qui === 'Thomas') {
        if (item.pourQui === 'Les deux') thomasOwesPaola -= amount * 0.5;
        else if (item.pourQui === 'Paola') thomasOwesPaola -= amount;
      }
    });
    const rounded = Math.round(thomasOwesPaola * 100) / 100;
    if (Math.abs(rounded) < 0.005) {
      return { amount: 0, debtor: null, creditor: null, summary: 'Comptes équilibrés (0,00 €)' };
    }
    const formatted = formatEuro(Math.abs(rounded));
    if (rounded > 0) {
      return { amount: Math.abs(rounded), debtor: 'Thomas', creditor: 'Paola', summary: `Thomas doit ${formatted} à Paola` };
    }
    return { amount: Math.abs(rounded), debtor: 'Paola', creditor: 'Thomas', summary: `Paola doit ${formatted} à Thomas` };
  }

  function injectStyles() {
    if (document.getElementById('comptes-module-styles')) return;
    const style = document.createElement('style');
    style.id = 'comptes-module-styles';
    style.textContent = `
      .cm-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.65);
        backdrop-filter: blur(4px);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 16px;
      }
      .cm-backdrop.open {
        display: flex;
      }
      .cm-modal {
        width: 100%;
        max-width: 540px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        background: #1a1625;
        color: #f3effa;
        border: 1px solid rgba(167, 139, 250, 0.25);
        border-radius: 16px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
        overflow: hidden;
        font-family: inherit;
      }
      .cm-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      .cm-title {
        font-size: 1.1rem;
        font-weight: 700;
        margin: 0;
      }
      .cm-close {
        background: rgba(255, 255, 255, 0.08);
        color: inherit;
        border: none;
        border-radius: 8px;
        width: 32px;
        height: 32px;
        cursor: pointer;
        font-size: 1rem;
      }
      .cm-tabs {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        background: rgba(0, 0, 0, 0.22);
        padding: 6px;
        gap: 6px;
      }
      .cm-tab {
        padding: 9px 10px;
        border: none;
        border-radius: 10px;
        background: transparent;
        color: #c4b5fd;
        font-weight: 600;
        cursor: pointer;
        font-size: 0.9rem;
      }
      .cm-tab.active {
        background: #7c3aed;
        color: #ffffff;
      }
      .cm-body {
        padding: 18px 20px;
        overflow-y: auto;
        flex: 1;
      }
      .cm-panel {
        display: none;
      }
      .cm-panel.active {
        display: block;
      }
      .cm-field {
        margin-bottom: 14px;
      }
      .cm-row-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      .cm-label {
        display: block;
        font-size: 0.85rem;
        color: #ddd6fe;
        margin-bottom: 6px;
        font-weight: 600;
      }
      .cm-input {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(196, 181, 253, 0.25);
        background: rgba(255, 255, 255, 0.06);
        color: #ffffff;
        font-size: 0.95rem;
      }
      .cm-choices {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
      }
      .cm-choice {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(196, 181, 253, 0.2);
        cursor: pointer;
        user-select: none;
      }
      .cm-submit {
        width: 100%;
        padding: 12px;
        border-radius: 11px;
        border: none;
        background: #8b5cf6;
        color: #fff;
        font-weight: 700;
        font-size: 0.95rem;
        cursor: pointer;
      }
      .cm-submit:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .cm-status {
        margin-top: 10px;
        font-size: 0.88rem;
        min-height: 20px;
        color: #a7f3d0;
      }
      .cm-status.error {
        color: #fca5a5;
      }
      .cm-balance-card {
        padding: 18px;
        border-radius: 14px;
        background: rgba(139, 92, 246, 0.14);
        border: 1px solid rgba(167, 139, 250, 0.3);
        text-align: center;
      }
      .cm-balance-main {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
      }
      .cm-balance-sub {
        font-size: 0.88rem;
        color: #ddd6fe;
      }
      .cm-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .cm-item {
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
      }
      .cm-item-title {
        font-weight: 700;
        margin-bottom: 3px;
      }
      .cm-item-meta {
        font-size: 0.82rem;
        color: #c4b5fd;
      }
      .cm-item-note {
        font-size: 0.82rem;
        color: #e2e8f0;
        margin-top: 4px;
        font-style: italic;
      }
      .cm-item-amount {
        font-weight: 700;
        white-space: nowrap;
        color: #c4b5fd;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    injectStyles();
    if (document.getElementById('comptes-module-backdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'comptes-module-backdrop';
    backdrop.className = 'cm-backdrop';
    backdrop.innerHTML = `
      <div class="cm-modal" role="dialog" aria-modal="true" aria-labelledby="cm-modal-title">
        <div class="cm-header">
          <h2 id="cm-modal-title" class="cm-title">Comptes</h2>
          <button type="button" class="cm-close" id="cm-close-btn" aria-label="Fermer">✕</button>
        </div>
        <div class="cm-tabs">
          <button type="button" class="cm-tab active" data-tab="add">Ajouter</button>
          <button type="button" class="cm-tab" data-tab="balance">Équilibre</button>
          <button type="button" class="cm-tab" data-tab="details">Détails</button>
        </div>
        <div class="cm-body">
          <div class="cm-panel active" id="cm-panel-add">
            <form id="cm-expense-form">
              <div class="cm-field">
                <label class="cm-label" for="cm-objet">Objet</label>
                <input type="text" id="cm-objet" class="cm-input" placeholder="Ex. Courses, Essence, Cantine..." required />
              </div>
              <div class="cm-row-2 cm-field">
                <div>
                  <label class="cm-label" for="cm-date">Date</label>
                  <input type="date" id="cm-date" class="cm-input" required />
                </div>
                <div>
                  <label class="cm-label" for="cm-montant">Montant (€)</label>
                  <input type="text" id="cm-montant" class="cm-input" inputmode="decimal" placeholder="Ex. 45,50" required />
                </div>
              </div>
              <div class="cm-field">
                <span class="cm-label">Qui paye ?</span>
                <div class="cm-choices">
                  <label class="cm-choice">
                    <input type="radio" name="cm-qui" value="Paola" checked /> Paola
                  </label>
                  <label class="cm-choice">
                    <input type="radio" name="cm-qui" value="Thomas" /> Thomas
                  </label>
                </div>
              </div>
              <div class="cm-field">
                <span class="cm-label">Pour qui ?</span>
                <div class="cm-choices">
                  <label class="cm-choice">
                    <input type="checkbox" id="cm-pour-paola" checked /> Paola
                  </label>
                  <label class="cm-choice">
                    <input type="checkbox" id="cm-pour-thomas" checked /> Thomas
                  </label>
                </div>
              </div>
              <div class="cm-field">
                <label class="cm-label" for="cm-notes">Note (facultatif)</label>
                <input type="text" id="cm-notes" class="cm-input" placeholder="Précision ou commentaire..." />
              </div>
              <button type="submit" class="cm-submit" id="cm-submit-btn">Enregistrer</button>
              <div class="cm-status" id="cm-status"></div>
            </form>
          </div>

          <div class="cm-panel" id="cm-panel-balance">
            <div class="cm-balance-card">
              <div class="cm-balance-main" id="cm-balance-text">Chargement...</div>
              <div class="cm-balance-sub" id="cm-balance-detail">Calculé depuis l'onglet Comptes</div>
            </div>
          </div>

          <div class="cm-panel" id="cm-panel-details">
            <div class="cm-list" id="cm-details-list">Chargement...</div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.getElementById('cm-close-btn').addEventListener('click', closeModal);

    backdrop.querySelectorAll('.cm-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        backdrop.querySelectorAll('.cm-tab').forEach(b => b.classList.toggle('active', b === btn));
        backdrop.querySelectorAll('.cm-panel').forEach(p => p.classList.toggle('active', p.id === `cm-panel-${tab}`));
      });
    });

    document.getElementById('cm-expense-form').addEventListener('submit', handleFormSubmit);
  }

  let currentItems = [];
  let currentBalance = null;

  function renderViews() {
    const balanceEl = document.getElementById('cm-balance-text');
    const listEl = document.getElementById('cm-details-list');
    if (!balanceEl || !listEl) return;

    const bal = currentBalance || computeLocalBalance(currentItems);
    balanceEl.textContent = bal.summary;

    // Dernières dépenses en haut
    const reversed = [...(currentItems || [])].reverse();
    if (!reversed.length) {
      listEl.innerHTML = '<div class="cm-item-meta">Aucune dépense enregistrée.</div>';
      return;
    }

    listEl.innerHTML = reversed.map(item => `
      <div class="cm-item">
        <div>
          <div class="cm-item-title">${escapeHtml(item.objet)}</div>
          <div class="cm-item-meta">${escapeHtml(item.date || '')} · Payé par <strong>${escapeHtml(item.qui)}</strong> · Pour : ${escapeHtml(item.pourQui)}</div>
          ${item.notes ? `<div class="cm-item-note">${escapeHtml(item.notes)}</div>` : ''}
        </div>
        <div class="cm-item-amount">${formatEuro(item.amount)}</div>
      </div>
    `).join('');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function refreshAccounts() {
    const apiUrl = getApiUrl();
    if (!apiUrl) {
      renderViews();
      return;
    }
    try {
      const sep = apiUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${apiUrl}${sep}action=accounts`);
      const data = await res.json();
      if (data && Array.isArray(data.items)) {
        currentItems = data.items;
        currentBalance = data.balance || computeLocalBalance(currentItems);
        renderViews();
      }
    } catch (e) {
      renderViews();
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const statusEl = document.getElementById('cm-status');
    const submitBtn = document.getElementById('cm-submit-btn');

    const objet = document.getElementById('cm-objet').value.trim();
    const dateVal = document.getElementById('cm-date').value;
    const montantRaw = document.getElementById('cm-montant').value.trim();
    const quiRadio = document.querySelector('input[name="cm-qui"]:checked');
    const qui = quiRadio ? quiRadio.value : 'Paola';

    const pPaola = document.getElementById('cm-pour-paola').checked;
    const pThomas = document.getElementById('cm-pour-thomas').checked;

    if (!pPaola && !pThomas) {
      statusEl.className = 'cm-status error';
      statusEl.textContent = 'Sélectionne au moins une personne dans « Pour qui ? ».';
      return;
    }

    const pourQui = (pPaola && pThomas) ? 'Les deux' : (pPaola ? 'Paola' : 'Thomas');
    const notes = document.getElementById('cm-notes').value.trim();
    const amountNum = parseFloat(montantRaw.replace(',', '.'));

    if (!objet || isNaN(amountNum) || amountNum <= 0) {
      statusEl.className = 'cm-status error';
      statusEl.textContent = 'Vérifie l’objet et le montant saisi.';
      return;
    }

    const apiUrl = getApiUrl();
    if (!apiUrl) {
      statusEl.className = 'cm-status error';
      statusEl.textContent = 'URL de l’API Apps Script introuvable.';
      return;
    }

    submitBtn.disabled = true;
    statusEl.className = 'cm-status';
    statusEl.textContent = 'Enregistrement en cours...';

    try {
      const qs = new URLSearchParams({
        action: 'addExpense',
        objet,
        date: dateVal,
        qui,
        combien: String(amountNum),
        pourQui,
        notes
      });
      const sep = apiUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${apiUrl}${sep}${qs.toString()}`);
      const data = await res.json();

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.accounts && Array.isArray(data.accounts.items)) {
        currentItems = data.accounts.items;
        currentBalance = data.accounts.balance || computeLocalBalance(currentItems);
        renderViews();
      } else {
        await refreshAccounts();
      }

      document.getElementById('cm-objet').value = '';
      document.getElementById('cm-montant').value = '';
      document.getElementById('cm-notes').value = '';
      document.getElementById('cm-date').value = todayInputValue();

      statusEl.className = 'cm-status';
      statusEl.textContent = 'Dépense enregistrée dans Comptes.';
    } catch (err) {
      statusEl.className = 'cm-status error';
      statusEl.textContent = 'Erreur : ' + (err.message || err);
    } finally {
      submitBtn.disabled = false;
    }
  }

  function openModal(initialTab) {
    ensureModal();
    document.getElementById('cm-date').value = todayInputValue();
    document.getElementById('cm-status').textContent = '';

    if (initialTab) {
      const backdrop = document.getElementById('comptes-module-backdrop');
      backdrop.querySelectorAll('.cm-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === initialTab));
      backdrop.querySelectorAll('.cm-panel').forEach(p => p.classList.toggle('active', p.id === `cm-panel-${initialTab}`));
    }

    document.getElementById('comptes-module-backdrop').classList.add('open');
    refreshAccounts();
  }

  function closeModal() {
    const backdrop = document.getElementById('comptes-module-backdrop');
    if (backdrop) backdrop.classList.remove('open');
  }

  window.ComptesModule = {
    open: openModal,
    close: closeModal,
    refresh: refreshAccounts
  };
})();
