// ===== js/ui/view-manager.js =====
// Gestion de l'affichage des vues : Dashboard, Calendar, Tables

// ===== HELPER : Nom à afficher selon le type de RDV/Prestation =====
// Pour les soins partenariat, affiche le nom du soin au lieu du nom du client
function getDisplayNameForRdvOrPrestation(item, client) {
  if (DataManager.isPartnershipSoin(item.soinId || item.type)) {
    return DataManager.getDisplayNameForType(item.soinId || item.type);
  }
  if (client) {
    return `${client.prenom} ${client.nom}`;
  }
  return 'Client inconnu';
}

// Version courte pour le calendrier (sans "inconnu")
function getDisplayNameForCalendar(item, client) {
  if (DataManager.isPartnershipSoin(item.soinId || item.type)) {
    return DataManager.getDisplayNameForType(item.soinId || item.type);
  }
  if (client) {
    return `${client.prenom} ${client.nom}`;
  }
  return 'Client';
}

// ===== VARIABLES GLOBALES UI =====
let currentDate = new Date();
let dashboardCustomMode = false;
let draggedElement = null;
let dragOverElement = null;

// ===== PRÉFÉRENCES DE VUE ANNUAIRE =====
let annuaireViewPrefs = {
  viewMode: 'grid',        // 'grid' ou 'list'
  showFideles: true,
  showNouveaux: true,
  showProspects: true,
  showCollaborateurs: true,
  sortMode: 'massages-desc' // massages-desc, massages-asc, ca-desc, ca-asc, nom-asc, nom-desc, dernier-desc, dernier-asc
};

// Configuration par défaut du dashboard avec Paiements à venir
const DEFAULT_DASHBOARD_CONFIG = [
  // --- Revenus du mois ---
  { id: 'kpi-revenus', label: 'CA total du mois', type: 'currency', visible: true, position: 0 },
  { id: 'kpi-revenus-massage-mois', label: 'CA Massages du mois', type: 'currency', visible: true, position: 1 },
  { id: 'kpi-revenus-headspa-mois', label: 'CA HeadSpa du mois', type: 'currency', visible: true, position: 2 },
  { id: 'kpi-tips', label: 'Tips du mois', type: 'currency', visible: true, position: 3 },
  { id: 'kpi-couts', label: 'Coûts du mois', type: 'currency', visible: true, position: 4 },
  { id: 'kpi-marge', label: 'Marge du mois', type: 'currency', visible: true, position: 5 },
  { id: 'kpi-taux', label: 'Taux de marge', type: 'percentage', visible: true, position: 6 },
  { id: 'kpi-paiements-avenir', label: 'Paiements à venir', type: 'currency', visible: true, position: 7 },
  { id: 'kpi-bons-non-utilises', label: 'Bons non utilisés', type: 'currency', visible: true, position: 8 },
  // --- Compteurs du mois ---
  { id: 'kpi-massages-avenir', label: 'RDV à venir', type: 'number', visible: true, position: 9 },
  { id: 'kpi-massages-realises-mois', label: 'Massages du mois', type: 'number', visible: true, position: 10 },
  { id: 'kpi-nb-headspa-mois', label: 'HeadSpa du mois', type: 'number', visible: true, position: 11 },
  { id: 'kpi-massages-annules', label: 'RDV annulés (année)', type: 'number', visible: true, position: 12 },
  { id: 'kpi-client-mois', label: 'Client du mois', type: 'text', visible: true, position: 13 },
  // --- Compteurs année ---
  { id: 'kpi-massages-realises', label: 'Massages réalisés (année)', type: 'number', visible: true, position: 14 },
  { id: 'kpi-nb-headspa-annee', label: 'HeadSpa réalisés (année)', type: 'number', visible: true, position: 15 },
  // --- Totaux année ---
  { id: 'kpi-revenus-annee', label: 'CA Total Année', type: 'currency', visible: true, position: 16 },
  // --- Totaux (all time) ---
  { id: 'kpi-revenus-total', label: 'CA total (global)', type: 'currency', visible: true, position: 17 },
  { id: 'kpi-revenus-massage-total', label: 'CA Massages (global)', type: 'currency', visible: true, position: 17 },
  { id: 'kpi-revenus-headspa-total', label: 'CA HeadSpa (global)', type: 'currency', visible: true, position: 18 },
  { id: 'kpi-nb-massages-total', label: 'Massages réalisés (global)', type: 'number', visible: true, position: 19 },
  { id: 'kpi-nb-headspa-total', label: 'HeadSpa réalisés (global)', type: 'number', visible: true, position: 20 },
  { id: 'kpi-tips-total', label: 'Tips (global)', type: 'currency', visible: true, position: 21 },
  { id: 'kpi-couts-total', label: 'Coûts (global)', type: 'currency', visible: true, position: 22 },
  // --- Google Ads ---
  { id: 'kpi-google-ads-roi', label: 'ROI Google Ads', type: 'percentage', visible: true, position: 23 },
  { id: 'kpi-google-ads-cost', label: 'Coût Google Ads', type: 'currency', visible: true, position: 24 },
  { id: 'kpi-google-ads-revenue', label: 'Revenus Google Ads', type: 'currency', visible: true, position: 25 },
  { id: 'kpi-google-ads-clients', label: 'Clients Google Ads', type: 'number', visible: true, position: 26 }
];

let currentDashboardConfig = [...DEFAULT_DASHBOARD_CONFIG];

// ===== NAVIGATION ENTRE ONGLETS =====
function showTab(tabName) {
  // Masquer tous les onglets
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  
  // Désactiver tous les boutons de navigation
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.remove('active');
  });
  
  // Afficher l'onglet sélectionné
  document.getElementById(tabName).classList.add('active');
  event.target.classList.add('active');
  
  // Mettre à jour le contenu selon l'onglet
  switch(tabName) {
    case 'dashboard':
      updateDashboard();
      break;
    case 'calendrier':
      updateCalendar();
      break;
    case 'prestations':
      updatePrestationsTable();
      break;
    case 'bons-cadeaux':
      updateBonsCadeauxDisplay();
      break;
    case 'clients':
      updateClientsDisplay();
      break;
    case 'relances':
      updateRelancesDisplay();
      break;
    case 'analytics':
      UtilsServices.updateAnalytics();
      // v1.0.14.0 : retrouver la derniere vue consultee
      setTimeout(restoreAnalyticsTab, 80);
      break;
    case 'depenses':
      updateDepensesDisplay();
      break;
    case 'gestion':
      // v1.1.0.0 : onglet Gestion (js/gestion/gestion-vue.js)
      if (window.GestionVue) GestionVue.afficher();
      break;
  }
}

// ===== DASHBOARD - AFFICHAGE =====
let dashboardConfigLoaded = false;

function updateDashboard() {
  const kpis = Calculations.calculateDashboardKPIs();

  // v1.0.8.0 : nouveau systeme d'onglets stats par groupe (Global + 1 par groupe actif)
  renderStatsTabs(kpis);

  // v1.0.9.0 : section clients a feliciter (fidelite)
  renderFideliteSection();

  // LEGACY : ancienne section KPIs personnalisables, conservee pour rollback.
  // Le container est masque (display:none) mais on continue de le remplir au cas ou.
  if (!dashboardConfigLoaded) {
    loadDashboardConfig();
    dashboardConfigLoaded = true;
  }
  generateCustomizableDashboard(kpis);
  addPaiementsAVenirInteraction();

  // Affichage des prochains RDV (preserve)
  updateProchainsRdvDisplay();

  // v1.2.0.0 : relances a faire, juste sous les prochains rendez-vous
  renderRelancesAPrevoir();
}

// ===== v1.0.9.0 : Section Dashboard "Clients a feliciter" =====
function renderFideliteSection() {
  const container = document.getElementById('fidelite-a-feliciter-section');
  if (!container) return;
  if (typeof DataManager === 'undefined' || typeof DataManager.getClientsAAlerter !== 'function') {
    container.innerHTML = '';
    return;
  }
  const aFeliciter = DataManager.getClientsAAlerter();
  if (aFeliciter.length === 0) {
    container.innerHTML = '';
    return;
  }
  const items = aFeliciter.slice(0, 8).map(({ client, palier }) => `
    <div onclick="showClientDetails('${client.id}')" style="cursor: pointer; padding: 0.75rem 1rem; background: linear-gradient(135deg, #fff, #fdfaf3); border-radius: 8px; border-left: 4px solid #b8860b; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; transition: transform 0.15s;" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform=''">
      <div>
        <div style="font-weight: 600; color: var(--text-dark);">${client.prenom || ''} ${client.nom || ''}</div>
        <div style="font-size: 0.8rem; color: var(--text-light);">Ouvrir la fiche pour marquer le palier</div>
      </div>
      <div style="background: linear-gradient(135deg, #b8860b, #d4a574); color: white; padding: 0.35rem 0.75rem; border-radius: 20px; font-size: 0.85rem; font-weight: 600; white-space: nowrap;">
        \u{1f381} ${palier}<sup>e</sup> massage
      </div>
    </div>
  `).join('');
  const extra = aFeliciter.length > 8 ? `<div style="text-align: center; margin-top: 0.5rem; font-size: 0.8rem; color: var(--text-light);">+ ${aFeliciter.length - 8} autre(s) client(s) a feliciter</div>` : '';
  container.innerHTML = `
    <div class="stats-tabs-container" style="padding: 1.25rem;">
      <h3 style="margin: 0 0 0.75rem 0; font-size: 1rem; color: var(--text-dark);">\u{1f381} Clients a feliciter (${aFeliciter.length})</h3>
      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        ${items}
      </div>
      ${extra}
    </div>
  `;
}

// ===== v1.0.8.0 : SYSTEME D'ONGLETS STATS PAR GROUPE =====
// v1.0.8.3 : persistence Supabase via appData.parametres (suit l'utilisateur sur tous ses appareils)

// Debounce partage pour toutes les ecritures dashboard (drag-drop, toggle, switch tab).
// 500ms apres la derniere action, on persiste en Supabase.
let _dashboardPersistTimer = null;
function _scheduleDashboardPersist() {
  if (_dashboardPersistTimer) clearTimeout(_dashboardPersistTimer);
  _dashboardPersistTimer = setTimeout(() => {
    if (typeof DataManager !== 'undefined' && DataManager.saveParametresToDb) {
      DataManager.saveParametresToDb().catch(err => console.error('Erreur persistence dashboard:', err));
    }
  }, 500);
}

function _getGroupeIcon(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('headspa') || n.includes('head spa')) return '💆‍♀️';
  if (n.includes('massage') || n.includes('rituel') || n.includes('soins du monde')) return '💆';
  if (n.includes('épil') || n.includes('epil')) return '✨';
  if (n.includes('soin')) return '🌸';
  return '🌿';
}

function _formatEuro(value) {
  const n = Number(value) || 0;
  return n.toFixed(0) + ' €';
}

function renderStatsTabs(kpis) {
  const tabBar = document.getElementById('stats-tab-bar');
  const tabContent = document.getElementById('stats-tab-content');
  if (!tabBar || !tabContent) return;

  // Construction de la liste des onglets : Global + 1 par groupe actif (tri alpha).
  // L'icone Massages/HeadSpa est preservee historiquement, les autres heritent du _getGroupeIcon.
  const tabs = [{ key: '__global__', label: 'Global', icon: '🌐', couleur: null }];
  const groupes = (typeof DataManager !== 'undefined' && DataManager.getGroupesCategories)
    ? DataManager.getGroupesCategories()
    : [];
  // Ordre : Massages, HeadSpa puis le reste par ordre alpha
  const massages = groupes.find(g => g.nom === 'Massages');
  const headspa = groupes.find(g => g.nom === 'HeadSpa');
  if (massages) tabs.push({ key: massages.nom, label: massages.nom, icon: '💆', couleur: massages.couleur });
  if (headspa) tabs.push({ key: headspa.nom, label: headspa.nom, icon: '💆‍♀️', couleur: headspa.couleur });
  groupes
    .filter(g => g.nom !== 'Massages' && g.nom !== 'HeadSpa')
    .sort((a, b) => a.nom.localeCompare(b.nom))
    .forEach(g => tabs.push({ key: g.nom, label: g.nom, icon: _getGroupeIcon(g.nom), couleur: g.couleur }));

  // v1.0.8.3 : onglet actif persiste via Supabase (appData.parametres.dashboardActiveTab)
  let activeTab = '__global__';
  if (typeof DataManager !== 'undefined' && DataManager.getAppData) {
    const stored = DataManager.getAppData()?.parametres?.dashboardActiveTab;
    if (stored && tabs.some(t => t.key === stored)) activeTab = stored;
  }

  // Render barre d'onglets
  tabBar.innerHTML = tabs.map(t => {
    const isActive = t.key === activeTab;
    const keyEsc = t.key.replace(/'/g, "\\'");
    return `
      <button class="stats-tab-btn ${isActive ? 'active' : ''}"
              onclick="switchStatsTab('${keyEsc}')"
              data-tab="${t.key.replace(/"/g, '&quot;')}">
        ${t.icon} ${t.label}
      </button>
    `;
  }).join('');

  // Render contenu de l'onglet actif
  renderStatsTabContent(activeTab, kpis);
}

function switchStatsTab(tabKey) {
  // v1.0.8.3 : persist via parametres Supabase (debounce)
  if (typeof DataManager !== 'undefined' && DataManager.getAppData) {
    const appData = DataManager.getAppData();
    if (!appData.parametres) appData.parametres = {};
    appData.parametres.dashboardActiveTab = tabKey;
    _scheduleDashboardPersist();
  }
  const kpis = Calculations.calculateDashboardKPIs();
  renderStatsTabs(kpis);
}

function renderStatsTabContent(tabKey, kpis) {
  const container = document.getElementById('stats-tab-content');
  if (!container) return;
  if (tabKey === '__global__') {
    container.innerHTML = renderGlobalTabHTML(kpis);
  } else {
    container.innerHTML = renderGroupeTabHTML(tabKey, kpis);
  }
}

function renderGlobalTabHTML(kpis) {
  // v1.0.8.2 : cards comme array {id, html} pour le drag&drop et le layout par lignes
  const cards = [
    { id: 'ca-mois', html: `
      <div class="stats-card-label">💰 CA du mois</div>
      <div class="stats-card-value">${_formatEuro(kpis.revenus)}</div>
    ` },
    { id: 'ca-annee', html: `
      <div class="stats-card-label">📅 CA de l'année</div>
      <div class="stats-card-value">${_formatEuro(kpis.revenusAnnee)}</div>
    ` },
    { id: 'ca-total', html: `
      <div class="stats-card-label">📊 CA total</div>
      <div class="stats-card-value">${_formatEuro(kpis.revenusTotal)}</div>
    ` },
    { id: 'tips-mois', html: `
      <div class="stats-card-label">💸 Tips du mois</div>
      <div class="stats-card-value">${_formatEuro(kpis.tips)}</div>
      <div class="stats-card-meta">${_formatEuro(kpis.tipsTotal)} cumul total</div>
    ` },
    { id: 'marge-mois', extraClass: kpis.marge >= 0 ? 'stats-card-success' : 'stats-card-warning', html: `
      <div class="stats-card-label">💵 Marge du mois</div>
      <div class="stats-card-value">${_formatEuro(kpis.marge)}</div>
    ` },
    { id: 'taux-marge', html: `
      <div class="stats-card-label">📈 Taux de marge</div>
      <div class="stats-card-value">${(kpis.tauxMarge || 0).toFixed(0)}%</div>
    ` },
    { id: 'couts-mois', html: `
      <div class="stats-card-label">💳 Coûts du mois</div>
      <div class="stats-card-value">${_formatEuro(kpis.couts)}</div>
    ` },
    { id: 'bons-cadeaux-non-utilises', html: `
      <div class="stats-card-label">🎁 Bons cadeaux non utilisés</div>
      <div class="stats-card-value">${_formatEuro(kpis.bonsNonUtilises)}</div>
    ` },
    { id: 'rdv-venir', html: `
      <div class="stats-card-label">📆 RDV à venir</div>
      <div class="stats-card-value">${kpis.massagesAVenir || 0}</div>
    ` },
    { id: 'prestations-mois', html: `
      <div class="stats-card-label">✅ Prestations du mois</div>
      <div class="stats-card-value">${kpis.massagesRealisesMois || 0}</div>
      <div class="stats-card-meta">${kpis.massagesRealises || 0} sur l'année</div>
    ` }
  ];

  const cardsHTML = _renderStatsRowsLayout('global', cards);

  // v1.0.8.2 : repartitions repliables. Mois ouvert par defaut, Annee/Total fermes.
  const breakdownHTML =
    _renderCollapsibleBreakdown('mois', '📊 Répartition par groupe (mois en cours)', kpis.revenusParGroupeMois, true) +
    _renderCollapsibleBreakdown('annee', '📅 Répartition par groupe (année en cours)', kpis.revenusParGroupeAnnee, false) +
    _renderCollapsibleBreakdown('total', '🗂️ Répartition par groupe (total)', kpis.revenusParGroupeTotal, false);

  return cardsHTML + breakdownHTML;
}

function _buildGroupesBreakdown(revenusParGroupe) {
  const entries = Object.entries(revenusParGroupe || {});
  // Filtre seulement les groupes actifs (eviter le bruit d'anciens groupes archives)
  const groupesActifs = (typeof DataManager !== 'undefined' && DataManager.getGroupesCategories)
    ? DataManager.getGroupesCategories().map(g => g.nom)
    : null;
  const filtered = groupesActifs ? entries.filter(([nom]) => groupesActifs.includes(nom)) : entries;
  const total = filtered.reduce((s, [, v]) => s + (v || 0), 0);
  const rows = filtered
    .map(([nom, value]) => ({ nom, value: value || 0, pct: total > 0 ? (value / total * 100) : 0 }))
    .sort((a, b) => b.value - a.value);
  return { rows, total };
}

// ===== v1.0.8.2 : Breakdowns repliables (v1.0.8.3 : persistence Supabase) =====
function _isBreakdownOpen(key, defaultOpen) {
  if (typeof DataManager === 'undefined' || !DataManager.getAppData) return defaultOpen;
  const state = DataManager.getAppData()?.parametres?.dashboardBreakdownState?.[key];
  if (state === undefined || state === null) return defaultOpen;
  return state === 'open';
}

function toggleBreakdown(key) {
  const wasOpen = _isBreakdownOpen(key, true);
  if (typeof DataManager !== 'undefined' && DataManager.getAppData) {
    const appData = DataManager.getAppData();
    if (!appData.parametres) appData.parametres = {};
    if (!appData.parametres.dashboardBreakdownState) appData.parametres.dashboardBreakdownState = {};
    appData.parametres.dashboardBreakdownState[key] = wasOpen ? 'closed' : 'open';
    _scheduleDashboardPersist();
  }
  const el = document.querySelector(`.stats-breakdown[data-breakdown-key="${key}"]`);
  if (!el) return;
  el.classList.toggle('stats-breakdown-collapsed');
}

function _renderCollapsibleBreakdown(key, title, revenusParGroupe, defaultOpen) {
  const b = _buildGroupesBreakdown(revenusParGroupe || {});
  if (b.rows.length === 0) return '';
  const isOpen = _isBreakdownOpen(key, defaultOpen);
  const collapsedClass = isOpen ? '' : 'stats-breakdown-collapsed';
  return `
    <div class="stats-breakdown ${collapsedClass}" data-breakdown-key="${key}">
      <h3 class="stats-breakdown-toggle" onclick="ViewManager.toggleBreakdown('${key}')">
        <span class="breakdown-chevron">▾</span> ${title}
      </h3>
      <div class="stats-breakdown-list">
        ${b.rows.map(r => `
          <div class="stats-breakdown-row">
            <div class="stats-breakdown-row-label">${_getGroupeIcon(r.nom)} ${r.nom}</div>
            <div class="stats-breakdown-row-value">${_formatEuro(r.value)}</div>
            <div class="stats-breakdown-row-pct">${r.pct.toFixed(1)}%</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ===== v1.0.8.2 : Drag&drop par lignes avec layout persistant =====
// v1.0.8.3 : persistance via Supabase (appData.parametres.dashboardStatsLayout)

// Recupere le layout sauvegarde pour un scope ('global' ou 'groupe').
// Retourne null si pas de layout sauvegarde -> defaut = toutes les cards sur 1 ligne.
function _getStatsLayout(scope) {
  if (typeof DataManager === 'undefined' || !DataManager.getAppData) return null;
  const layout = DataManager.getAppData()?.parametres?.dashboardStatsLayout?.[scope];
  if (!layout || !Array.isArray(layout.rows)) return null;
  return layout;
}

function _saveStatsLayout(scope, layout) {
  if (typeof DataManager === 'undefined' || !DataManager.getAppData) return;
  const appData = DataManager.getAppData();
  if (!appData.parametres) appData.parametres = {};
  if (!appData.parametres.dashboardStatsLayout) appData.parametres.dashboardStatsLayout = {};
  appData.parametres.dashboardStatsLayout[scope] = layout;
  _scheduleDashboardPersist();
}

// Applique le layout sauvegarde sur la liste de cards.
// Si une carte est dans le layout mais n'existe plus -> ignoree.
// Si une carte est nouvelle (pas dans le layout) -> ajoutee a la derniere ligne.
function _applyStatsLayout(cards, scope) {
  const cardsById = new Map(cards.map(c => [c.id, c]));
  const usedIds = new Set();
  const rows = [];
  const layout = _getStatsLayout(scope);

  if (layout) {
    layout.rows.forEach(rowIds => {
      const validIds = rowIds.filter(id => cardsById.has(id));
      if (validIds.length > 0) {
        validIds.forEach(id => usedIds.add(id));
        rows.push(validIds.map(id => cardsById.get(id)));
      }
    });
  }

  // Cartes nouvelles : ajouter a une derniere ligne (ou creer la 1ere si rien)
  const newCards = cards.filter(c => !usedIds.has(c.id));
  if (newCards.length > 0) {
    if (rows.length > 0) {
      rows[rows.length - 1] = rows[rows.length - 1].concat(newCards);
    } else {
      rows.push(newCards);
    }
  }

  // Fallback : si aucune ligne, tout sur 1 ligne
  if (rows.length === 0) rows.push(cards);

  return rows;
}

function _renderStatsRowsLayout(scope, cards) {
  if (!cards || cards.length === 0) return '';
  const rows = _applyStatsLayout(cards, scope);
  const rowsHTML = rows.map((rowCards, rowIdx) => `
    <div class="stats-row" data-scope="${scope}" data-row-index="${rowIdx}"
         ondragover="ViewManager._statsRowDragOver(event)"
         ondrop="ViewManager._statsRowDrop(event)"
         ondragleave="ViewManager._statsRowDragLeave(event)">
      ${rowCards.map(card => `
        <div class="stats-card ${card.extraClass || ''}"
             data-card-id="${card.id}"
             data-scope="${scope}"
             draggable="true"
             ondragstart="ViewManager._statsCardDragStart(event)"
             ondragend="ViewManager._statsCardDragEnd(event)"
             ondragover="ViewManager._statsCardDragOver(event)"
             ondrop="ViewManager._statsCardDrop(event)">
          ${card.html}
        </div>
      `).join('')}
    </div>
  `).join('');
  return `
    <div class="stats-rows-container" data-scope="${scope}">
      ${rowsHTML}
      <button type="button" class="stats-row-add"
              onclick="ViewManager.addStatsRow('${scope}')"
              ondragover="ViewManager._statsRowAddDragOver(event)"
              ondrop="ViewManager._statsRowAddDrop(event)"
              ondragleave="ViewManager._statsRowDragLeave(event)">
        + Nouvelle ligne
      </button>
      <div class="stats-rows-footer">
        <button type="button" class="stats-layout-reset"
                onclick="ViewManager.resetStatsLayout('${scope}')"
                title="Remettre la disposition par defaut">
          ↻ Réinitialiser la disposition
        </button>
      </div>
    </div>
  `;
}

// Reconstruit le tableau rows en lisant le DOM apres un drop, puis sauvegarde.
function _persistDOMLayout(scope) {
  const container = document.querySelector(`.stats-rows-container[data-scope="${scope}"]`);
  if (!container) return;
  const rows = Array.from(container.querySelectorAll('.stats-row')).map(rowEl => {
    return Array.from(rowEl.querySelectorAll('.stats-card')).map(cardEl => cardEl.dataset.cardId);
  }).filter(r => r.length > 0);
  _saveStatsLayout(scope, { rows });
}

function _cleanEmptyRows(scope) {
  const container = document.querySelector(`.stats-rows-container[data-scope="${scope}"]`);
  if (!container) return;
  container.querySelectorAll('.stats-row').forEach(rowEl => {
    if (rowEl.querySelectorAll('.stats-card').length === 0) {
      rowEl.remove();
    }
  });
}

function addStatsRow(scope) {
  const container = document.querySelector(`.stats-rows-container[data-scope="${scope}"]`);
  if (!container) return;
  const newRow = document.createElement('div');
  newRow.className = 'stats-row stats-row-empty';
  newRow.dataset.scope = scope;
  newRow.dataset.rowIndex = String(container.querySelectorAll('.stats-row').length);
  newRow.setAttribute('ondragover', 'ViewManager._statsRowDragOver(event)');
  newRow.setAttribute('ondrop', 'ViewManager._statsRowDrop(event)');
  newRow.setAttribute('ondragleave', 'ViewManager._statsRowDragLeave(event)');
  newRow.innerHTML = '<div class="stats-row-empty-hint">Glissez une card ici…</div>';
  // Inserer avant le bouton "+ Nouvelle ligne"
  const addBtn = container.querySelector('.stats-row-add');
  if (addBtn) {
    container.insertBefore(newRow, addBtn);
  } else {
    container.appendChild(newRow);
  }
}

function resetStatsLayout(scope) {
  // v1.0.8.3 : reset via Supabase
  if (typeof DataManager !== 'undefined' && DataManager.getAppData) {
    const appData = DataManager.getAppData();
    if (appData.parametres?.dashboardStatsLayout?.[scope]) {
      delete appData.parametres.dashboardStatsLayout[scope];
      _scheduleDashboardPersist();
    }
  }
  // Re-render
  if (typeof updateDashboard === 'function') updateDashboard();
}

// ===== Drag handlers =====
let _statsDraggedCardId = null;
let _statsDraggedFromScope = null;

function _statsCardDragStart(e) {
  const card = e.target.closest('.stats-card');
  if (!card) return;
  _statsDraggedCardId = card.dataset.cardId;
  _statsDraggedFromScope = card.dataset.scope;
  card.classList.add('stats-card-dragging');
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', _statsDraggedCardId); } catch (_) {}
  }
}

function _statsCardDragEnd(e) {
  document.querySelectorAll('.stats-card-dragging').forEach(c => c.classList.remove('stats-card-dragging'));
  document.querySelectorAll('.stats-card-drop-target').forEach(c => c.classList.remove('stats-card-drop-target'));
  document.querySelectorAll('.stats-row-drop-target').forEach(r => r.classList.remove('stats-row-drop-target'));
  _statsDraggedCardId = null;
  _statsDraggedFromScope = null;
}

function _statsCardDragOver(e) {
  if (!_statsDraggedCardId) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const card = e.target.closest('.stats-card');
  if (card && card.dataset.scope === _statsDraggedFromScope && card.dataset.cardId !== _statsDraggedCardId) {
    document.querySelectorAll('.stats-card-drop-target').forEach(c => c.classList.remove('stats-card-drop-target'));
    card.classList.add('stats-card-drop-target');
  }
}

function _statsCardDrop(e) {
  if (!_statsDraggedCardId) return;
  e.preventDefault();
  e.stopPropagation();
  const targetCard = e.target.closest('.stats-card');
  if (!targetCard || targetCard.dataset.scope !== _statsDraggedFromScope) return;
  if (targetCard.dataset.cardId === _statsDraggedCardId) return;
  const draggedEl = document.querySelector(
    `.stats-card[data-scope="${_statsDraggedFromScope}"][data-card-id="${_statsDraggedCardId}"]`
  );
  if (!draggedEl) return;
  // Inserer avant la carte cible
  targetCard.parentNode.insertBefore(draggedEl, targetCard);
  _cleanEmptyRows(_statsDraggedFromScope);
  _persistDOMLayout(_statsDraggedFromScope);
  // Re-render pour s'assurer que les ondragstart/etc soient toujours bien attaches
}

function _statsRowDragOver(e) {
  if (!_statsDraggedCardId) return;
  // Si on hover une card, c'est le handler card qui prendra le relais
  const card = e.target.closest('.stats-card');
  if (card) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const row = e.currentTarget;
  if (row && row.dataset.scope === _statsDraggedFromScope) {
    document.querySelectorAll('.stats-row-drop-target').forEach(r => r.classList.remove('stats-row-drop-target'));
    row.classList.add('stats-row-drop-target');
  }
}

function _statsRowDragLeave(e) {
  // Cleanup quand on quitte le row
  const row = e.currentTarget;
  if (row && !row.contains(e.relatedTarget)) {
    row.classList.remove('stats-row-drop-target');
  }
}

function _statsRowDrop(e) {
  if (!_statsDraggedCardId) return;
  // Si le drop est sur une card precise, on laisse le handler card s'en occuper
  if (e.target.closest('.stats-card')) return;
  e.preventDefault();
  const row = e.currentTarget;
  if (!row || row.dataset.scope !== _statsDraggedFromScope) return;
  const draggedEl = document.querySelector(
    `.stats-card[data-scope="${_statsDraggedFromScope}"][data-card-id="${_statsDraggedCardId}"]`
  );
  if (!draggedEl) return;
  // Append a la fin de la ligne, supprimer hint si present
  const hint = row.querySelector('.stats-row-empty-hint');
  if (hint) hint.remove();
  row.classList.remove('stats-row-empty');
  row.appendChild(draggedEl);
  _cleanEmptyRows(_statsDraggedFromScope);
  _persistDOMLayout(_statsDraggedFromScope);
}

function _statsRowAddDragOver(e) {
  if (!_statsDraggedCardId) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('stats-row-add-drop-target');
}

function _statsRowAddDrop(e) {
  if (!_statsDraggedCardId) return;
  e.preventDefault();
  const draggedEl = document.querySelector(
    `.stats-card[data-scope="${_statsDraggedFromScope}"][data-card-id="${_statsDraggedCardId}"]`
  );
  if (!draggedEl) return;
  // Creer une nouvelle ligne juste avant le bouton + et y mettre la card
  const container = document.querySelector(`.stats-rows-container[data-scope="${_statsDraggedFromScope}"]`);
  const addBtn = e.currentTarget;
  if (container && addBtn) {
    const newRow = document.createElement('div');
    newRow.className = 'stats-row';
    newRow.dataset.scope = _statsDraggedFromScope;
    newRow.dataset.rowIndex = String(container.querySelectorAll('.stats-row').length);
    newRow.setAttribute('ondragover', 'ViewManager._statsRowDragOver(event)');
    newRow.setAttribute('ondrop', 'ViewManager._statsRowDrop(event)');
    newRow.setAttribute('ondragleave', 'ViewManager._statsRowDragLeave(event)');
    newRow.appendChild(draggedEl);
    container.insertBefore(newRow, addBtn);
  }
  addBtn.classList.remove('stats-row-add-drop-target');
  _cleanEmptyRows(_statsDraggedFromScope);
  _persistDOMLayout(_statsDraggedFromScope);
}

function renderGroupeTabHTML(groupe, kpis) {
  const caMois = (kpis.revenusParGroupeMois || {})[groupe] || 0;
  const caAnnee = (kpis.revenusParGroupeAnnee || {})[groupe] || 0;
  const caTotal = (kpis.revenusParGroupeTotal || {})[groupe] || 0;
  const nbMois = (kpis.nbParGroupeMois || {})[groupe] || 0;
  const nbAnnee = (kpis.nbParGroupeAnnee || {})[groupe] || 0;
  const nbTotal = (kpis.nbParGroupeTotal || {})[groupe] || 0;

  // % du CA du mois (vs tous les groupes)
  const totalAllMois = Object.values(kpis.revenusParGroupeMois || {}).reduce((s, v) => s + (v || 0), 0);
  const pctMois = totalAllMois > 0 ? (caMois / totalAllMois * 100) : 0;

  // Objectif CA mensuel : somme des objectifs des categories du groupe
  let objectif = 0;
  let coutProduitTotal = 0;
  if (typeof DataManager !== 'undefined' && DataManager.getCategories) {
    const categories = DataManager.getCategories();
    const groupeCats = categories.filter(c => ((c.groupe && c.groupe.trim()) ? c.groupe : c.nom) === groupe);
    groupeCats.forEach(c => {
      if (c.objectifCaMensuel) objectif += Number(c.objectifCaMensuel) || 0;
    });
    // v1.2.0.0 : chaque categorie x SES prestations du mois (avant : x toutes celles du groupe)
    coutProduitTotal = ReglesEcrans.coutsProduits(groupeCats, kpis.nbParCategorieMois);
  }
  const pctObjectif = objectif > 0 ? (caMois / objectif * 100) : 0;

  // Panier moyen
  // v1.2.0.0 : sans les prestations reglees par carte cadeau (regle du panier d'Analytics)
  const panierMois = (kpis.panierParGroupeMois || {})[groupe] || 0;
  const panierTotal = (kpis.panierParGroupeTotal || {})[groupe] || 0;

  // v1.0.8.2 : cards en array {id, html} pour drag&drop + layout par lignes
  const cards = [
    { id: 'g-ca-mois', html: `
      <div class="stats-card-label">💰 CA du mois</div>
      <div class="stats-card-value">${_formatEuro(caMois)}</div>
      <div class="stats-card-meta">${pctMois.toFixed(1)}% du CA mois total</div>
    ` },
    { id: 'g-ca-annee', html: `
      <div class="stats-card-label">📅 CA de l'année</div>
      <div class="stats-card-value">${_formatEuro(caAnnee)}</div>
    ` },
    { id: 'g-ca-total', html: `
      <div class="stats-card-label">📊 CA total</div>
      <div class="stats-card-value">${_formatEuro(caTotal)}</div>
    ` },
    { id: 'g-nb-mois', html: `
      <div class="stats-card-label">🧮 Prestations mois</div>
      <div class="stats-card-value">${nbMois}</div>
      <div class="stats-card-meta">Panier moyen ${_formatEuro(panierMois)}</div>
    ` },
    { id: 'g-nb-annee', html: `
      <div class="stats-card-label">🧮 Prestations année</div>
      <div class="stats-card-value">${nbAnnee}</div>
    ` },
    { id: 'g-nb-total', html: `
      <div class="stats-card-label">🧮 Prestations total</div>
      <div class="stats-card-value">${nbTotal}</div>
      <div class="stats-card-meta">Panier moyen ${_formatEuro(panierTotal)}</div>
    ` }
  ];
  if (objectif > 0) {
    cards.push({ id: 'g-objectif', extraClass: pctObjectif >= 100 ? 'stats-card-success' : (pctObjectif >= 60 ? '' : 'stats-card-warning'), html: `
      <div class="stats-card-label">🎯 Objectif mensuel</div>
      <div class="stats-card-value">${pctObjectif.toFixed(0)}%</div>
      <div class="stats-card-meta">${_formatEuro(caMois)} / ${_formatEuro(objectif)}</div>
    ` });
  }
  if (coutProduitTotal > 0) {
    cards.push({ id: 'g-couts-produits', html: `
      <div class="stats-card-label">🧴 Coûts produits (mois)</div>
      <div class="stats-card-value">${_formatEuro(coutProduitTotal)}</div>
      <div class="stats-card-meta">Marge nette estimée ${_formatEuro(caMois - coutProduitTotal)}</div>
    ` });
  }

  // Layout partage entre tous les onglets groupe (meme structure de cards)
  return _renderStatsRowsLayout('groupe', cards);
}

function generateCustomizableDashboard(kpis) {
  const container = document.querySelector('.dashboard-kpis');
  if (!container) return;
  
  // Construire le HTML avec header de contrôle
  let dashboardHTML = `
    <div class="dashboard-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
      <h2 style="margin: 0;">Tableau de bord</h2>
      <div class="dashboard-controls">
        <button id="customize-btn" class="btn-secondary" onclick="toggleCustomizeMode()" style="margin-right: 0.5rem;">
          ${dashboardCustomMode ? '❌ Annuler' : '✏️ Personnaliser'}
        </button>
        <button id="save-dashboard-btn" class="btn-primary" onclick="saveDashboardConfig()" style="display: ${dashboardCustomMode ? 'inline-block' : 'none'};">
          💾 Enregistrer
        </button>
      </div>
    </div>
    ${dashboardCustomMode ? `
      <div class="dashboard-help" style="background: #e3f2fd; padding: 1rem; border-radius: 8px; margin-bottom: 1rem; border-left: 4px solid #2196f3;">
        <strong>💡 Mode personnalisation activé :</strong><br>
        • Glissez-déposez les cartes pour les réorganiser<br>
        • Cliquez sur l'œil pour masquer/afficher une carte<br>
        • Cliquez "Enregistrer" pour sauvegarder vos modifications
      </div>
    ` : ''}
    <div id="dashboard-grid" class="kpis-grid ${dashboardCustomMode ? 'customize-mode' : ''}">
  `;
  
  // Trier les KPIs selon leur position
  const sortedKpis = [...currentDashboardConfig].sort((a, b) => a.position - b.position);
  
  // Générer les cartes KPI (seulement les visibles)
  sortedKpis.forEach(kpiConfig => {
  // En mode normal : afficher seulement les KPIs visibles
  // En mode personnalisation : afficher tous les KPIs
  if (!dashboardCustomMode && !kpiConfig.visible) {
    return; // Ne pas afficher les KPIs masqués en mode normal
  }
  
  const value = getKpiValue(kpis, kpiConfig.id, kpiConfig.type);
  const isVisible = kpiConfig.visible;
  
  dashboardHTML += `
    <div class="kpi-card ${dashboardCustomMode ? 'draggable' : ''} ${!isVisible ? 'hidden-kpi' : ''}" 
         data-kpi-id="${kpiConfig.id}"
         draggable="${dashboardCustomMode ? 'true' : 'false'}"
         ${dashboardCustomMode ? `
           ondragstart="handleDragStart(event)" 
           ondragover="handleDragOver(event)" 
           ondrop="handleDrop(event)"
           ondragend="handleDragEnd(event)"
         ` : ''}>
      ${dashboardCustomMode ? `
        <div class="kpi-controls">
          <button class="visibility-toggle" onclick="toggleKpiVisibility('${kpiConfig.id}')" title="${isVisible ? 'Masquer' : 'Afficher'}">
            ${isVisible ? '👁️' : '👁️‍🗨️'}
          </button>
          <div class="drag-handle" title="Glisser pour déplacer">⋮⋮</div>
        </div>
      ` : ''}
      <div class="kpi-content">
        <div class="kpi-label">${kpiConfig.label}</div>
        <div class="kpi-value" id="${kpiConfig.id}">${value}</div>
      </div>
    </div>
  `;
});
  
  dashboardHTML += '</div>';
  container.innerHTML = dashboardHTML;
}

// ===== PAIEMENTS À VENIR - INTERACTION =====
function addPaiementsAVenirInteraction() {
  // Ajouter l'interaction au clic sur le KPI Paiements à venir
  const paiementsKpi = document.querySelector('[data-kpi-id="kpi-paiements-avenir"]');
  if (paiementsKpi) {
    paiementsKpi.style.cursor = 'pointer';
    paiementsKpi.title = 'Cliquez pour voir le détail des paiements à venir';
    
    paiementsKpi.addEventListener('click', showPaiementsAVenirDetails);
  
  }
}

function showPaiementsAVenirDetails() {
  const appData = DataManager.getAppData();
  
  // Récupérer les RDV confirmés non transformés
  const rdvConfirmes = appData.rdv.filter(rdv => {
    return rdv.statut === 'confirmé' && !rdv.transformeEnPrestation;
  }).sort((a, b) => new Date(`${a.date}T${a.heure}`) - new Date(`${b.date}T${b.heure}`));
  
  if (rdvConfirmes.length === 0) {
    ModalManager.showModal('rdv-modal', `
      <h3>💰 Paiements à venir</h3>
      <div style="text-align: center; padding: 2rem; color: var(--text-light);">
        <div style="font-size: 3rem; margin-bottom: 1rem;">📋</div>
        <p>Aucun paiement en attente</p>
        <small>Tous vos RDV confirmés ont été transformés en prestations !</small>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-secondary" onclick="closeModal()">Fermer</button>
      </div>
    `);
    return;
  }
  
  let totalPaiements = 0;
  
  const rdvHtml = rdvConfirmes.map(rdv => {
    const client = appData.clients.find(c => c.id === rdv.clientId);
    // Utiliser le helper pour HeadSpa
    const clientNom = getDisplayNameForRdvOrPrestation(rdv, client);
    const prixEstime = Calculations.estimerPrixRdv(rdv);
    totalPaiements += prixEstime;
    
    const rdvDate = new Date(`${rdv.date}T${rdv.heure}`);
    const isToday = rdv.date === ReglesEcrans.jourLocal(new Date()); // v1.2.0.0 : jour local, pas UTC
    const isPast = rdvDate < new Date();
    
    const statusIcon = isPast ? '⏰' : isToday ? '🎯' : '📅';
    const statusText = isPast ? 'Massage effectué - À transformer' : '';
    
    return `
      <div style="
        padding: 1.25rem; 
        margin: 0.75rem 0; 
        border-radius: 12px; 
        cursor: pointer; 
        transition: all 0.3s ease; 
        border: 1px solid #e9ecef; 
        background: #fff;
        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
      " 
      onclick="FormManager.showRdvDetails('${rdv.id}')"
      class="hover-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="flex: 1;">
            <div style="font-weight: 600; color: var(--text-dark); font-size: 1rem; margin-bottom: 0.25rem; display: flex; align-items: center; gap: 0.5rem;">
              ${statusIcon} ${DataManager.formatDate(rdv.date)} à ${rdv.heure}
            </div>
            <div style="color: var(--text-light); font-size: 0.9rem; margin-bottom: 0.25rem;">
              ${clientNom} • ${DataManager.getDisplayNameForType(rdv.soinId || rdv.type)} (${rdv.duree || 60}min)
            </div>
            ${statusText ? `<div style="color: #856404; font-weight: 600; font-size: 0.8rem; background: #fff3cd; padding: 0.25rem 0.5rem; border-radius: 6px; display: inline-block; margin-top: 0.25rem;">⚠️ ${statusText}</div>` : ''}
          </div>
          <div style="text-align: right; min-width: 100px;">
            <div style="font-size: 1.3rem; font-weight: 700; color: #f39c12; margin-bottom: 0.25rem;">
              ${prixEstime.toFixed(2)} €
            </div>
            <div style="color: var(--text-light); font-size: 0.8rem; font-style: italic;">estimé</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
  
  const modalHTML = `
    <div style="background: var(--white); border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,0.15); max-width: 650px; width: 95%; max-height: 85vh; overflow: hidden; border: 1px solid #e9ecef;">
      
      <div style="padding: 2rem 2rem 1rem 2rem; border-bottom: 1px solid #f0f0f0;">
        <h3 style="margin: 0 0 1.5rem 0; font-size: 1.4rem; font-weight: 600; color: var(--text-dark); display: flex; align-items: center; gap: 0.5rem;">
          💰 Paiements à venir
        </h3>
        
        <div style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); padding: 1.5rem; border-radius: 12px; text-align: center; border: 1px solid #dee2e6;">
          <div style="font-size: 2rem; font-weight: 700; margin-bottom: 0.5rem; color: #f39c12;">
            ${totalPaiements.toFixed(2)} €
          </div>
          <div style="color: var(--text-light); font-size: 0.95rem; font-weight: 500;">
            Total estimé • ${rdvConfirmes.length} RDV confirmé${rdvConfirmes.length > 1 ? 's' : ''} en attente
          </div>
        </div>
      </div>
      
      <div style="padding: 1.5rem 2rem; max-height: 400px; overflow-y: auto;">
        ${rdvHtml}
        
        <div style="margin-top: 1.5rem; padding: 1.25rem; background: #f8fdf8; border-radius: 12px; border-left: 4px solid #28a745; border: 1px solid #d4edda;">
          <div style="display: flex; align-items: flex-start; gap: 0.75rem;">
            <span style="font-size: 1.2rem;">💡</span>
            <div>
              <strong style="color: #155724; font-weight: 600;">Conseil :</strong>
              <span style="color: #155724; line-height: 1.5;"> Transformez vos RDV effectués en prestations pour encaisser les paiements et mettre à jour vos statistiques.</span>
            </div>
          </div>
        </div>
      </div>
      
      <div style="padding: 1.5rem 2rem; background: #f8f9fa; border-top: 1px solid #e9ecef; display: flex; justify-content: space-between; gap: 1rem;">
        <button class="btn-secondary" onclick="closeModal()" style="background: #6c757d; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 8px; transition: all 0.3s ease;">Fermer</button>
        <button class="btn-primary" onclick="closeModal(); ViewManager.showTab('calendrier')" style="background: linear-gradient(135deg, var(--beige-dore) 0%, #c2956a 100%); border: none; padding: 0.75rem 1.5rem; border-radius: 8px; font-weight: 600; color: white;">📅 Voir le calendrier</button>
      </div>
    </div>
  `;
  
  ModalManager.showModal('rdv-modal', modalHTML);
}

// ===== DRAG & DROP FONCTIONS =====
function handleDragStart(e) {
  // Toujours cibler la .kpi-card, même si le drag commence sur un enfant
  draggedElement = e.target.closest('.kpi-card') || e.target;
  draggedElement.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/html', draggedElement.outerHTML);
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  
  const target = e.target.closest('.kpi-card');
  if (target && target !== draggedElement) {
    // Retirer l'ancienne classe
    document.querySelectorAll('.kpi-card').forEach(card => {
      card.classList.remove('drag-over');
    });
    
    // Ajouter la nouvelle classe
    target.classList.add('drag-over');
    dragOverElement = target;
  }
}

function handleDrop(e) {
  e.preventDefault();
  
  const target = e.target.closest('.kpi-card');
  if (target && target !== draggedElement && draggedElement) {
    const draggedId = draggedElement.dataset.kpiId;
    const targetId = target.dataset.kpiId;
    
    // Réorganiser la configuration
    reorderKpis(draggedId, targetId);
    
    // Rafraîchir l'affichage
    updateDashboard();
    
    // Notification visuelle
    showDashboardNotification('📋 Position mise à jour !');
  }
}

function handleDragEnd(e) {
  // Nettoyer les classes visuelles
  document.querySelectorAll('.kpi-card').forEach(card => {
    card.classList.remove('dragging', 'drag-over');
  });
  
  draggedElement = null;
  dragOverElement = null;
}

function reorderKpis(draggedId, targetId) {
  const draggedIndex = currentDashboardConfig.findIndex(kpi => kpi.id === draggedId);
  const targetIndex = currentDashboardConfig.findIndex(kpi => kpi.id === targetId);
  
  if (draggedIndex === -1 || targetIndex === -1) return;
  
  // Échange de positions au lieu d'insertion
  // Sauvegarder les positions actuelles
  const draggedPosition = currentDashboardConfig[draggedIndex].position;
  const targetPosition = currentDashboardConfig[targetIndex].position;
  
  // Échanger les positions
  currentDashboardConfig[draggedIndex].position = targetPosition;
  currentDashboardConfig[targetIndex].position = draggedPosition;
  
  // Trier le tableau selon les nouvelles positions
  currentDashboardConfig.sort((a, b) => a.position - b.position);
}

function toggleKpiVisibility(kpiId) {
  const kpi = currentDashboardConfig.find(k => k.id === kpiId);
  if (kpi) {
    kpi.visible = !kpi.visible;
    updateDashboard();
    
    const status = kpi.visible ? 'affiché' : 'masqué';
    showDashboardNotification(`👁️ KPI ${status} !`);
  }
}

function resetDashboardConfig() {
  if (confirm('Êtes-vous sûr de vouloir remettre le dashboard par défaut ?')) {
    currentDashboardConfig = [...DEFAULT_DASHBOARD_CONFIG];
    updateDashboard();
    showDashboardNotification('🔄 Dashboard remis par défaut !');
  }
}

function showDashboardNotification(message) {
  // Créer la notification
  const notification = document.createElement('div');
  notification.className = 'dashboard-notification';
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    background: var(--beige-dore);
    color: white;
    padding: 1rem 1.5rem;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    z-index: 1000;
    font-weight: 600;
    transform: translateX(300px);
    transition: transform 0.3s ease;
  `;
  
  document.body.appendChild(notification);
  
  // Animation d'entrée
  setTimeout(() => {
    notification.style.transform = 'translateX(0)';
  }, 100);
  
  // Animation de sortie et suppression
  setTimeout(() => {
    notification.style.transform = 'translateX(300px)';
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }, 2500);
}

// ✅ MODIFICATION getKpiValue() dans view-manager.js

// ===== 🔧 CORRECTION getKpiValue() dans view-manager.js =====

// Dans votre view-manager.js, remplacez la fonction getKpiValue() (ligne ~239) par :

function getKpiValue(kpis, kpiId, type) {
  const mapping = {
    'kpi-revenus': kpis.revenus,
    'kpi-revenus-massage-mois': kpis.revenusMassageMois || 0,
    'kpi-revenus-headspa-mois': kpis.revenusHeadSpaMois || 0,
    'kpi-tips': kpis.tips,
    'kpi-couts': kpis.couts,
    'kpi-marge': kpis.marge,
    'kpi-taux': kpis.tauxMarge,
    'kpi-paiements-avenir': kpis.paiementsAVenir,
    'kpi-bons-non-utilises': kpis.bonsNonUtilises || 0,
    'kpi-massages-avenir': kpis.massagesAVenir,
    'kpi-massages-realises': kpis.nbMassagesAnnee || 0,
    'kpi-massages-realises-mois': kpis.nbMassagesMois || 0,
    'kpi-nb-headspa-mois': kpis.nbHeadSpaMois || 0,
    'kpi-nb-headspa-annee': kpis.nbHeadSpaAnnee || 0,
    'kpi-massages-annules': kpis.massagesAnnules,
    'kpi-client-mois': kpis.clientDuMois,
    'kpi-revenus-annee': kpis.revenusAnnee || 0,
    'kpi-revenus-total': kpis.revenusTotal,
    'kpi-revenus-massage-total': kpis.revenusMassageTotal || 0,
    'kpi-revenus-headspa-total': kpis.revenusHeadSpaTotal || 0,
    'kpi-nb-massages-total': kpis.nbMassagesTotal || 0,
    'kpi-nb-headspa-total': kpis.nbHeadSpaTotal || 0,
    'kpi-tips-total': kpis.tipsTotal,
    'kpi-couts-total': kpis.coutsTotal,
    // Google Ads mappings
    'kpi-google-ads-roi': kpis.googleAdsROI || 0,
    'kpi-google-ads-cost': kpis.googleAdsCost || 0,
    'kpi-google-ads-revenue': kpis.googleAdsRevenue || 0,
    'kpi-google-ads-clients': kpis.googleAdsClientsCount || 0
  };
  
  const value = mapping[kpiId];
  
  // ✅ CORRECTION : Vérifier si la valeur existe avant de l'utiliser
  if (value === undefined || value === null) {
    console.warn(`⚠️ KPI ${kpiId} introuvable dans les données:`, kpis);
    return type === 'currency' ? '0.00 €' : 
           type === 'percentage' ? '0.0 %' : 
           type === 'text' ? 'N/A' : '0';
  }
  
  switch(type) {
    case 'currency':
      // ✅ NOUVEAU : Ajouter la date de màj pour le KPI "Coûts du mois"
      if (kpiId === 'kpi-couts' && kpis.googleAdsLastUpdate) {
        const lastUpdate = new Date(kpis.googleAdsLastUpdate);
        const now = new Date();
        const hoursSince = (now - lastUpdate) / (1000 * 60 * 60);
        
        let timeText = '';
        if (hoursSince < 1) {
          timeText = `il y a ${Math.round(hoursSince * 60)}min`;
        } else if (hoursSince < 24) {
          timeText = `il y a ${Math.round(hoursSince)}h`;
        } else {
          const daysSince = Math.floor(hoursSince / 24);
          timeText = `il y a ${daysSince}j`;
        }
        
        return `
          <div style="display: flex; flex-direction: column; align-items: center;">
            <div class="kpi-value-main" style="font-weight: 700; line-height: 1;">
              ${value.toFixed(2)} &euro;
            </div>
            <div style="font-size: 0.65rem; color: #6c757d; margin-top: 2px;">
              Maj: ${timeText}
            </div>
          </div>
        `;
      }
      return `${value.toFixed(2)} €`;
    case 'percentage':
      // ✅ TRAITEMENT SPÉCIAL POUR LE ROI GOOGLE ADS
      if (kpiId === 'kpi-google-ads-roi') {
        const cost = kpis.googleAdsCost || 0;
        const revenue = kpis.googleAdsRevenue || 0;
        const margin = revenue - cost;
        const color = value >= 0 ? '#28a745' : '#dc3545';
        
        return `
          <div style="display: flex; flex-direction: column; align-items: center;">
            <div style="font-size: 1.5rem; font-weight: 700; color: ${color}; line-height: 1;">
              ${margin >= 0 ? '+' : ''}${margin.toFixed(0)} €
            </div>
            <div style="font-size: 0.8rem; color: ${color}; font-weight: 500; margin-top: 2px;">
              (${value >= 0 ? '+' : ''}${value.toFixed(1)}%)
            </div>
          </div>
        `;
      }
      return `${value.toFixed(1)} %`;
    case 'number':
      return value.toString();
    case 'text':
      return value || 'Aucun';
    default:
      return value.toString();
  }
}

function loadDashboardConfig() {
  const savedConfig = DataManager.loadDashboardLayoutFromCore();
  if (savedConfig && savedConfig.length > 0) {
    // Mapping des KPIs par défaut par ID (source de vérité pour labels/types)
    const defaultKpisMap = {};
    DEFAULT_DASHBOARD_CONFIG.forEach(kpi => {
      defaultKpisMap[kpi.id] = kpi;
    });

    const mergedConfig = [];

    // Garder les KPIs sauvegardés qui existent encore dans DEFAULT, avec labels à jour
    savedConfig.forEach(savedKpi => {
      if (defaultKpisMap[savedKpi.id]) {
        mergedConfig.push({
          ...savedKpi,
          label: defaultKpisMap[savedKpi.id].label,  // Toujours synchroniser le label
          type: defaultKpisMap[savedKpi.id].type      // Et le type
        });
      }
      // Les KPIs supprimés de DEFAULT sont ignorés (ex: kpi-nb-massages-mois)
    });

    // Ajouter les nouveaux KPIs qui n'existaient pas dans la sauvegarde
    const savedIds = new Set(savedConfig.map(k => k.id));
    DEFAULT_DASHBOARD_CONFIG.forEach(defaultKpi => {
      if (!savedIds.has(defaultKpi.id)) {
        mergedConfig.push({ ...defaultKpi });
      }
    });

    // Renormaliser les positions (0, 1, 2, ...) pour éviter les trous et doublons
    mergedConfig.sort((a, b) => a.position - b.position);
    mergedConfig.forEach((kpi, index) => {
      kpi.position = index;
    });

    currentDashboardConfig = mergedConfig;
  } else {
    currentDashboardConfig = [...DEFAULT_DASHBOARD_CONFIG];
  }
}

function toggleCustomizeMode() {
  dashboardCustomMode = !dashboardCustomMode;
  updateDashboard();
  
  if (dashboardCustomMode) {
    showDashboardNotification('✏️ Mode personnalisation activé !');
  }
}

function saveDashboardConfig() {
  DataManager.saveDashboardLayoutToCore(currentDashboardConfig);
  DataManager.saveData();
  dashboardCustomMode = false;
  updateDashboard();
  showDashboardNotification('💾 Configuration sauvegardée !');
}

function updateProchainsRdvDisplay() {
  const rdvFuturs = DataManager.getProchainsRdv();
  const container = document.getElementById('prochains-rdv');
  
  // Filtrer les RDV annulés pour l'affichage des prochains RDV
  const rdvFutursActifs = rdvFuturs.filter(rdv => rdv.statut !== 'annulé');
  
  if (rdvFutursActifs.length === 0) {
    container.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-light);">Aucun rendez-vous programmé</div>';
    return;
  }
  
  container.innerHTML = rdvFutursActifs.map(rdv => {
    const appData = DataManager.getAppData();
    const client = appData.clients.find(c => c.id === rdv.clientId);
    // Utiliser le helper pour HeadSpa
    const clientNom = getDisplayNameForRdvOrPrestation(rdv, client);

    return `
      <div class="rdv-item" onclick="FormManager.showRdvDetails('${rdv.id}')">
        <div class="rdv-date">${DataManager.formatDate(rdv.date)} à ${rdv.heure}</div>
        <div class="rdv-client">${clientNom}</div>
        <div class="rdv-type">${DataManager.getDisplayNameForType(rdv.soinId || rdv.type)} ${rdv.duree ? `(${rdv.duree}min)` : ''}</div>
        <div class="rdv-statut ${rdv.statut.replace(/\s+/g, '-')}">${rdv.statut}</div>
      </div>
    `;
  }).join('');
}

// ===== v1.2.0.0 : ENCART « RELANCES À PRÉVOIR » DU TABLEAU DE BORD =====
// Les clientes dont la relance est « à agir » (dépassée ou bientôt) : meme regle que l'onglet
// Relances (DataManager.getRelancesAAgir), la plus en retard d'abord. Une ligne ouvre la
// fiche (qui montre le suivi) ; « Voir les relances » ouvre l'onglet sur le bon groupe.
const RELANCES_A_PREVOIR_MAX = 5;

function renderRelancesAPrevoir() {
  const hote = document.getElementById('relances-a-prevoir');
  if (!hote || typeof DataManager.getRelancesAAgir !== 'function') return;
  const echap = t => String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const aAgir = DataManager.getRelancesAAgir().filter(x => DataManager.getClientById(x.relance.clientId));
  const lignes = aAgir.slice(0, RELANCES_A_PREVOIR_MAX).map(({ relance, statut, date }) => {
    const client = DataManager.getClientById(relance.clientId);
    return `
      <div class="rdv-item" onclick="ClientServices.showClientDetails('${relance.clientId}')">
        <div class="rdv-date" style="color: ${statut.couleur};">${statut.icone} ${statut.label}${date ? ' · ' + DataManager.formatDate(date) : ''}</div>
        <div class="rdv-client">${echap(`${client.prenom || ''} ${client.nom || ''}`.trim())}</div>
        <div class="rdv-type">${echap(relance.groupe)}${relance.precisions ? ' · ' + echap(relance.precisions) : ''}</div>
      </div>`;
  }).join('');

  const reste = aAgir.length - RELANCES_A_PREVOIR_MAX;
  // Le groupe de la plus en retard, ecrit dans un onclick : chaine JS, puis attribut HTML
  const groupe = aAgir.length ? aAgir[0].relance.groupe : '';
  const groupeJs = echap(groupe.replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  hote.innerHTML = `
    <h2>Relances à prévoir</h2>
    <div class="rdv-list">
      ${lignes || '<div class="relances-prevoir-vide">Aucune relance à prévoir pour le moment.</div>'}
      <button type="button" class="relances-prevoir-lien" onclick="ViewManager.ouvrirOngletRelances('${groupeJs}')">
        ${reste > 0 ? `Voir les relances (+ ${reste})` : 'Voir les relances'} →
      </button>
    </div>`;
}

// Ouvre l'onglet Relances (sur un groupe s'il est donne) comme un appui sur la navigation :
// onglet actif surligne, menu mobile compris.
function ouvrirOngletRelances(groupe) {
  if (groupe) relanceGroupeActif = groupe;
  const onglet = document.querySelector('.app-nav .nav-tab[onclick*="\'relances\'"]');
  if (onglet) onglet.click(); else window.showTab('relances');
  window.scrollTo(0, 0);
}

// ===== CALENDRIER - AFFICHAGE AVEC PRESTATIONS UNIFORMISÉES =====
function updateCalendar() {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  
  // Mise à jour du titre
  document.getElementById('current-month-year').textContent = 
    currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  
  // Génération du calendrier
  const calendarData = Calculations.getCalendarData(year, month);
  
  // v1.1.3.0 : jours fermes (picto ⚙ du calendrier). Seulement colores : un RDV reste possible.
  const reglagesCal = window.CalendrierReglages ? CalendrierReglages.reglages() : null;
  const fermeLeJour = j => (reglagesCal ? CalendrierReglages.fermetureDu(reglagesCal, j) : null);

  let calendarHTML = `
    <div class="calendar-header-row">
      ${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((nom, i) =>
        `<div class="calendar-header-cell${reglagesCal && reglagesCal.joursFermes.includes(i + 1) ? ' entete-ferme' : ''}"><span>${nom}</span></div>`).join('')}
    </div>
    <div class="calendar-body">
  `;
  
  // Jours du mois précédent
  for (let i = calendarData.firstDayWeek - 1; i > 0; i--) {
    const day = calendarData.prevMonth.getDate() - i + 1;
    calendarHTML += `<div class="calendar-day other-month">${day}</div>`;
  }
  
  // Jours du mois courant
  for (let day = 1; day <= calendarData.daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const rdvDuJour = DataManager.getRdvForDate(dateStr);
    const prestationsDuJour = DataManager.getPrestationsForDate(dateStr);
    
    // Filtrer les prestations pour éviter les doublons avec les RDV
    // v1.2.0.0 : la prestation retrouve son RDV par rdvId (heure du RDV modifiee =
    // plus de doublon), sinon meme creneau (date + heure + client) comme avant.
    const prestationsDirectes = prestationsDuJour.filter(prestation =>
      !RdvPrestations.rdvDeLaPrestation(prestation, rdvDuJour)
    );
    
    // ✅ NOUVEAU : Vérifier si ce jour est coché "Institut"
    const isInstitut = DataManager.isJourInstitut(dateStr);
    
    const hasEvents = rdvDuJour.length > 0 || prestationsDirectes.length > 0;
    const isToday = dateStr === ReglesEcrans.jourLocal(new Date()); // v1.2.0.0 : jour local, pas UTC
    const fermeture = fermeLeJour(dateStr);
    
    // Construire le contenu du jour
    let dayContent = `<div class="calendar-day-number">${day}</div>`;
    
    // Ajouter les RDV
    dayContent += rdvDuJour.map(rdv => {
      const appData = DataManager.getAppData();
      const client = appData.clients.find(c => c.id === rdv.clientId);
      const clientNom = getDisplayNameForCalendar(rdv, client);
      const statutClass = rdv.statut.replace(/\s+/g, '-').toLowerCase();

      const cssClass = rdv.transformeEnPrestation ? 'prestation' : statutClass;
      const calendarColor = DataManager.getCalendarColorForSoin(rdv.soinId || rdv.type);
      const headspaClass = DataManager.isPartnershipSoin(rdv.soinId || rdv.type) ? 'headspa' : '';

      // Vérifier si le RDV a été transformé en prestation payée par bon cadeau
      // OU si le RDV est lié à un bon cadeau (planifié)
      let rdvIcon = '';
      if (rdv.transformeEnPrestation) {
        // v1.2.0.0 : rdvId n'existait pas encore : l'icone etait toujours ✓, meme reglee par carte
        const prestation = RdvPrestations.prestationsDuRdv(rdv, appData.prestations)[0];
        const isBonCadeau = prestation && (prestation.moyenPaiement === 'Bon cadeau' || prestation.bonCadeauId);
        rdvIcon = isBonCadeau ? ' 🎁' : ' ✓';
      } else if (rdv.bonCadeauId) {
        // RDV planifié avec bon cadeau
        rdvIcon = ' 🎁';
      }

      const colorStyle = calendarColor ? `style="background-color: ${calendarColor}; border-left-color: ${calendarColor};"` : '';
      return `
        <div class="calendar-rdv ${cssClass} ${headspaClass}" ${colorStyle} onclick="event.stopPropagation(); FormManager.showRdvDetails('${rdv.id}')">
          ${rdv.heure} - ${clientNom}
          ${rdv.duree ? ` (${rdv.duree}min)` : ''}
          ${rdvIcon}
        </div>
      `;
    }).join('');
    
    // Prestations directes avec même style que les RDV transformés
    dayContent += prestationsDirectes.map(prestation => {
      const appData = DataManager.getAppData();
      const client = appData.clients.find(c => c.id === prestation.clientId);
      const clientNom = getDisplayNameForCalendar(prestation, client);
      const isBonCadeau = prestation.moyenPaiement === 'Bon cadeau' || prestation.bonCadeauId;
      const calendarColorPresta = DataManager.getCalendarColorForSoin(prestation.soinId || prestation.type);
      const headspaClass = DataManager.isPartnershipSoin(prestation.soinId || prestation.type) ? 'headspa' : '';

      const colorStylePresta = calendarColorPresta ? `style="background-color: ${calendarColorPresta}; border-left-color: ${calendarColorPresta};"` : '';
      return `
        <div class="calendar-rdv prestation ${headspaClass}" ${colorStylePresta} onclick="event.stopPropagation(); FormManager.showPrestationDetails('${prestation.id}')">
          ${prestation.heure} - ${clientNom}
          ${prestation.duree ? ` (${prestation.duree}min)` : ''}
          ${isBonCadeau ? '🎁' : '✓'}
        </div>
      `;
    }).join('');
    
    // ✅ NOUVEAU : Badge Institut cliquable (sans checkbox) - VERSION COMPACTE
    dayContent += `
      <div class="institut-badge ${isInstitut ? 'actif' : ''}" 
           style="
             position: absolute;
             bottom: 2px;
             right: 2px;
             background: ${isInstitut ? '#d4a574' : '#f5f5f5'};
             color: ${isInstitut ? 'white' : '#999'};
             padding: 2px 4px;
             border-radius: 4px;
             font-size: 0.65rem;
             font-weight: 600;
             display: flex;
             align-items: center;
             gap: 2px;
             cursor: pointer;
             z-index: 10;
             transition: all 0.3s ease;
             border: 1px solid ${isInstitut ? '#c99456' : '#ddd'};
           "
           onclick="event.stopPropagation(); ViewManager.toggleJourInstitut('${dateStr}')">
        🏢${isInstitut ? ' +30€' : ''}
      </div>
    `;
    
    calendarHTML += `
      <div class="calendar-day ${hasEvents ? 'has-rdv' : ''} ${isInstitut ? 'jour-institut' : ''} ${isToday ? 'today' : ''} ${fermeture ? 'jour-ferme' : ''}" ${fermeture ? `title="${fermeture.libelle.replace(/"/g, '&quot;')}"` : ''} onclick="FormManager.selectCalendarDay('${dateStr}')">
        ${dayContent}
      </div>
    `;
  }
  
  // Jours du mois suivant
  const remainingCells = 42 - (calendarData.firstDayWeek - 1) - calendarData.daysInMonth;
  for (let day = 1; day <= remainingCells; day++) {
    calendarHTML += `<div class="calendar-day other-month">${day}</div>`;
  }
  
  calendarHTML += '</div>';

  const grille = document.getElementById('calendar-grid');
  grille.innerHTML = calendarHTML;
  if (reglagesCal) grille.setAttribute('style', CalendrierReglages.variablesGrille(reglagesCal));
}

// v1.1.0.0 : jour ramene au 1er avant setMonth. Le 31, setMonth(mois + 1)
// debordait (31 janvier -> 3 mars) et le calendrier sautait fevrier.
// Seuls l'annee et le mois de currentDate sont lus par updateCalendar.
function previousMonth() {
  currentDate.setDate(1);
  currentDate.setMonth(currentDate.getMonth() - 1);
  updateCalendar();
}

function nextMonth() {
  currentDate.setDate(1);
  currentDate.setMonth(currentDate.getMonth() + 1);
  updateCalendar();
}

// ===== PRESTATIONS TABLE AVEC BOUTON DUPLIQUER =====
function updatePrestationsTable() {
  const tbody = document.querySelector('#prestations-table tbody');
  const prestations = DataManager.getSortedPrestations();
  
  if (prestations.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 2rem;">Aucune prestation enregistrée</td></tr>';
    return;
  }
  
  tbody.innerHTML = prestations.map(prestation => {
    const appData = DataManager.getAppData();
    const client = appData.clients.find(c => c.id === prestation.clientId);
    // Utiliser le helper pour HeadSpa
    const clientNom = getDisplayNameForRdvOrPrestation(prestation, client);

    const prix = prestation.prix || 0;
    const tips = prestation.tips || 0;
    const fraisDeplacement = prestation.fraisDeplacement || 0;
    const isBonCadeau = prestation.moyenPaiement === 'Bon cadeau' || prestation.bonCadeauId;

    // Calcul de la marge avec tips inclus
    // Pour les bons cadeaux, on récupère le montant du bon pour calculer la vraie marge
    let margeEffective = prix + tips - fraisDeplacement;
    let montantBonCadeau = 0;

    if (isBonCadeau && prestation.bonCadeauId) {
      const bonCadeau = appData.bonsCadeaux?.find(b => b.id === prestation.bonCadeauId);
      if (bonCadeau) {
        // v1.5.0.0 : la valeur de CETTE seance, pas tout le bon : un bon « montant » vaut le prix (part du
        // bon + reste paye en plus), un abonnement sa part par seance, un bon d'un soin tout son montant
        const nature = bonCadeau.nature || 'soin';
        montantBonCadeau = nature === 'montant' ? Number(prestation.prix) || 0
          : nature === 'abonnement' ? (Number(bonCadeau.montant) || 0) / (Number(bonCadeau.seances) || 1)
          : bonCadeau.montant || 0;
        margeEffective = montantBonCadeau + tips - fraisDeplacement;
      }
    }

    const margeStyle = margeEffective >= 0 ? 'color: var(--beige-dore); font-weight: 600;' : 'color: #d63384; font-weight: 600;';

    // Affichage du prix avec tips et indication bon cadeau
    let prixDisplay = '';
    if (isBonCadeau) {
      if (montantBonCadeau > 0) {
        prixDisplay = `<span style="color: var(--beige-dore);">🎁 ${montantBonCadeau.toFixed(2)} €</span>`;
      } else {
        prixDisplay = `<span style="color: var(--beige-dore);">🎁 Offert</span>`;
      }
    } else {
      prixDisplay = `${prix.toFixed(2)} €`;
    }
    if (tips > 0) {
      prixDisplay += `<br><small style="color: #28a745; font-weight: 600;">+ ${tips.toFixed(2)} € tips</small>`;
    }

    // Affichage de la marge
    let margeDisplay = '';
    if (isBonCadeau) {
      margeDisplay = `<span title="Marge basée sur le montant du bon cadeau">${margeEffective.toFixed(2)} € 🎁</span>`;
    } else {
      margeDisplay = `${margeEffective.toFixed(2)} €`;
    }

    return `
      <tr>
        <td data-label="Date">${DataManager.formatDate(prestation.date)} ${prestation.heure}</td>
        <td data-label="Client">${clientNom}</td>
        <td data-label="Type">${DataManager.getDisplayNameForType(prestation.soinId || prestation.type)}</td>
        <td data-label="Duree">${prestation.duree || 60} min</td>
        <td data-label="Prix">${prixDisplay}</td>
        <td data-label="Frais route">${fraisDeplacement > 0 ? `${fraisDeplacement.toFixed(2)} €` : '-'}</td>
        <td data-label="Marge" style="${margeStyle}">${margeDisplay}</td>
        <td data-label="Notes">${prestation.notes || '-'}</td>
        <td data-label="Actions" style="min-width: 100px;">
          <div style="display: flex; flex-direction: column; gap: 0.25rem;">
            <button class="btn-secondary" onclick="FormManager.editPrestation('${prestation.id}')" style="padding: 0.3rem 0.6rem; font-size: 0.8rem; border-radius: 4px;">Editer</button>
            <button class="btn-secondary" onclick="duplicatePrestation('${prestation.id}')" style="padding: 0.3rem 0.6rem; font-size: 0.8rem; border-radius: 4px; background: var(--beige-dore); color: white; border: none; cursor: pointer;">Dupliquer</button>
            <button onclick="FormManager.deletePrestation('${prestation.id}')" style="padding: 0.3rem 0.6rem; font-size: 0.8rem; border-radius: 4px; background: #f8d7da; color: #721c24; border: none; cursor: pointer;">Suppr.</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ===== FONCTION DUPLIQUER PRESTATION =====
function duplicatePrestation(prestationId) {
  const appData = DataManager.getAppData();
  const prestation = appData.prestations.find(p => p.id === prestationId);
  if (!prestation) {
    alert('Prestation introuvable');
    return;
  }
  
  const client = appData.clients.find(c => c.id === prestation.clientId);
  
  // Calculer la nouvelle heure
  const [heures, minutes] = prestation.heure.split(':').map(Number);
  const totalMinutes = heures * 60 + minutes + (prestation.duree || 60);
  const newHeures = Math.floor(totalMinutes / 60);
  const newMinutes = totalMinutes % 60;
  const newHeure = newHeures < 24 ? 
    `${newHeures.toString().padStart(2, '0')}:${newMinutes.toString().padStart(2, '0')}` : 
    prestation.heure;
  
  if (newHeures >= 24) {
    alert('⏰ Attention : la prestation suivante dépasserait minuit. Ajustez l\'heure manuellement.');
  }
  
  // Ouvrir la modal avec les données dupliquées
  ModalManager.showAddPrestationModalWithData({
    ...prestation,
    clientNom: client ? `${client.prenom} ${client.nom}` : '',
    heure: newHeure,
    id: null,
    adresseMassage: '',
    distanceKm: 0,
    fraisDeplacement: 0
  });
}

// ===================================================================
// v1.0.9.4 : ANNUAIRE UNIFIE — liste unique + onglets d'entite
// Une seule entree (updateClientsDisplay -> renderAnnuaire) : recherche,
// filtres (ville/canal/prestation), tri et onglets passent tous par la.
// ===================================================================
let annuaireEntity = 'clients'; // 'clients' | 'prospects' | 'collaborateurs'

function setAnnuaireEntity(entity) {
  annuaireEntity = entity;
  ['clients', 'prospects', 'collaborateurs'].forEach(e => {
    const btn = document.getElementById('etab-' + e);
    if (btn) btn.classList.toggle('active', e === entity);
  });
  // Les filtres canal/prestation/ville ne concernent que les clients
  const clientOnly = document.getElementById('annu-client-filters');
  if (clientOnly) clientOnly.style.display = (entity === 'clients') ? '' : 'none';
  renderAnnuaire();
}

function _annuNorm(s) {
  return (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function _svgPhone() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
}

function _annuTelCell(tel) {
  if (!tel) return '<span class="annu-tel empty">—</span>';
  const clean = tel.replace(/[^0-9+]/g, '');
  return `<a class="annu-tel" href="tel:${clean}" onclick="event.stopPropagation();"><span class="annu-tel-ic">${_svgPhone()}</span>${tel}</a>`;
}

function _annuCanalLabel(canalId) {
  if (!canalId || canalId === 'non-renseigne') return '';
  return (ClientServices.getCanalInfo ? (ClientServices.getCanalInfo(canalId)?.label || canalId) : canalId);
}

function _annuHead(cols) {
  return `<thead><tr>${cols.map(c => `<th${c.right ? ' style="text-align:right;"' : ''}>${c.label}</th>`).join('')}</tr></thead>`;
}

function _annuClientRow(client, stats) {
  const pills = _annuGroupePills(stats.parGroupe);
  const fid = _annuFideliteChip(client.id);
  const sub = [_annuCanalLabel(client.canalAcquisition), client.ville].filter(Boolean).join(' · ');
  return `
    <tr>
      <td class="annu-cname-cell" onclick="ClientServices.showClientDetails('${client.id}')">
        <div class="annu-cname">${client.prenom || ''} ${client.nom || ''}</div>
        ${sub ? `<div class="annu-csub">${sub}</div>` : ''}
      </td>
      <td><div class="annu-presta-cell"><span class="annu-presta-total">${stats.totalMassages}</span>${pills ? `<div class="annu-pills">${pills}</div>` : ''}${fid}</div></td>
      <td>${_annuTelCell(client.telephone)}</td>
      <td class="annu-actions">
        <button class="annu-icon-btn" title="Consulter" onclick="ClientServices.showClientDetails('${client.id}')">${_svgAction('eye')}</button>
        <button class="annu-icon-btn" title="Éditer" onclick="FormManager.editClient('${client.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn del" title="Supprimer" onclick="FormManager.deleteClient('${client.id}')">${_svgAction('trash')}</button>
      </td>
    </tr>`;
}

function _annuProspectRow(prospect) {
  const sub = [_annuCanalLabel(prospect.canalAcquisition), prospect.ville].filter(Boolean).join(' · ');
  const statut = prospect.statut || 'Prospect';
  return `
    <tr>
      <td class="annu-cname-cell">
        <div class="annu-cname" style="cursor:default;">${prospect.prenom || ''} ${prospect.nom || ''}</div>
        ${sub ? `<div class="annu-csub">${sub}</div>` : ''}
      </td>
      <td><span class="annu-statut">${statut}</span></td>
      <td>${_annuTelCell(prospect.telephone)}</td>
      <td class="annu-actions">
        <button class="annu-icon-btn" title="Convertir en client" onclick="FormManager.convertToClient('${prospect.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn" title="Éditer" onclick="FormManager.editProspect('${prospect.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn del" title="Supprimer" onclick="FormManager.deleteProspect('${prospect.id}')">${_svgAction('trash')}</button>
      </td>
    </tr>`;
}

function _annuCollabRow(collab) {
  const sub = [collab.entreprise, collab.specialites].filter(Boolean).join(' · ');
  return `
    <tr>
      <td class="annu-cname-cell">
        <div class="annu-cname" style="cursor:default;">${collab.prenom || ''} ${collab.nom || ''}</div>
        ${sub ? `<div class="annu-csub">${sub}</div>` : ''}
      </td>
      <td><span class="annu-muted">${collab.email || '—'}</span></td>
      <td>${_annuTelCell(collab.telephone)}</td>
      <td class="annu-actions">
        <button class="annu-icon-btn" title="Éditer" onclick="FormManager.editCollaborateur('${collab.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn del" title="Supprimer" onclick="FormManager.deleteCollaborateur('${collab.id}')">${_svgAction('trash')}</button>
      </td>
    </tr>`;
}

function _annuEmpty(msg) {
  return `<div class="annu-empty">${msg}</div>`;
}

function _updateEntityCounts(app) {
  const set = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };
  set('etab-cnt-clients', (app.clients || []).length);
  set('etab-cnt-prospects', (app.prospects || []).length);
  set('etab-cnt-collaborateurs', (app.collaborateurs || []).length);
}

function renderAnnuaire() {
  const host = document.getElementById('annu-list-host');
  if (!host) return;
  loadAnnuaireViewPrefs();
  populateGroupeFilter();
  const app = DataManager.getAppData();
  _updateEntityCounts(app);

  const q = (document.getElementById('client-search')?.value || '').trim();
  const nq = _annuNorm(q);
  const canalFilter = document.getElementById('client-canal-filter')?.value || '';
  const resultCount = document.getElementById('search-results-count');

  let html = '';
  let count = 0;

  if (annuaireEntity === 'clients') {
    const base = applyVilleFilter(app.clients || []);
    const rows = [];
    base.forEach(client => {
      const prestationsClient = (app.prestations || []).filter(p => p.clientId === client.id);
      const rdvAnnules = (app.rdv || []).filter(r => r.clientId === client.id && r.statut === 'annulé').length;
      const totalMassages = prestationsClient.length;
      // v1.1.0.0 : regle Encaissements (prix + tips ; tips seuls si carte cadeau)
      const revenusTotal = prestationsClient.reduce((s, p) => s + Encaissements.encaissePrestation(p), 0);
      const parGroupe = {};
      prestationsClient.forEach(p => {
        const g = (DataManager.getGroupeForSoinId ? DataManager.getGroupeForSoinId(p.soinId || p.type) : null) || 'Autre';
        parGroupe[g] = (parGroupe[g] || 0) + 1;
      });
      if (!_matchGroupeFilter(parGroupe)) return;
      if (canalFilter && client.canalAcquisition !== canalFilter) return;
      const dernierMassage = prestationsClient.length > 0
        ? prestationsClient.slice().sort((a, b) => new Date(b.date) - new Date(a.date))[0].date : null;
      // Recherche
      if (nq) {
        const hay = _annuNorm([client.prenom, client.nom, client.societe, client.email, client.ville, (client.tags || []).join(' ')].join(' '));
        const tel = (client.telephone || '').replace(/[^0-9+]/g, '');
        if (!hay.includes(nq) && !(nq.replace(/[^0-9+]/g, '') && tel.includes(nq.replace(/[^0-9+]/g, '')))) return;
      }
      rows.push({ client, stats: { totalMassages, revenusTotal, rdvAnnules, dernierMassage, parGroupe } });
    });
    sortClients(rows);
    count = rows.length;
    html = rows.length === 0
      ? _annuEmpty(nq ? 'Aucun client ne correspond à la recherche' : 'Aucun client')
      : `<table class="annu-table">${_annuHead([{ label: 'Client' }, { label: 'Prestations' }, { label: 'Téléphone' }, { label: 'Actions', right: true }])}<tbody>${rows.map(r => _annuClientRow(r.client, r.stats)).join('')}</tbody></table>`;
  } else if (annuaireEntity === 'prospects') {
    let list = (app.prospects || []).slice();
    if (nq) list = list.filter(p => {
      const hay = _annuNorm([p.prenom, p.nom, p.societe, p.email, p.ville].join(' '));
      const tel = (p.telephone || '').replace(/[^0-9+]/g, '');
      return hay.includes(nq) || (nq.replace(/[^0-9+]/g, '') && tel.includes(nq.replace(/[^0-9+]/g, '')));
    });
    list.sort((a, b) => `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`));
    count = list.length;
    html = list.length === 0
      ? _annuEmpty(nq ? 'Aucun prospect ne correspond' : 'Aucun prospect enregistré')
      : `<table class="annu-table">${_annuHead([{ label: 'Prospect' }, { label: 'Statut' }, { label: 'Téléphone' }, { label: 'Actions', right: true }])}<tbody>${list.map(_annuProspectRow).join('')}</tbody></table>`;
  } else {
    let list = (app.collaborateurs || []).slice();
    if (nq) list = list.filter(c => {
      const hay = _annuNorm([c.prenom, c.nom, c.entreprise, c.specialites, c.email].join(' '));
      const tel = (c.telephone || '').replace(/[^0-9+]/g, '');
      return hay.includes(nq) || (nq.replace(/[^0-9+]/g, '') && tel.includes(nq.replace(/[^0-9+]/g, '')));
    });
    list.sort((a, b) => `${a.prenom} ${a.nom || ''}`.localeCompare(`${b.prenom} ${b.nom || ''}`));
    count = list.length;
    html = list.length === 0
      ? _annuEmpty(nq ? 'Aucun collaborateur ne correspond' : 'Aucun collaborateur enregistré')
      : `<table class="annu-table">${_annuHead([{ label: 'Collaborateur' }, { label: 'Email' }, { label: 'Téléphone' }, { label: 'Actions', right: true }])}<tbody>${list.map(_annuCollabRow).join('')}</tbody></table>`;
  }

  host.innerHTML = html;
  if (resultCount) {
    resultCount.textContent = nq ? `${count} résultat${count > 1 ? 's' : ''}` : '';
  }
}

// Entree unique (appelee partout apres mutation)
function updateClientsDisplay() {
  renderAnnuaire();
}

function updateClientsList() {
  const clientsFidelesContainer = document.getElementById('clients-fideles-list');
  const clientsContainer = document.getElementById('clients-list');
  const appData = DataManager.getAppData();

  // Charger les préférences si pas encore fait
  loadAnnuaireViewPrefs();

  // v1.0.9.2 : (re)remplir le dropdown filtre prestation
  populateGroupeFilter();

  // Appliquer la visibilité des sections
  const fidelesSection = clientsFidelesContainer?.closest('.clients-section');
  const nouveauxSection = clientsContainer?.closest('.clients-section');
  if (fidelesSection) fidelesSection.classList.toggle('hidden', !annuaireViewPrefs.showFideles);
  if (nouveauxSection) nouveauxSection.classList.toggle('hidden', !annuaireViewPrefs.showNouveaux);

  if (appData.clients.length === 0) {
    clientsFidelesContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun client fidèle</div>';
    clientsContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun nouveau client</div>';
    return;
  }

  // Appliquer le filtre par ville
  const clientsFiltres = applyVilleFilter(appData.clients);

  // Séparer les clients fidèles (2+ massages) des nouveaux clients (1 massage)
  const clientsFideles = [];
  const nouveauxClients = [];

  clientsFiltres.forEach(client => {
    const prestationsClient = appData.prestations.filter(p => p.clientId === client.id);
    const rdvAnnules = appData.rdv.filter(r => r.clientId === client.id && r.statut === 'annulé').length;
    const totalMassages = prestationsClient.length;
    // v1.1.0.0 : regle Encaissements (prix + tips ; tips seuls si carte cadeau)
    const revenusTotal = prestationsClient.reduce((sum, p) => sum + Encaissements.encaissePrestation(p), 0);

    // v1.0.9.2 : repartition des prestations par groupe (Massages, Epilation, HeadSpa...)
    const parGroupe = {};
    prestationsClient.forEach(p => {
      const g = (DataManager.getGroupeForSoinId ? DataManager.getGroupeForSoinId(p.soinId || p.type) : null) || 'Autre';
      parGroupe[g] = (parGroupe[g] || 0) + 1;
    });

    // v1.0.9.2 : filtre par groupe de prestation
    if (!_matchGroupeFilter(parGroupe)) return;

    // Date du dernier massage
    const dernierMassage = prestationsClient.length > 0
      ? prestationsClient.sort((a, b) => new Date(b.date) - new Date(a.date))[0].date
      : null;

    const stats = { totalMassages, revenusTotal, rdvAnnules, dernierMassage, parGroupe };

    if (totalMassages >= 2) {
      clientsFideles.push({ client, stats });
    } else {
      nouveauxClients.push({ client, stats });
    }
  });

  // Appliquer le tri selon les préférences
  sortClients(clientsFideles);
  sortClients(nouveauxClients);

  const isListView = annuaireViewPrefs.viewMode === 'list';

  // ===== AFFICHAGE CLIENTS FIDÈLES =====
  if (clientsFideles.length === 0) {
    clientsFidelesContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun client fidèle encore</div>';
  } else {
    if (isListView) {
      // Vue Liste / Tableau
      clientsFidelesContainer.innerHTML = `
        <table class="clients-table">
          <thead>
            <tr>${generateSortableTableHeaders()}</tr>
          </thead>
          <tbody>
            ${clientsFideles.map(({ client, stats }) => generateClientTableRow(client, stats, true)).join('')}
          </tbody>
        </table>
      `;
      clientsFidelesContainer.classList.remove('clients-grid');
    } else {
      // Vue Grille compacte
      clientsFidelesContainer.innerHTML = `
        <div class="clients-grid-view">
          ${clientsFideles.map(({ client, stats }) => generateCompactClientCard(client, stats, true)).join('')}
        </div>
      `;
      clientsFidelesContainer.classList.remove('clients-grid');
    }
  }

  // ===== AFFICHAGE NOUVEAUX CLIENTS =====
  if (nouveauxClients.length === 0) {
    clientsContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun nouveau client</div>';
  } else {
    if (isListView) {
      // Vue Liste / Tableau
      clientsContainer.innerHTML = `
        <table class="clients-table">
          <thead>
            <tr>${generateSortableTableHeaders()}</tr>
          </thead>
          <tbody>
            ${nouveauxClients.map(({ client, stats }) => generateClientTableRow(client, stats, false)).join('')}
          </tbody>
        </table>
      `;
      clientsContainer.classList.remove('clients-grid');
    } else {
      // Vue Grille compacte
      clientsContainer.innerHTML = `
        <div class="clients-grid-view">
          ${nouveauxClients.map(({ client, stats }) => generateCompactClientCard(client, stats, false)).join('')}
        </div>
      `;
      clientsContainer.classList.remove('clients-grid');
    }
  }
}

function updateProspectsList() {
  const container = document.getElementById('prospects-list');
  if (!container) return;

  const appData = DataManager.getAppData();

  // Appliquer la visibilité de la section
  const prospectsSection = container?.closest('.prospects-section');
  if (prospectsSection) {
    prospectsSection.classList.toggle('hidden', !annuaireViewPrefs.showProspects);
  }

  if (appData.prospects.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--text-light);">Aucun prospect enregistré</div>';
    return;
  }

  // Vue grille ou liste selon les préférences
  if (annuaireViewPrefs.viewMode === 'grid') {
    container.className = 'clients-grid-view';
    container.innerHTML = appData.prospects.map(prospect => generateCompactProspectCard(prospect)).join('');
  } else {
    // Vue liste/tableau
    container.className = 'clients-table-view';
    container.innerHTML = `
      <table class="clients-table">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Statut</th>
            <th>Téléphone</th>
            <th>Email</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${appData.prospects.map(prospect => `
            <tr>
              <td>
                <strong>${prospect.prenom} ${prospect.nom}</strong>
                ${prospect.societe ? `<br><small>🏢 ${prospect.societe}</small>` : ''}
              </td>
              <td><span class="badge badge-prospect">${prospect.statut || 'Prospect'}</span></td>
              <td>${prospect.telephone || '-'}</td>
              <td>${prospect.email || '-'}</td>
              <td>
                <div class="table-actions">
                  <button class="btn-primary btn-sm" onclick="FormManager.convertToClient('${prospect.id}')">→ Client</button>
                  <button class="btn-secondary btn-sm" onclick="FormManager.editProspect('${prospect.id}')">Éditer</button>
                  <button class="btn-danger btn-sm" onclick="FormManager.deleteProspect('${prospect.id}')">Suppr.</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }
}

function updateCollaborateursList() {
  const container = document.getElementById('collaborateurs-list');
  if (!container) return;

  const appData = DataManager.getAppData();

  // Appliquer la visibilité de la section
  const collabSection = container?.closest('.collaborateurs-section');
  if (collabSection) {
    collabSection.classList.toggle('hidden', !annuaireViewPrefs.showCollaborateurs);
  }

  if (!appData.collaborateurs || appData.collaborateurs.length === 0) {
    container.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--text-light);">Aucun collaborateur enregistré</div>';
    return;
  }

  const collaborateurs = DataManager.getSortedCollaborateurs();

  // Vue grille ou liste selon les préférences
  if (annuaireViewPrefs.viewMode === 'grid') {
    container.className = 'clients-grid-view';
    container.innerHTML = collaborateurs.map(collaborateur => generateCompactCollaborateurCard(collaborateur)).join('');
  } else {
    // Vue liste/tableau
    container.className = 'clients-table-view';
    container.innerHTML = `
      <table class="clients-table">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Spécialités</th>
            <th>Téléphone</th>
            <th>Email</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${collaborateurs.map(collaborateur => `
            <tr>
              <td>
                <strong>${collaborateur.prenom} ${collaborateur.nom || ''}</strong>
                ${collaborateur.entreprise ? `<br><small>🏢 ${collaborateur.entreprise}</small>` : ''}
              </td>
              <td>${collaborateur.specialites || '-'}</td>
              <td>${collaborateur.telephone || '-'}</td>
              <td>${collaborateur.email || '-'}</td>
              <td>
                <div class="table-actions">
                  <button class="btn-secondary btn-sm" onclick="FormManager.editCollaborateur('${collaborateur.id}')">Éditer</button>
                  <button class="btn-danger btn-sm" onclick="FormManager.deleteCollaborateur('${collaborateur.id}')">Suppr.</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // Ajouter la classe CSS pour la grille 2x2
  const clientsSections = document.querySelector('.clients-sections');
  if (clientsSections) {
    clientsSections.classList.add('with-collaborateurs');
  }
}

function generateFallbackTagsHTML(tags = []) {
  if (!tags || tags.length === 0) {
    return '<span style="color: #999; font-style: italic; font-size: 0.9rem;">Aucun tag</span>';
  }
  
  return tags.map(tag => {
    // Couleur par défaut pour les tags collaborateurs
    const color = getTagColor(tag);
    return `
      <span class="client-tag" style="background: ${color}; color: white; padding: 0.25rem 0.6rem; border-radius: 12px; font-size: 0.8rem; margin: 0.2rem 0.3rem 0.2rem 0; display: inline-block;">
        🏷️ ${tag}
      </span>
    `;
  }).join('');
}

function getTagColor(tag) {
  const tagLower = tag.toLowerCase();
  const colors = {
    'ostéopathe': '#2196f3',
    'ostéo': '#2196f3',
    'kinésithérapeute': '#4caf50',
    'kiné': '#4caf50',
    'réflexologue': '#9c27b0',
    'aromathérapeute': '#ff9800',
    'partenaire': '#f44336',
    'formateur': '#795548',
    'collaborateur': '#607d8b'
  };
  
  return colors[tagLower] || '#6c757d';
}

// ===== RECHERCHE CLIENTS AVEC SUPPRESSION =====
function displayFilteredClients(clientsFideles, nouveauxClients, prospects, collaborateurs) {
  const clientsFidelesContainer = document.getElementById('clients-fideles-list');
  const clientsContainer = document.getElementById('clients-list');
  const prospectsContainer = document.getElementById('prospects-list');
  const collaborateursContainer = document.getElementById('collaborateurs-list'); // ✅ NOUVEAU
  
  // Fonction helper pour générer le HTML d'un client
const generateClientHTML = (client, stats, isFidele = false) => {
  const borderStyle = isFidele ? 'border-left: 4px solid #d4a574;' : '';
  const cardClass = isFidele ? 'client-card client-fidele' : 'client-card';
  const badgeIcon = isFidele ? '⭐' : '';
  
  // ✅ NOUVEAU : Affichage du parrain
  const parrainInfo = client.parrain ? getParrainInfo(client.parrain) : null;
  const parrainDisplay = parrainInfo ? 
    `<div>🤝 <span style="color: #1976d2; cursor: pointer; text-decoration: underline;" onclick="showClientDetails('${parrainInfo.id}')" title="Cliquer pour voir la fiche du parrain">${parrainInfo.nom}</span></div>` : 
    '';
  
  return `
    <div class="${cardClass}" style="position: relative; ${borderStyle}">
      <div style="position: absolute; top: 0.5rem; right: 0.5rem; display: flex; gap: 0.25rem;">
        <div style="background: ${isFidele ? '#d4a574' : 'var(--beige-dore)'}; color: white; padding: 0.25rem 0.5rem; border-radius: 12px; font-size: 0.75rem; font-weight: 600;" title="Massages effectués">${badgeIcon} ${stats.totalMassages}</div>
        ${stats.rdvAnnules > 0 ? `<div style="background: #e74c3c; color: white; padding: 0.25rem 0.5rem; border-radius: 12px; font-size: 0.75rem; font-weight: 600;" title="RDV annulés">${stats.rdvAnnules}</div>` : ''}
      </div>
      <div class="client-header">
        <div class="client-name" onclick="showClientDetails('${client.id}')" style="cursor: pointer; color: var(--beige-dore);" title="Cliquer pour voir les détails">${client.prenom} ${client.nom}</div>
      </div>
      <div class="client-info">
        ${client.societe ? `<div><strong>🏢 ${client.societe}</strong></div>` : ''}
        ${client.telephone ? `<div>📞 ${client.telephone}</div>` : ''}
        ${client.email ? `<div>✉️ ${client.email}</div>` : ''}
        ${client.adresse ? `<div>📍 ${client.adresse}</div>` : ''}
        ${parrainDisplay}
        ${client.huiles ? `<div><strong>Huiles:</strong> ${client.huiles}</div>` : ''}
        ${client.allergies ? `<div><strong>Allergies:</strong> ${client.allergies}</div>` : ''}
        ${client.pression ? `<div><strong>Pression:</strong> ${client.pression}</div>` : ''}
        ${client.notes ? `<div><strong>Notes:</strong> ${client.notes}</div>` : ''}
      </div>
      <div class="client-actions">
        <button class="btn-primary" onclick="showClientDetails('${client.id}')">👁️ Consulter</button>
        <button class="btn-secondary" onclick="editClient('${client.id}')">Éditer</button>
        <button class="btn-danger" onclick="deleteClient('${client.id}')">Supprimer</button>
        <button class="btn-secondary" onclick="convertToProspect('${client.id}')">→ Prospect</button>
      </div>
    </div>
  `;
};
  
  // Afficher les clients fidèles filtrés
  if (clientsFideles.length === 0) {
    clientsFidelesContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun client fidèle trouvé</div>';
  } else {
    clientsFidelesContainer.innerHTML = clientsFideles.map(({ client, stats }) => 
      generateClientHTML(client, stats, true)
    ).join('');
  }
  
  // Afficher les nouveaux clients filtrés
  if (nouveauxClients.length === 0) {
    clientsContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun nouveau client trouvé</div>';
  } else {
    clientsContainer.innerHTML = nouveauxClients.map(({ client, stats }) => 
      generateClientHTML(client, stats, false)
    ).join('');
  }
  
  // Afficher les prospects filtrés
  if (prospects.length === 0) {
    prospectsContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun prospect trouvé</div>';
  } else {
    prospectsContainer.innerHTML = prospects.map(prospect => `
      <div class="client-card">
        <div class="client-header">
          <div class="client-name">${prospect.prenom} ${prospect.nom}</div>
          <div class="client-actions">
            <button class="btn-secondary" onclick="FormManager.editProspect('${prospect.id}')">Éditer</button>
            <button class="btn-danger" onclick="FormManager.deleteProspect('${prospect.id}')">Supprimer</button>
            <button class="btn-primary" onclick="FormManager.convertToClient('${prospect.id}')">→ Client</button>
          </div>
        </div>
        <div class="client-info">
          ${prospect.societe ? `<div><strong>🏢 ${prospect.societe}</strong></div>` : ''}
          ${prospect.telephone ? `<div>📞 ${prospect.telephone}</div>` : ''}
          ${prospect.email ? `<div>✉️ ${prospect.email}</div>` : ''}
          ${prospect.adresse ? `<div>📍 ${prospect.adresse}</div>` : ''}
          <div class="prospect-statut ${prospect.statut ? prospect.statut.replace(/\s+/g, '-') : ''}">${prospect.statut || 'Non défini'}</div>
          ${prospect.actions ? `<div><strong>Actions:</strong><br>${DataManager.formatActions(prospect.actions)}</div>` : ''}
          ${prospect.notes ? `<div><strong>Notes:</strong> ${prospect.notes}</div>` : ''}
        </div>
      </div>
    `).join('');
  }
  
  // ✅ COLLABORATEURS FILTRÉS AVEC SYSTÈME DE TAGS UNIFIÉ
  if (collaborateurs && collaborateurs.length === 0) {
    collaborateursContainer.innerHTML = '<div style="text-align: center; padding: 1rem; color: var(--text-light);">Aucun collaborateur trouvé</div>';
  } else if (collaborateurs) {
    collaborateursContainer.innerHTML = collaborateurs.map(collaborateur => {
      // ✅ UTILISATION DU SYSTÈME DE TAGS UNIFIÉ
      const tagsHtml = ClientServices.generateTagsHTML ? 
        ClientServices.generateTagsHTML(collaborateur.tags, true, collaborateur.id, 'collaborateur') : 
        generateFallbackTagsHTML(collaborateur.tags);
      
      return `
        <div class="client-card collaborateur-card" style="position: relative; border-left: 4px solid #2196f3;">
          <div style="position: absolute; top: 0.5rem; right: 0.5rem;">
            <div style="background: #2196f3; color: white; padding: 0.25rem 0.5rem; border-radius: 12px; font-size: 0.75rem; font-weight: 600;">🤝</div>
          </div>
          
          <div class="client-header">
            <div class="client-name" style="color: #2196f3; font-weight: 600;">${collaborateur.prenom} ${collaborateur.nom}</div>
            ${collaborateur.poste ? `<div style="font-size: 0.9rem; color: var(--text-light); font-style: italic;">${collaborateur.poste}</div>` : ''}
          </div>
          
          <div class="client-info">
            ${collaborateur.entreprise ? `<div><strong>🏢 ${collaborateur.entreprise}</strong></div>` : ''}
            ${collaborateur.specialites ? `<div><strong>💆‍♀️ Spécialités:</strong> ${collaborateur.specialites}</div>` : ''}
            ${collaborateur.telephone ? `<div>📞 ${collaborateur.telephone}</div>` : ''}
            ${collaborateur.email ? `<div>✉️ ${collaborateur.email}</div>` : ''}
            ${collaborateur.adresse ? `<div>📍 ${collaborateur.adresse}</div>` : ''}
            ${collaborateur.notes ? `<div><strong>Notes:</strong> ${collaborateur.notes}</div>` : ''}
            
            <div style="margin-top: 0.5rem;">
              <strong>🏷️ Tags:</strong><br>
              ${tagsHtml}
            </div>
          </div>
          
          <div class="client-actions">
            <button class="btn-secondary" onclick="FormManager.editCollaborateur('${collaborateur.id}')">✏️ Éditer</button>
            <button class="btn-danger" onclick="FormManager.deleteCollaborateur('${collaborateur.id}')">🗑️ Supprimer</button>
            <!-- ✅ PAS DE BOUTON APPELER POUR DESKTOP -->
          </div>
        </div>
      `;
    }).join('');
  }
}

// ===== DÉPENSES =====
// v1.2.0.0 : SEUL rendu de l'onglet. Il applique toujours les filtres affiches
// (filtrerDepensesAffichees, utils-services.js) : apres une modification, une suppression
// ou au retour sur l'onglet, la liste reste celle des filtres choisis.
function updateDepensesDisplay() {
  const toutes = DataManager.getSortedDepenses();
  const depenses = (typeof filtrerDepensesAffichees === 'function') ? filtrerDepensesAffichees(toutes) : toutes;
  const filtre = depenses.length !== toutes.length;
  updateDepensesResume(depenses);
  updateDepensesTable(depenses, filtre);

  const compteur = document.getElementById('depenses-results-count');
  if (compteur) {
    compteur.innerHTML = filtre
      ? `<span style="color: var(--beige-dore);">📊 ${depenses.length} résultat${depenses.length > 1 ? 's' : ''} trouvé${depenses.length > 1 ? 's' : ''}</span>`
      : '';
  }
}

function updateDepensesResume(depenses) {
  const container = document.getElementById('depenses-resume');

  const totalDepenses = depenses.reduce((sum, d) => sum + (d.montant || 0), 0);

  // Grouper par catégorie
  const parCategorie = {};
  depenses.forEach(dep => {
    const cat = dep.categorie || 'Autre';
    parCategorie[cat] = (parCategorie[cat] || 0) + (dep.montant || 0);
  });

  container.innerHTML = `
    <div class="resume-total">
      <strong>Total des dépenses: ${totalDepenses.toFixed(2)}€</strong>
    </div>
    <div class="resume-categories">
      ${Object.entries(parCategorie).map(([cat, montant]) =>
        `<div class="resume-item">${cat}: ${montant.toFixed(2)}€</div>`
      ).join('')}
    </div>
  `;
}

function updateDepensesTable(depenses, filtre) {
  const tbody = document.querySelector('#depenses-table tbody');

  if (depenses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem;">${filtre ? 'Aucune dépense trouvée' : 'Aucune dépense enregistrée'}</td></tr>`;
    return;
  }

  tbody.innerHTML = depenses.map(depense => {
    // Déterminer si c'est une dépense automatique
    const isAuto = depense.prestationId && depense.categorie === 'Transport';
    const rowClass = isAuto ? 'depense-auto' : '';

    // Générer le contenu des notes
    let notesContent = '-';
    if (isAuto && depense.prestationId) {
      // Pour les dépenses automatiques, créer un lien vers la prestation
      notesContent = `<span class="note-with-link" onclick="UtilsServices.showPrestationFromDepense('${depense.prestationId}')" title="Cliquer pour voir la prestation">🔗 Voir la prestation liée</span>`;
    } else if (depense.notes) {
      notesContent = depense.notes;
    }

    return `
      <tr class="${rowClass}">
        <td data-label="Date">${DataManager.formatDate(depense.date)}</td>
        <td data-label="Categorie">${depense.categorie || 'Autre'}</td>
        <td data-label="Description">${depense.description || '-'}</td>
        <td data-label="Fournisseur">${depense.fournisseur || '-'}</td>
        <td data-label="Montant">${(depense.montant || 0).toFixed(2)} &euro;</td>
        <td data-label="Notes">${notesContent}</td>
        <td data-label="Actions" style="min-width: 80px;">
          <div class="depenses-actions">
            <button class="btn-secondary" onclick="FormManager.editDepense('${depense.id}')">Editer</button>
            <button class="btn-danger" onclick="FormManager.deleteDepense('${depense.id}')">Suppr.</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ===== FILTRE PAR VILLE =====
let currentVilleFilter = 'Ajaccio'; // Par défaut Ajaccio

function filterByVille(ville) {
  currentVilleFilter = ville;
  // v1.0.9.5 : styling par classe (le look segmente est gere en CSS)
  document.querySelectorAll('.ville-filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ville === ville);
  });
  updateClientsDisplay();
}

function applyVilleFilter(clients) {
  if (currentVilleFilter === 'Tous') {
    return clients;
  }

  return clients.filter(client => client.ville === currentVilleFilter);
}

// ===== v1.0.9.2 : Filtre par groupe de prestation =====
let annuaireGroupeFilter = 'all';

function setAnnuaireGroupeFilter(value) {
  annuaireGroupeFilter = value || 'all';
  updateClientsDisplay();
}

// Renseigne le dropdown #client-groupe-filter (idempotent).
// v1.0.9.3 : on ne liste que les groupes REELLEMENT presents chez des clients.
// (ex: HeadSpa est un partenariat rattache au collaborateur Jenny, pas aux
//  clients d'Elise -> il n'apparait donc pas ici tant qu'aucun client n'en a.)
function populateGroupeFilter() {
  const sel = document.getElementById('client-groupe-filter');
  if (!sel) return;
  const app = DataManager.getAppData();
  const clientIds = new Set((app.clients || []).map(c => c.id));
  const present = new Set();
  (app.prestations || []).forEach(p => {
    if (!clientIds.has(p.clientId)) return;
    const g = (DataManager.getGroupeForSoinId ? DataManager.getGroupeForSoinId(p.soinId || p.type) : null) || 'Autre';
    present.add(g);
  });
  // Ordre : suivre getGroupesCategories, puis les extras eventuels (ex: "Autre")
  const ordered = (DataManager.getGroupesCategories ? DataManager.getGroupesCategories() : [])
    .map(x => x.nom).filter(n => present.has(n));
  present.forEach(n => { if (!ordered.includes(n)) ordered.push(n); });

  // Si le filtre courant ne correspond plus a un groupe present, on revient a "all"
  if (annuaireGroupeFilter !== 'all' && !present.has(annuaireGroupeFilter)) {
    annuaireGroupeFilter = 'all';
  }

  const wanted = ['all'].concat(ordered);
  const current = Array.from(sel.options).map(o => o.value);
  const same = current.length === wanted.length && current.every((v, i) => v === wanted[i]);
  if (!same) {
    sel.innerHTML = `<option value="all">Toutes prestations</option>` +
      ordered.map(g => `<option value="${g.replace(/"/g, '&quot;')}">${g}</option>`).join('');
  }
  sel.value = annuaireGroupeFilter;
}

// Un client passe le filtre s'il a au moins 1 prestation dans le groupe choisi.
function _matchGroupeFilter(parGroupe) {
  if (annuaireGroupeFilter === 'all') return true;
  return (parGroupe[annuaireGroupeFilter] || 0) > 0;
}

// GESTION DES JOURS INSTITUT
async function toggleJourInstitut(dateStr) {
  const appData = DataManager.getAppData();

  if (!appData.parametres.joursInstitut) {
    appData.parametres.joursInstitut = [];
  }

  const index = appData.parametres.joursInstitut.indexOf(dateStr);

  if (index === -1) {
    // Cocher : ajouter le jour + creer la depense de loyer 30 EUR
    const depenseLoyer = {
      id: DataManager.generateId(),
      date: dateStr,
      montant: 30,
      categorie: 'Loyer',
      description: 'Journee en institut',
      fournisseur: 'Institut',
      notes: '',
      type: 'loyer-institut'
    };

    // Persister DB d'abord (depense puis parametre)
    try {
      await DataManager.insertEntity('depenses', depenseLoyer, DataManager.mapDepenseToDb);
    } catch (err) {
      console.error('Erreur insert depense loyer institut:', err);
      alert('Erreur lors de la creation de la depense. Verifiez votre connexion.');
      return;
    }

    appData.parametres.joursInstitut.push(dateStr);
    const okParam = await DataManager.saveParametresToDb();
    if (!okParam) {
      // Rollback : supprimer la depense + retirer du tableau
      appData.parametres.joursInstitut.pop();
      try { await DataManager.deleteEntity('depenses', depenseLoyer.id); } catch(e) {}
      alert('Erreur de sauvegarde du parametre joursInstitut.');
      return;
    }

    if (!appData.depenses) appData.depenses = [];
    appData.depenses.push(depenseLoyer);

  } else {
    // Decocher : retirer le jour + supprimer la depense correspondante
    let depenseToDelete = null;
    let depenseIndex = -1;
    if (appData.depenses) {
      depenseIndex = appData.depenses.findIndex(
        d => d.date === dateStr && d.type === 'loyer-institut'
      );
      if (depenseIndex !== -1) {
        depenseToDelete = appData.depenses[depenseIndex];
      }
    }

    if (depenseToDelete) {
      try {
        await DataManager.deleteEntity('depenses', depenseToDelete.id);
      } catch (err) {
        console.error('Erreur delete depense loyer institut:', err);
        alert('Erreur lors de la suppression de la depense. Verifiez votre connexion.');
        return;
      }
    }

    appData.parametres.joursInstitut.splice(index, 1);
    const okParam = await DataManager.saveParametresToDb();
    if (!okParam) {
      // Rollback : remettre le jour
      appData.parametres.joursInstitut.splice(index, 0, dateStr);
      alert('Erreur de sauvegarde du parametre joursInstitut.');
      return;
    }

    if (depenseToDelete && depenseIndex !== -1) {
      appData.depenses.splice(depenseIndex, 1);
    }
  }

  updateCalendar();
  updateDepensesDisplay();
  updateDashboard();
}

// ===== EXPORTS GLOBAUX =====
// ===== BONS CADEAUX - AFFICHAGE =====

let currentBonsFilter = 'tous';

function updateBonsCadeauxDisplay() {
  const container = document.getElementById('bons-cadeaux-list');
  const resumeContainer = document.getElementById('bons-cadeaux-resume');
  const alertContainer = document.getElementById('bons-expiration-alert');

  if (!container) {
    return;
  }

  // Récupérer les statistiques
  const stats = DataManager.getStatistiquesBonsCadeaux();

  // Afficher le résumé
  if (resumeContainer) {
    resumeContainer.innerHTML = `
      <div class="bons-resume-item">🟢 Actifs: <span class="value">${stats.actifs}</span></div>
      <div class="bons-resume-item">✅ Utilisés: <span class="value">${stats.utilises}</span></div>
      <div class="bons-resume-item">❌ Expirés: <span class="value">${stats.expires}</span></div>
      <div class="bons-resume-item" title="Montant total des bons actifs (payés, prestation non réalisée)">💰 À honorer: <span class="value">${stats.montantActifs.toFixed(2)} €</span></div>
    `;
  }

  // Alerte pour les bons expirant bientôt
  const bonsExpirantBientot = DataManager.getBonsCadeauxExpirantBientot(30);
  if (alertContainer) {
    if (bonsExpirantBientot.length > 0) {
      alertContainer.style.display = 'block';
      alertContainer.innerHTML = `
        <strong>⚠️ Attention !</strong> ${bonsExpirantBientot.length} bon(s) cadeau expire(nt) dans les 30 prochains jours :
        <ul style="margin: 0.5rem 0 0 1.5rem;">
          ${bonsExpirantBientot.map(bon => {
            const joursRestants = Math.ceil((new Date(bon.dateExpiration) - new Date()) / (1000 * 60 * 60 * 24));
            return `<li>${bon.description} (${bon.montant}€) - <strong>${joursRestants} jour(s)</strong> restants</li>`;
          }).join('')}
        </ul>
      `;
    } else {
      alertContainer.style.display = 'none';
    }
  }

  // Récupérer et filtrer les bons
  let bons = DataManager.getSortedBonsCadeaux();

  // Appliquer le filtre
  const filterValue = document.getElementById('bons-cadeaux-filter')?.value || 'tous';
  currentBonsFilter = filterValue;

  if (filterValue !== 'tous') {
    if (filterValue === 'expire-bientot') {
      bons = bonsExpirantBientot;
    } else {
      bons = bons.filter(bon => DataManager.statutBonCadeau(bon) === filterValue); // v1.2.0.0 : statut du jour
    }
  }

  // Appliquer la recherche
  const searchInput = document.getElementById('bons-cadeaux-search');
  const searchQuery = searchInput?.value?.toLowerCase().trim() || '';

  if (searchQuery) {
    bons = bons.filter(bon => {
      return (bon.description || '').toLowerCase().includes(searchQuery) ||
             (bon.acheteurNom || '').toLowerCase().includes(searchQuery) ||
             (bon.beneficiaireNom || '').toLowerCase().includes(searchQuery) ||
             (bon.notes || '').toLowerCase().includes(searchQuery);
    });
  }

  // Afficher les bons
  if (bons.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: var(--text-light);">
        <div style="font-size: 3rem; margin-bottom: 1rem;">🎁</div>
        <p>${searchQuery || filterValue !== 'tous' ? 'Aucun bon cadeau trouvé avec ces critères' : 'Aucun bon cadeau enregistré'}</p>
        ${!searchQuery && filterValue === 'tous' ? '<p>Cliquez sur "Nouveau bon cadeau" pour en créer un</p>' : ''}
      </div>
    `;
    return;
  }

  container.innerHTML = bons.map(bon => generateBonCadeauCard(bon, bonsExpirantBientot)).join('');

  // Setup de la recherche
  setupBonsCadeauxSearch();
}

// v1.5.0.0 : le compteur d'un abonnement (« 2 séances sur 6 », une pastille par seance) ou le solde
// d'un bon « montant » (« Reste 50 € sur 200 € », une barre), puis la liste de ses utilisations.
// Rien pour un bon d'un soin (une seule utilisation, deja affichee comme avant).
function genererSuiviBonCadeau(bon, appData) {
  const e = BonsCadeaux.etatDuBon(bon, appData.prestations);
  if (e.nature === 'soin') return '';
  const euros = n => `${Number(n).toFixed(Number.isInteger(Number(n)) ? 0 : 2).replace('.', ',')} €`;
  const jauge = e.nature === 'abonnement'
    ? `<div class="bon-suivi__pastilles" aria-hidden="true">${Array.from({ length: e.seances }, (_, i) =>
        `<span class="${i < e.seancesUtilisees ? 'faite' : ''}"></span>`).join('')}</div>`
    : `<div class="bon-suivi__barre" aria-hidden="true"><span style="width: ${e.montant > 0 ? Math.round(100 * e.solde / e.montant) : 0}%"></span></div>`;
  const lignes = e.utilisations.map((p, i) => {
    const soin = (appData.soins || []).find(s => s.id === p.soinId);
    const libelle = soin ? soin.nom : (p.type || 'Prestation');
    const detail = e.nature === 'abonnement'
      ? `Séance ${i + 1}`
      : `${euros(BonsCadeaux.partPayeeParBon(p))} pris sur le bon${Encaissements.complementDe(p) > 0
          ? ` + ${euros(Encaissements.complementDe(p))} en ${p.moyenComplement || 'autre moyen'}` : ''}`;
    return `<li><span>${DataManager.formatDate(p.date)}</span> <span>${libelle}</span> <span>${detail}</span></li>`;
  }).join('');
  return `
    <div class="bon-suivi bon-suivi--${e.nature}">
      <div class="bon-suivi__tete">
        <strong>${e.nature === 'abonnement' ? '📅 Abonnement' : '💶 Bon montant'}</strong>
        <span>${BonsCadeaux.resumeDuBon(bon, appData.prestations)}</span>
      </div>
      ${jauge}
      ${lignes ? `<ul class="bon-suivi__liste">${lignes}</ul>` : '<p class="bon-suivi__vide">Pas encore utilisé</p>'}
    </div>
  `;
}

function generateBonCadeauCard(bon, bonsExpirantBientot = []) {
  const isExpireBientot = bonsExpirantBientot.some(b => b.id === bon.id);
  const joursRestants = Math.ceil((new Date(bon.dateExpiration) - new Date()) / (1000 * 60 * 60 * 24));
  // v1.2.0.0 : statut du jour (expiration, utilisation forcee), jamais ecrit dans le cache
  const statut = DataManager.statutBonCadeau(bon);

  // Déterminer le statut d'affichage
  let statutClass = `statut-${statut}`;
  let statutLabel = '';
  let statutBadge = '';

  switch(statut) {
    case 'actif':
      statutLabel = '🟢 Actif';
      if (isExpireBientot) {
        statutClass += ' expire-bientot';
        statutBadge = `<span class="bon-expiration-badge">⚠️ ${joursRestants}j</span>`;
      }
      break;
    case 'utilise':
      statutLabel = '✅ Utilisé';
      break;
    case 'expire':
      statutLabel = '❌ Expiré';
      break;
    case 'rembourse':
      statutLabel = '💸 Remboursé';
      break;
  }

  // Classe d'expiration
  let expirationClass = '';
  if (statut === 'actif') {
    if (joursRestants <= 7) expirationClass = 'danger';
    else if (joursRestants <= 30) expirationClass = 'warning';
  }

  // Infos client
  const appData = DataManager.getAppData();
  let acheteurDisplay = bon.acheteurNom || 'Non renseigné';
  if (bon.acheteurClientId) {
    const acheteur = appData.clients.find(c => c.id === bon.acheteurClientId);
    if (acheteur) acheteurDisplay = `${acheteur.prenom} ${acheteur.nom}`;
  }

  let beneficiaireDisplay = bon.beneficiaireNom || '<em>Non renseigné</em>';
  if (bon.beneficiaireClientId) {
    const beneficiaire = appData.clients.find(c => c.id === bon.beneficiaireClientId);
    if (beneficiaire) beneficiaireDisplay = `${beneficiaire.prenom} ${beneficiaire.nom}`;
  }

  // Info utilisation si utilisé
  let utilisationInfo = '';
  if (statut === 'utilise' && bon.prestationId) {
    const prestation = appData.prestations.find(p => p.id === bon.prestationId);
    if (prestation) {
      utilisationInfo = `
        <div class="bon-utilisation-info">
          <strong>✅ Utilisé le ${DataManager.formatDate(bon.dateUtilisation || prestation.date)}</strong>
          ${bon.forceUtilise ? '<div class="bon-force-info">⚠️ Bon utilisé après expiration (forcé)</div>' : ''}
        </div>
      `;
    }
  }

  // Vérifier s'il y a des RDV planifiés pour ce bon (v1.5.0.0 : plusieurs pour un abonnement)
  let rdvInfo = '';
  if (statut === 'actif') {
    const rdvPlanifies = (appData.rdv || [])
      .filter(r => r.bonCadeauId === bon.id && r.statut === 'planifie')
      .sort((a, b) => `${a.date} ${a.heure}`.localeCompare(`${b.date} ${b.heure}`));
    if (rdvPlanifies.length) {
      const clientRdv = appData.clients.find(c => c.id === rdvPlanifies[0].clientId);
      rdvInfo = `
        <div style="background: #e3f2fd; padding: 0.5rem; border-radius: 4px; margin-top: 0.5rem; font-size: 0.8rem; border-left: 3px solid #2196f3;">
          📅 <strong>${rdvPlanifies.length > 1 ? `${rdvPlanifies.length} RDV planifiés` : 'RDV planifié'}</strong> :
          ${rdvPlanifies.map(r => `${DataManager.formatDate(r.date)} à ${r.heure}`).join(', ')}
          ${clientRdv ? `<br>👤 ${clientRdv.prenom} ${clientRdv.nom}` : ''}
        </div>
      `;
    }
  }

  // v1.5.0.0 : abonnement (seances) ou bon « montant » (solde) : ou en est le bon, et ses utilisations
  const suiviInfo = genererSuiviBonCadeau(bon, appData);

  // Boutons d'action selon le statut
  let actionsHtml = '';
  if (statut === 'actif') {
    actionsHtml = `
      <button class="btn-primary" onclick="attribuerRdvBonCadeau('${bon.id}')" style="background: var(--beige-dore);">📅 Attribuer RDV</button>
      <button class="btn-secondary" onclick="ouvrirBonCadeauPdf('${bon.id}')" title="Bon cadeau à imprimer (PDF)">🖨️</button>
      <button class="btn-secondary" onclick="editBonCadeau('${bon.id}')">✏️</button>
      <button class="btn-secondary" onclick="rembourserBonCadeau('${bon.id}')">💸</button>
      <button class="btn-secondary" onclick="supprimerBonCadeau('${bon.id}')" style="color: #dc3545;" title="Supprimer">🗑️</button>
    `;
  } else if (statut === 'expire') {
    actionsHtml = `
      <button class="btn-primary" onclick="forcerUtilisationBonCadeau('${bon.id}')" style="background: #ffc107; color: #000;">⚠️ Forcer utilisation</button>
      <button class="btn-secondary" onclick="editBonCadeau('${bon.id}')">✏️</button>
      <button class="btn-secondary" onclick="supprimerBonCadeau('${bon.id}')" style="color: #dc3545;" title="Supprimer">🗑️</button>
    `;
  } else {
    actionsHtml = `
      <button class="btn-secondary" onclick="showBonCadeauDetails('${bon.id}')">👁️ Détails</button>
      <button class="btn-secondary" onclick="supprimerBonCadeau('${bon.id}')" style="color: #dc3545;" title="Supprimer">🗑️</button>
    `;
  }

  return `
    <div class="bon-cadeau-card ${statutClass}" data-bon-id="${bon.id}">
      ${statutBadge}

      <div class="bon-cadeau-header">
        <div class="bon-cadeau-montant">${bon.montant.toFixed(2)} €</div>
        <span class="bon-cadeau-statut ${statut}">${statutLabel}</span>
      </div>

      <div class="bon-cadeau-description">🎁 ${bon.description || 'Bon cadeau'}</div>

      <div class="bon-cadeau-info">
        <p><strong>Offert par:</strong> ${acheteurDisplay}</p>
        <p><strong>Pour:</strong> ${beneficiaireDisplay}</p>
        <p><strong>Paiement:</strong> ${bon.moyenPaiement || 'Non précisé'}</p>
        ${bon.notes ? `<p><strong>Notes:</strong> ${bon.notes}</p>` : ''}
      </div>

      <div class="bon-cadeau-dates">
        <span>Acheté le ${DataManager.formatDate(bon.dateAchat)}</span>
        <span class="bon-cadeau-expiration ${expirationClass}">
          ${statut === 'actif' ? `Expire le ${DataManager.formatDate(bon.dateExpiration)}` :
            statut === 'expire' ? `Expiré le ${DataManager.formatDate(bon.dateExpiration)}` :
            `Valide jusqu'au ${DataManager.formatDate(bon.dateExpiration)}`}
        </span>
      </div>

      ${suiviInfo}
      ${utilisationInfo}
      ${rdvInfo}

      <div class="bon-cadeau-actions">
        ${actionsHtml}
      </div>
    </div>
  `;
}

function setupBonsCadeauxSearch() {
  const searchInput = document.getElementById('bons-cadeaux-search');
  const clearBtn = document.getElementById('clear-bons-search');
  const filterSelect = document.getElementById('bons-cadeaux-filter');

  if (searchInput && !searchInput.hasAttribute('data-listener-attached')) {
    searchInput.setAttribute('data-listener-attached', 'true');

    searchInput.addEventListener('input', () => {
      if (clearBtn) {
        clearBtn.style.display = searchInput.value ? 'block' : 'none';
      }
      updateBonsCadeauxDisplay();
    });
  }

  if (clearBtn && !clearBtn.hasAttribute('data-listener-attached')) {
    clearBtn.setAttribute('data-listener-attached', 'true');

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      updateBonsCadeauxDisplay();
    });
  }

  if (filterSelect && !filterSelect.hasAttribute('data-listener-attached')) {
    filterSelect.setAttribute('data-listener-attached', 'true');

    filterSelect.addEventListener('change', () => {
      updateBonsCadeauxDisplay();
    });
  }
}

// Fonctions globales pour les bons cadeaux
window.editBonCadeau = function(bonId) {
  if (typeof showEditBonCadeauModal === 'function') {
    showEditBonCadeauModal(bonId);
  }
};

window.rembourserBonCadeau = function(bonId) {
  const appData = DataManager.getAppData();
  const bon = appData.bonsCadeaux?.find(b => b.id === bonId);
  if (!bon) return;

  showBonCadeauActionModal({
    title: '💸 Remboursement du bon cadeau',
    icon: '💸',
    accentColor: '#e67e22',
    bonInfo: {
      description: bon.description,
      montant: bon.montant,
      acheteur: bon.acheteurNom
    },
    message: 'Êtes-vous sûr de vouloir marquer ce bon comme remboursé ?',
    warning: 'Le montant sera déduit des revenus et le bon ne pourra plus être utilisé.',
    confirmText: 'Confirmer le remboursement',
    onConfirm: () => {
      if (typeof BusinessServices !== 'undefined' && BusinessServices.rembourserBonCadeau) {
        BusinessServices.rembourserBonCadeau(bonId);
        DataManager.saveData();
        updateBonsCadeauxDisplay();
        showTemporaryMessage('Bon cadeau marqué comme remboursé');
      }
    }
  });
};

window.forcerUtilisationBonCadeau = function(bonId) {
  const appData = DataManager.getAppData();
  const bon = appData.bonsCadeaux?.find(b => b.id === bonId);
  if (!bon) return;

  showBonCadeauActionModal({
    title: '⚠️ Forcer l\'utilisation',
    icon: '⚠️',
    accentColor: '#f39c12',
    bonInfo: {
      description: bon.description,
      montant: bon.montant,
      acheteur: bon.acheteurNom,
      dateExpiration: bon.dateExpiration
    },
    message: 'Ce bon est expiré. Voulez-vous quand même permettre son utilisation ?',
    warning: 'Cette action sera tracée. Le bon pourra être utilisé malgré son expiration.',
    confirmText: 'Autoriser l\'utilisation',
    onConfirm: () => {
      if (typeof BusinessServices !== 'undefined' && BusinessServices.forcerUtilisationBonExpire) {
        BusinessServices.forcerUtilisationBonExpire(bonId);
        DataManager.saveData();
        updateBonsCadeauxDisplay();
        showTemporaryMessage('Le bon peut maintenant être utilisé');
      }
    }
  });
};

// Modale d'action pour les bons cadeaux (remboursement, forçage, etc.)
function showBonCadeauActionModal(options) {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.5);
    z-index: 10000;
    display: flex;
    align-items: center;
    justify-content: center;
    animation: fadeIn 0.2s ease;
  `;

  const modal = document.createElement('div');
  modal.style.cssText = `
    background: white;
    padding: 0;
    border-radius: 16px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.3);
    max-width: 450px;
    width: 90%;
    overflow: hidden;
    animation: slideUp 0.3s ease;
  `;

  const expirationInfo = options.bonInfo.dateExpiration
    ? `<div style="color: #e74c3c; font-size: 0.85rem; margin-top: 0.25rem;">Expiré le ${new Date(options.bonInfo.dateExpiration).toLocaleDateString('fr-FR')}</div>`
    : '';

  modal.innerHTML = `
    <div style="background: linear-gradient(135deg, ${options.accentColor}, ${options.accentColor}dd); padding: 1.5rem; color: white; text-align: center;">
      <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">${options.icon}</div>
      <h3 style="margin: 0; font-weight: 600;">${options.title}</h3>
    </div>

    <div style="padding: 1.5rem;">
      <div style="background: #f8f9fa; border-radius: 10px; padding: 1rem; margin-bottom: 1rem;">
        <div style="font-weight: 600; color: #333; margin-bottom: 0.5rem;">${options.bonInfo.description}</div>
        <div style="display: flex; justify-content: space-between; color: #666; font-size: 0.9rem;">
          <span>Montant : <strong style="color: ${options.accentColor};">${options.bonInfo.montant} €</strong></span>
          <span>Acheteur : ${options.bonInfo.acheteur}</span>
        </div>
        ${expirationInfo}
      </div>

      <p style="margin: 0 0 1rem 0; color: #333; line-height: 1.5; text-align: center;">${options.message}</p>

      <div style="background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 0.75rem; margin-bottom: 1.5rem;">
        <div style="display: flex; align-items: flex-start; gap: 0.5rem;">
          <span style="font-size: 1.1rem;">⚠️</span>
          <small style="color: #856404;">${options.warning}</small>
        </div>
      </div>

      <div style="display: flex; gap: 1rem; justify-content: center;">
        <button id="modal-cancel" class="btn-secondary" style="flex: 1; padding: 0.75rem 1.5rem; border-radius: 8px; font-size: 1rem;">Annuler</button>
        <button id="modal-confirm" class="btn-primary" style="flex: 1; padding: 0.75rem 1.5rem; border-radius: 8px; font-size: 1rem; background: ${options.accentColor}; border-color: ${options.accentColor};">${options.confirmText}</button>
      </div>
    </div>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // Ajouter les animations CSS
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
  `;
  document.head.appendChild(style);

  document.getElementById('modal-cancel').onclick = () => {
    overlay.remove();
    style.remove();
  };

  document.getElementById('modal-confirm').onclick = () => {
    overlay.remove();
    style.remove();
    options.onConfirm();
  };

  overlay.onclick = (e) => {
    if (e.target === overlay) {
      overlay.remove();
      style.remove();
    }
  };
}

window.showBonCadeauDetails = function(bonId) {
  if (typeof showBonCadeauDetailsModal === 'function') {
    showBonCadeauDetailsModal(bonId);
  }
};

window.supprimerBonCadeau = function(bonId) {
  const appData = DataManager.getAppData();
  const bon = appData.bonsCadeaux?.find(b => b.id === bonId);
  if (!bon) return;

  showBonCadeauActionModal({
    title: '🗑️ Supprimer le bon cadeau',
    icon: '🗑️',
    accentColor: '#dc3545',
    bonInfo: {
      description: bon.description,
      montant: bon.montant,
      acheteur: bon.acheteurNom
    },
    message: 'Êtes-vous sûr de vouloir supprimer définitivement ce bon cadeau ?',
    warning: 'Cette action est irréversible. Le bon sera supprimé de tous les rapports et statistiques.',
    confirmText: 'Supprimer définitivement',
    onConfirm: () => {
      if (typeof BusinessServices !== 'undefined' && BusinessServices.deleteBonCadeau) {
        BusinessServices.deleteBonCadeau(bonId);
        DataManager.saveData();
        updateBonsCadeauxDisplay();
        showTemporaryMessage('Bon cadeau supprimé');
      }
    }
  });
};

window.attribuerRdvBonCadeau = function(bonId) {
  if (typeof showAttribuerRdvBonCadeauModal === 'function') {
    showAttribuerRdvBonCadeauModal(bonId);
  }
};

// ===== GESTION DES VUES ANNUAIRE =====

function loadAnnuaireViewPrefs() {
  const appData = DataManager.getAppData();
  if (appData.parametres?.annuaireViewPrefs) {
    annuaireViewPrefs = { ...annuaireViewPrefs, ...appData.parametres.annuaireViewPrefs };
  }
}

async function saveAnnuaireViewPrefs() {
  const appData = DataManager.getAppData();
  if (!appData.parametres) appData.parametres = {};
  appData.parametres.annuaireViewPrefs = annuaireViewPrefs;
  // Best-effort, pas d'alerte UI : preferences cosmetiques uniquement
  await DataManager.saveParametresToDb();
}

function initAnnuaireViewControls() {
  loadAnnuaireViewPrefs();

  // Appliquer les préférences aux contrôles UI
  const gridBtn = document.getElementById('view-grid-btn');
  const listBtn = document.getElementById('view-list-btn');
  const sortSelect = document.getElementById('client-sort-select');

  if (gridBtn && listBtn) {
    gridBtn.classList.toggle('active', annuaireViewPrefs.viewMode === 'grid');
    listBtn.classList.toggle('active', annuaireViewPrefs.viewMode === 'list');
  }

  if (sortSelect) {
    sortSelect.value = annuaireViewPrefs.sortMode;
  }

  // Checkboxes sections
  ['fideles', 'nouveaux', 'prospects', 'collaborateurs'].forEach(section => {
    const checkbox = document.getElementById(`toggle-${section}`);
    if (checkbox) {
      const key = `show${section.charAt(0).toUpperCase() + section.slice(1)}`;
      checkbox.checked = annuaireViewPrefs[key];
    }
  });

  // Appliquer le layout adaptatif initial
  setTimeout(() => {
    updateSectionsLayout();
    updateClientsDisplay();
  }, 100);
}

function setViewMode(mode) {
  annuaireViewPrefs.viewMode = mode;

  // Update boutons
  const gridBtn = document.getElementById('view-grid-btn');
  const listBtn = document.getElementById('view-list-btn');
  if (gridBtn && listBtn) {
    gridBtn.classList.toggle('active', mode === 'grid');
    listBtn.classList.toggle('active', mode === 'list');
  }

  saveAnnuaireViewPrefs();
  updateClientsDisplay();
}

function toggleSection(section, visible) {
  const key = `show${section.charAt(0).toUpperCase() + section.slice(1)}`;
  annuaireViewPrefs[key] = visible;

  // Appliquer la visibilité et gérer le layout adaptatif
  const sectionElements = {
    fideles: document.getElementById('clients-fideles-list')?.closest('.clients-section'),
    nouveaux: document.getElementById('clients-list')?.closest('.clients-section'),
    prospects: document.querySelector('.prospects-section'),
    collaborateurs: document.querySelector('.collaborateurs-section')
  };

  const element = sectionElements[section];
  if (element) {
    element.classList.toggle('hidden', !visible);
  }

  // Gérer le layout adaptatif (full-width si seul visible dans sa ligne)
  updateSectionsLayout();

  saveAnnuaireViewPrefs();
}

// Gère le layout adaptatif des sections (pleine largeur si seul visible sur la ligne)
function updateSectionsLayout() {
  const sectionElements = {
    fideles: document.querySelector('.fideles-section'),
    nouveaux: document.querySelector('.nouveaux-section'),
    prospects: document.querySelector('.prospects-section'),
    collaborateurs: document.querySelector('.collaborateurs-section')
  };

  // Ligne 1 : Fidèles + Nouveaux
  const fidelesVisible = annuaireViewPrefs.showFideles;
  const nouveauxVisible = annuaireViewPrefs.showNouveaux;

  if (sectionElements.fideles) {
    sectionElements.fideles.classList.toggle('hidden', !fidelesVisible);
    sectionElements.fideles.classList.toggle('full-width', fidelesVisible && !nouveauxVisible);
  }
  if (sectionElements.nouveaux) {
    sectionElements.nouveaux.classList.toggle('hidden', !nouveauxVisible);
    sectionElements.nouveaux.classList.toggle('full-width', nouveauxVisible && !fidelesVisible);
  }

  // Ligne 2 : Prospects + Collaborateurs
  const prospectsVisible = annuaireViewPrefs.showProspects;
  const collabVisible = annuaireViewPrefs.showCollaborateurs;

  if (sectionElements.prospects) {
    sectionElements.prospects.classList.toggle('hidden', !prospectsVisible);
    sectionElements.prospects.classList.toggle('full-width', prospectsVisible && !collabVisible);
  }
  if (sectionElements.collaborateurs) {
    sectionElements.collaborateurs.classList.toggle('hidden', !collabVisible);
    sectionElements.collaborateurs.classList.toggle('full-width', collabVisible && !prospectsVisible);
  }
}

function setSortMode(mode) {
  annuaireViewPrefs.sortMode = mode;
  saveAnnuaireViewPrefs();
  updateClientsDisplay();
}

// Génère les en-têtes de tableau cliquables pour le tri
function generateSortableTableHeaders() {
  const currentSort = annuaireViewPrefs.sortMode;

  const headers = [
    { key: 'nom', label: 'Client', sortAsc: 'nom-asc', sortDesc: 'nom-desc' },
    { key: 'massages', label: 'Prestations', sortAsc: 'massages-asc', sortDesc: 'massages-desc' },
    { key: 'ca', label: 'CA', sortAsc: 'ca-asc', sortDesc: 'ca-desc' },
    { key: 'recent', label: 'Dernière visite', sortAsc: 'recent-asc', sortDesc: 'recent-desc' },
    { key: 'tel', label: 'Téléphone', sortAsc: null, sortDesc: null },
    { key: 'actions', label: 'Actions', sortAsc: null, sortDesc: null }
  ];

  return headers.map(h => {
    if (!h.sortAsc) {
      return `<th>${h.label}</th>`;
    }

    const isCurrentAsc = currentSort === h.sortAsc;
    const isCurrentDesc = currentSort === h.sortDesc;
    const nextSort = isCurrentDesc ? h.sortAsc : h.sortDesc;
    const arrow = isCurrentAsc ? ' ↑' : (isCurrentDesc ? ' ↓' : '');

    return `<th class="sortable${isCurrentAsc || isCurrentDesc ? ' active' : ''}" onclick="ViewManager.setSortMode('${nextSort}')">${h.label}${arrow}</th>`;
  }).join('');
}

// Extrait un timestamp numérique depuis createdAt ou l'ID du client
function getClientTimestamp(client) {
  // Si createdAt existe, le convertir en timestamp
  if (client.createdAt) {
    return new Date(client.createdAt).getTime();
  }
  // Sinon, extraire le timestamp de l'ID (format: id_TIMESTAMP_random)
  if (client.id && client.id.startsWith('id_')) {
    const parts = client.id.split('_');
    if (parts.length >= 2) {
      const ts = parseInt(parts[1], 10);
      if (!isNaN(ts)) return ts;
    }
  }
  // Fallback: retourne 0 (sera trié en dernier pour recent-desc)
  return 0;
}

// Fonction de tri des clients
function sortClients(clientsWithStats) {
  const mode = annuaireViewPrefs.sortMode;
  const appData = DataManager.getAppData();

  return clientsWithStats.sort((a, b) => {
    switch (mode) {
      case 'massages-desc':
        return b.stats.totalMassages - a.stats.totalMassages;
      case 'massages-asc':
        return a.stats.totalMassages - b.stats.totalMassages;
      case 'ca-desc':
        return b.stats.revenusTotal - a.stats.revenusTotal;
      case 'ca-asc':
        return a.stats.revenusTotal - b.stats.revenusTotal;
      case 'nom-asc':
        return `${a.client.prenom} ${a.client.nom}`.localeCompare(`${b.client.prenom} ${b.client.nom}`);
      case 'nom-desc':
        return `${b.client.prenom} ${b.client.nom}`.localeCompare(`${a.client.prenom} ${a.client.nom}`);
      case 'recent-desc':
        // Plus récent en premier (date de création décroissante)
        const tsB = getClientTimestamp(b.client);
        const tsA = getClientTimestamp(a.client);
        return tsB - tsA;
      case 'recent-asc':
        // Plus ancien en premier (date de création croissante)
        const tsA2 = getClientTimestamp(a.client);
        const tsB2 = getClientTimestamp(b.client);
        return tsA2 - tsB2;
      default:
        return b.stats.totalMassages - a.stats.totalMassages;
    }
  });
}

// Toggle expansion d'une card compacte
function toggleClientCard(cardElement) {
  // Fermer toutes les autres cards expandées
  document.querySelectorAll('.client-card-compact.expanded').forEach(card => {
    if (card !== cardElement) {
      card.classList.remove('expanded');
    }
  });

  cardElement.classList.toggle('expanded');
}

// ===== v1.0.9.2 : helpers repartition par groupe (annuaire) =====
// Couleur d'un groupe : couleur de categorie si definie, sinon fallback heuristique.
function _annuGroupeColor(nom) {
  const groupes = (DataManager.getGroupesCategories ? DataManager.getGroupesCategories() : []);
  const g = groupes.find(x => x.nom === nom);
  if (g && g.couleur) return g.couleur;
  const n = (nom || '').toLowerCase();
  if (n.includes('headspa') || n.includes('head spa')) return '#8a66a3';
  if (n.includes('épil') || n.includes('epil')) return '#c46c85';
  if (n.includes('massage') || n.includes('rituel') || n.includes('soin')) return '#a5673a';
  return '#9c9187';
}

// v1.0.9.2 : icone SVG (line) par groupe. stroke=currentColor -> herite la couleur du groupe.
function _annuGroupeIconSvg(nom) {
  const n = (nom || '').toLowerCase();
  const wrap = (inner) => `<svg class="annu-gi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  if (n.includes('headspa') || n.includes('head spa')) {
    return wrap('<path d="M12 2.5S5.5 9.5 5.5 14a6.5 6.5 0 0 0 13 0c0-4.5-6.5-11.5-6.5-11.5z"/>'); // goutte
  }
  if (n.includes('épil') || n.includes('epil')) {
    return wrap('<path d="M12 3l1.5 4L18 8.5 13.5 10 12 14l-1.5-4L6 8.5 10.5 7z"/><path d="M18.3 14l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/>'); // etincelles
  }
  if (n.includes('massage') || n.includes('rituel') || n.includes('soin') || n.includes('spa')) {
    return wrap('<path d="M12 4c1.6 1.8 2.4 3.6 2.4 5.6 0 2-1 3.4-2.4 4.4-1.4-1-2.4-2.4-2.4-4.4C9.6 7.6 10.4 5.8 12 4z"/><path d="M6.5 8.5c2 .4 3.4 1.4 4.2 3 .8 1.6.8 3.4 0 5.4-2-.4-3.4-1.4-4.2-3-.8-1.6-.8-3.4 0-5.4z"/><path d="M17.5 8.5c-2 .4-3.4 1.4-4.2 3-.8 1.6-.8 3.4 0 5.4 2-.4 3.4-1.4 4.2-3 .8-1.6.8-3.4 0-5.4z"/>'); // lotus
  }
  return wrap('<circle cx="12" cy="12" r="4"/>'); // fallback
}

// v1.0.9.2 : icones SVG (line) pour les boutons d'action.
function _svgAction(kind) {
  const wrap = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  if (kind === 'eye') return wrap('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>');
  if (kind === 'edit') return wrap('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>');
  if (kind === 'trash') return wrap('<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>');
  return '';
}

// Rend les pastilles "icone groupe + nombre" triees par volume decroissant.
function _annuGroupePills(parGroupe) {
  if (!parGroupe || Object.keys(parGroupe).length === 0) return '';
  return Object.entries(parGroupe)
    .sort((a, b) => b[1] - a[1])
    .map(([nom, n]) => {
      const c = _annuGroupeColor(nom);
      // v1.0.9.5 : chiffre en fonce (lisible), icone + bordure en couleur du groupe
      return `<span class="annu-pill" style="background:${c}1f;border:1px solid ${c}66;color:#3a352f;" title="${nom}"><span class="annu-pill-ic" style="color:${c};">${_annuGroupeIconSvg(nom)}</span>${n}</span>`;
    })
    .join('');
}

// Petite puce fidelite si un palier est atteint et non-vu (anticipation incluse).
function _annuFideliteChip(clientId) {
  if (!DataManager.getFidelitePalierPourClient) return '';
  const palier = DataManager.getFidelitePalierPourClient(clientId);
  if (!palier) return '';
  return `<span class="annu-fid-chip" title="Palier fidelite a feliciter">🎁 ${palier}ᵉ</span>`;
}

// Générer une card compacte pour un client
function generateCompactClientCard(client, stats, isFidele = false) {
  const tagsHtml = ClientServices.generateTagsHTML ? ClientServices.generateTagsHTML(client.tags, true, client.id, 'client') : '';
  const fideleClass = isFidele ? 'fidele' : 'nouveau';
  const pills = _annuGroupePills(stats.parGroupe);
  const fidChip = _annuFideliteChip(client.id);
  const canal = client.canalAcquisition && client.canalAcquisition !== 'non-renseigne'
    ? (ClientServices.getCanalInfo ? (ClientServices.getCanalInfo(client.canalAcquisition)?.label || client.canalAcquisition) : client.canalAcquisition)
    : '';
  const subLine = [canal, client.ville].filter(Boolean).join(' · ');

  return `
    <div class="client-card-compact ${fideleClass}" onclick="ViewManager.toggleClientCard(this)">
      <div class="card-header">
        <div class="cc-id">
          <span class="client-name">${client.prenom} ${client.nom}</span>
          ${subLine ? `<span class="cc-sub">${subLine}</span>` : ''}
        </div>
        <div class="badges">
          <span class="cc-total" title="Prestations">${stats.totalMassages}</span>
          ${fidChip}
          <span class="expand-icon">▼</span>
        </div>
      </div>
      ${pills ? `<div class="cc-pills">${pills}</div>` : ''}
      <div class="card-details">
        ${client.telephone ? `<div class="info-row">📞 ${client.telephone}</div>` : ''}
        ${client.email ? `<div class="info-row">✉️ ${client.email}</div>` : ''}
        ${client.societe ? `<div class="info-row">🏢 ${client.societe}</div>` : ''}
        ${client.notes ? `<div class="info-row"><em>${client.notes}</em></div>` : ''}
        <div class="info-row ca-value">💰 ${stats.revenusTotal.toFixed(2)} €</div>
        ${stats.dernierMassage ? `<div class="info-row">📅 Dernière visite : ${DataManager.formatDate(stats.dernierMassage)}</div>` : ''}
        ${stats.rdvAnnules > 0 ? `<div class="info-row" style="color:#d0574c;">❌ ${stats.rdvAnnules} RDV annulé(s)</div>` : ''}
        <div class="info-row">🏷️ ${tagsHtml || '<span style="color:#999;">Aucun tag</span>'}</div>
        <div class="card-actions" onclick="event.stopPropagation();">
          <button class="btn-primary" onclick="ClientServices.showClientDetails('${client.id}')">👁️ Consulter</button>
          <button class="btn-secondary" onclick="FormManager.editClient('${client.id}')">Éditer</button>
          <button class="btn-danger" onclick="FormManager.deleteClient('${client.id}')">Supprimer</button>
        </div>
      </div>
    </div>
  `;
}

// Générer une ligne de tableau pour un client
function generateClientTableRow(client, stats, isFidele = false) {
  const fideleClass = isFidele ? 'fidele' : '';
  const pills = _annuGroupePills(stats.parGroupe);
  const fidChip = _annuFideliteChip(client.id);
  const canal = client.canalAcquisition && client.canalAcquisition !== 'non-renseigne'
    ? (ClientServices.getCanalInfo ? (ClientServices.getCanalInfo(client.canalAcquisition)?.label || client.canalAcquisition) : client.canalAcquisition)
    : '';
  const subLine = [canal, client.ville].filter(Boolean).join(' · ');

  return `
    <tr class="${fideleClass}">
      <td class="name-cell" onclick="ClientServices.showClientDetails('${client.id}')">
        <span class="annu-name">${client.prenom} ${client.nom}</span>
        ${subLine ? `<span class="annu-sub">${subLine}</span>` : ''}
      </td>
      <td>
        <div class="annu-presta-cell">
          <span class="annu-presta-total">${stats.totalMassages}</span>
          ${pills ? `<div class="annu-pills">${pills}</div>` : ''}
          ${fidChip}
        </div>
      </td>
      <td class="ca-cell">${stats.revenusTotal.toFixed(2)} €</td>
      <td class="annu-muted">${stats.dernierMassage ? DataManager.formatDate(stats.dernierMassage) : '-'}</td>
      <td class="annu-muted">${client.telephone || '-'}</td>
      <td class="actions-cell">
        <button class="annu-icon-btn" title="Consulter" onclick="ClientServices.showClientDetails('${client.id}')">${_svgAction('eye')}</button>
        <button class="annu-icon-btn" title="Éditer" onclick="FormManager.editClient('${client.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn danger" title="Supprimer" onclick="FormManager.deleteClient('${client.id}')">${_svgAction('trash')}</button>
      </td>
    </tr>
  `;
}

// Générer une card compacte pour un prospect
function generateCompactProspectCard(prospect) {
  const tagsHtml = ClientServices.generateTagsHTML ? ClientServices.generateTagsHTML(prospect.tags, true, prospect.id, 'prospect') : '';

  return `
    <div class="client-card-compact prospect" onclick="ViewManager.toggleClientCard(this)">
      <div class="card-header">
        <span class="client-name">${prospect.prenom} ${prospect.nom}</span>
        <div class="badges">
          <span class="badge badge-prospect">${prospect.statut || 'Prospect'}</span>
          <span class="expand-icon">▼</span>
        </div>
      </div>
      <div class="card-details">
        ${prospect.telephone ? `<div class="info-row">📞 ${prospect.telephone}</div>` : ''}
        ${prospect.email ? `<div class="info-row">✉️ ${prospect.email}</div>` : ''}
        ${prospect.societe ? `<div class="info-row">🏢 ${prospect.societe}</div>` : ''}
        ${prospect.notes ? `<div class="info-row"><em>${prospect.notes}</em></div>` : ''}
        <div class="info-row">🏷️ ${tagsHtml || '<span style="color:#999;">Aucun tag</span>'}</div>
        <div class="card-actions" onclick="event.stopPropagation();">
          <button class="btn-primary" onclick="FormManager.convertToClient('${prospect.id}')">→ Client</button>
          <button class="btn-secondary" onclick="FormManager.editProspect('${prospect.id}')">Éditer</button>
          <button class="btn-danger" onclick="FormManager.deleteProspect('${prospect.id}')">Supprimer</button>
        </div>
      </div>
    </div>
  `;
}

// Générer une card compacte pour un collaborateur
function generateCompactCollaborateurCard(collaborateur) {
  const tagsHtml = ClientServices.generateTagsHTML ? ClientServices.generateTagsHTML(collaborateur.tags, true, collaborateur.id, 'collaborateur') : '';

  return `
    <div class="client-card-compact collaborateur" onclick="ViewManager.toggleClientCard(this)">
      <div class="card-header">
        <span class="client-name">${collaborateur.prenom} ${collaborateur.nom || ''}</span>
        <div class="badges">
          ${collaborateur.entreprise ? `<span class="badge badge-collab">${collaborateur.entreprise}</span>` : ''}
          <span class="expand-icon">▼</span>
        </div>
      </div>
      <div class="card-details">
        ${collaborateur.specialites ? `<div class="info-row">🎯 ${collaborateur.specialites}</div>` : ''}
        ${collaborateur.telephone ? `<div class="info-row">📞 ${collaborateur.telephone}</div>` : ''}
        ${collaborateur.email ? `<div class="info-row">✉️ ${collaborateur.email}</div>` : ''}
        ${collaborateur.notes ? `<div class="info-row"><em>${collaborateur.notes}</em></div>` : ''}
        <div class="info-row">🏷️ ${tagsHtml || '<span style="color:#999;">Aucun tag</span>'}</div>
        <div class="card-actions" onclick="event.stopPropagation();">
          <button class="btn-secondary" onclick="FormManager.editCollaborateur('${collaborateur.id}')">Éditer</button>
          <button class="btn-danger" onclick="FormManager.deleteCollaborateur('${collaborateur.id}')">Supprimer</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// v1.0.10.0 : RELANCES — remplace le fichier Suivi-Epilation-Elise.xlsx
// Suivi opt-in : Elise choisit QUI relancer, l'app calcule QUAND.
// ============================================================================

let relanceGroupeActif = null;

// Ordre d'urgence : ce qui demande une action remonte en haut.
const RELANCE_ORDRE_STATUT = {
  depassee: 0, bientot: 1, ajour: 2, inconnu: 3, relancee: 4, rdvprevu: 5
};

function _relanceGroupes() {
  const groupes = DataManager.getGroupesCategories().map(g => g.nom);
  // Un groupe archive peut encore porter des suivis : on ne le perd pas.
  DataManager.getAllRelances().forEach(r => {
    if (!groupes.includes(r.groupe)) groupes.push(r.groupe);
  });
  return groupes;
}

function updateRelancesDisplay() {
  const groupes = _relanceGroupes();
  if (!relanceGroupeActif || !groupes.includes(relanceGroupeActif)) {
    // Defaut : le groupe le plus suivi (en pratique Epilation)
    relanceGroupeActif = groupes.slice().sort((a, b) =>
      DataManager.getRelancesForGroupe(b).length - DataManager.getRelancesForGroupe(a).length
    )[0] || null;
  }
  _renderRelanceTabs(groupes);
  _renderRelanceList();
  updateRelanceBadges();
}

function setRelanceGroupe(groupe) {
  relanceGroupeActif = groupe;
  updateRelancesDisplay();
}

function _renderRelanceTabs(groupes) {
  const host = document.getElementById('relance-tabs');
  if (!host) return;
  host.innerHTML = groupes.map(g => {
    const items = DataManager.getRelancesForGroupe(g);
    const aAgir = items.filter(r => {
      const c = DataManager.getStatutRelance(r).cle;
      return c === 'depassee' || c === 'bientot';
    }).length;
    const actif = g === relanceGroupeActif ? ' active' : '';
    const badge = aAgir > 0
      ? `<span class="annu-etab-cnt relance-cnt-warn">${aAgir}</span>`
      : `<span class="annu-etab-cnt">${items.length}</span>`;
    return `<button class="annu-etab${actif}" onclick="ViewManager.setRelanceGroupe('${g.replace(/'/g, "\\'")}')">${g} ${badge}</button>`;
  }).join('');
}

function _renderRelanceList() {
  const host = document.getElementById('relance-list-host');
  if (!host) return;
  if (!relanceGroupeActif) {
    host.innerHTML = '<div class="annu-empty">Aucun groupe de prestations configuré.</div>';
    return;
  }

  const items = DataManager.getRelancesForGroupe(relanceGroupeActif)
    .map(r => ({ r, statut: DataManager.getStatutRelance(r), date: DataManager.getDateRelance(r) }))
    .sort((a, b) => {
      const oa = RELANCE_ORDRE_STATUT[a.statut.cle] ?? 9;
      const ob = RELANCE_ORDRE_STATUT[b.statut.cle] ?? 9;
      if (oa !== ob) return oa - ob;
      return (a.date || '9999').localeCompare(b.date || '9999');
    });

  if (!items.length) {
    host.innerHTML = `
      <div class="annu-empty">
        <p>Aucune cliente suivie en <strong>${relanceGroupeActif}</strong>.</p>
        <p class="annu-empty-sub">Clique sur « Suivre une cliente » pour en ajouter une.</p>
      </div>`;
    return;
  }

  host.innerHTML = `
    <div class="relance-scope">
      Le suivi porte sur <strong>toutes les prestations ${relanceGroupeActif}</strong> :
      n'importe laquelle relance le compteur. Les zones ci-dessous sont un simple mémo.
    </div>
    <div class="table-container annu-tablewrap">
      <table class="clients-table annu-table">
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Zones / mémo</th>
            <th>Dernier RDV</th>
            <th>Relance prévue</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${items.map(_relanceRow).join('')}</tbody>
      </table>
    </div>`;
}

function _relanceRow({ r, statut, date }) {
  const client = DataManager.getClientById(r.clientId);
  if (!client) return '';
  const nom = `${client.prenom || ''} ${client.nom || ''}`.trim();
  const dernier = DataManager.getDernierRdvRelance(r);
  const notes = (client.notes || '').replace(/\s+/g, ' ').trim();
  const tronque = notes.length > 70;
  const notesCourt = tronque ? notes.slice(0, 70) + '…' : notes;
  const esc = s => String(s || '').replace(/"/g, '&quot;');

  const dateTxt = date
    ? DataManager.formatDate(date) + (r.dateRelanceOverride ? ' <span class="relance-manual" title="Date fixée manuellement">✎</span>' : '')
    : '<span class="annu-tel empty">—</span>';
  const statutTxt = statut.cle === 'rdvprevu'
    ? `${statut.icone} ${statut.label}<div class="relance-substat">le ${DataManager.formatDate(statut.date)}</div>`
    : `${statut.icone} ${statut.label}`;

  const telClean = (client.telephone || '').replace(/[^0-9+]/g, '');
  const btnTel = telClean
    ? `<a class="annu-icon-btn" href="tel:${telClean}" title="Appeler ${esc(client.telephone)}">${_svgPhone()}</a>`
    : '';
  const btnRelancee = r.relancee
    ? `<button class="annu-icon-btn" title="Annuler « relancée »" onclick="ViewManager.relanceAnnuler('${r.id}')">↩️</button>`
    : `<button class="annu-icon-btn" title="Marquer comme relancée" onclick="ViewManager.relanceMarquer('${r.id}')">✅</button>`;

  return `
    <tr>
      <td class="annu-cname-cell" onclick="ClientServices.showClientDetails('${r.clientId}')">
        <div class="annu-cname">${nom}</div>
        ${notesCourt ? `<div class="annu-csub">${notesCourt}${tronque
          ? ` <button type="button" class="relance-note-more" title="Voir la note complète"
                 onclick="event.stopPropagation();ViewManager.showRelanceNotesModal('${r.clientId}')">voir tout</button>`
          : ''}</div>` : ''}
      </td>
      <td><span class="relance-precisions">${r.precisions || '<span class="annu-tel empty">—</span>'}</span>
          <div class="relance-interval">tous les ${r.intervalleJours} j</div></td>
      <td>${dernier ? DataManager.formatDate(dernier) : '<span class="annu-tel empty">—</span>'}</td>
      <td>${dateTxt}</td>
      <td><span class="relance-statut" style="color:${statut.couleur};">${statutTxt}</span></td>
      <td class="annu-actions">
        ${btnTel}
        <button class="annu-icon-btn" title="Préparer un SMS" onclick="ViewManager.showRelanceSmsModal('${r.id}')">💬</button>
        ${btnRelancee}
        <button class="annu-icon-btn" title="Modifier le suivi" onclick="ViewManager.showEditRelanceModal('${r.id}')">${_svgAction('edit')}</button>
        <button class="annu-icon-btn del" title="Retirer du suivi" onclick="ViewManager.relanceRetirer('${r.id}')">${_svgAction('trash')}</button>
      </td>
    </tr>`;
}

function updateRelanceBadges() {
  const n = DataManager.getNbRelancesAAgir();
  ['nav-relance-badge', 'nav-relance-badge-m'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = n > 0 ? n : '';
    el.style.display = n > 0 ? '' : 'none';
  });
}

// ----- Pre-remplissage des precisions : les soins du dernier RDV du groupe -----
function _relancePrefillPrecisions(clientId, groupe) {
  const dernier = DataManager.getDernierRdvGroupe(clientId, groupe);
  if (!dernier) return '';
  const noms = DataManager.getAllPrestations()
    .filter(p => p.clientId === clientId && p.date === dernier)
    .filter(p => DataManager.getGroupeForSoinId(p.soinId || p.type) === groupe)
    .map(p => DataManager.getDisplayNameForType(p.soinId || p.type) || p.type)
    .filter(Boolean);
  return [...new Set(noms)].join(' + ');
}

// ----- Modal : ajouter un suivi -----
function showAddRelanceModal() {
  const groupes = _relanceGroupes();
  const clients = DataManager.getAllClients()
    .slice()
    .sort((a, b) => `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`, 'fr'));

  const html = `
    <h3 style="margin:0 0 1rem 0;">Suivre une cliente en relance</h3>
    <div class="form-group">
      <label>Groupe de prestations</label>
      <select id="relance-groupe" onchange="ViewManager.onRelanceFormChange()">
        ${groupes.map(g => `<option value="${g}"${g === relanceGroupeActif ? ' selected' : ''}>${g}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label>Cliente</label>
      <select id="relance-client" onchange="ViewManager.onRelanceFormChange()">
        <option value="">— Choisir —</option>
        ${clients.map(c => `<option value="${c.id}">${(c.prenom || '') + ' ' + (c.nom || '')}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label>Zones / mémo <span style="font-weight:normal;color:var(--text-light);">(pré-rempli, modifiable — n'influence pas le calcul)</span></label>
      <input type="text" id="relance-precisions" placeholder="Ex : Maillot intégral + aisselles">
    </div>
    <div class="form-group">
      <label>Relance tous les… (jours)</label>
      <input type="number" id="relance-intervalle" value="28" min="1" max="365">
    </div>
    <div id="relance-form-info" class="relance-info"></div>
    <div style="display:flex;gap:0.5rem;margin-top:1rem;">
      <button class="btn-primary" onclick="ViewManager.saveNewRelance(this)">Ajouter au suivi</button>
      <button class="btn-secondary" onclick="closeModal()">Annuler</button>
    </div>`;
  showModal('relance-add-modal', html);
}

function onRelanceFormChange() {
  const clientId = document.getElementById('relance-client')?.value;
  const groupe = document.getElementById('relance-groupe')?.value;
  const info = document.getElementById('relance-form-info');
  const champPrecisions = document.getElementById('relance-precisions');
  if (!clientId || !groupe) { if (info) info.innerHTML = ''; return; }

  const existante = DataManager.getRelanceForClient(clientId, groupe);
  if (existante) {
    if (info) info.innerHTML = `<span style="color:#c0504d;">Cette cliente est déjà suivie en ${groupe}.</span>`;
    return;
  }
  const dernier = DataManager.getDernierRdvGroupe(clientId, groupe);
  if (champPrecisions && !champPrecisions.dataset.touched) {
    champPrecisions.value = _relancePrefillPrecisions(clientId, groupe);
    champPrecisions.oninput = () => { champPrecisions.dataset.touched = '1'; };
  }
  if (info) {
    info.innerHTML = dernier
      ? `Dernier RDV ${groupe} : <strong>${DataManager.formatDate(dernier)}</strong>`
      : `<span style="color:#e08a3c;">Aucune prestation ${groupe} en base — la date de relance devra être saisie à la main.</span>`;
  }
}

async function saveNewRelance(btn) {
  const clientId = document.getElementById('relance-client')?.value;
  const groupe = document.getElementById('relance-groupe')?.value;
  const precisions = document.getElementById('relance-precisions')?.value || '';
  const intervalle = parseInt(document.getElementById('relance-intervalle')?.value) || 28;
  if (!clientId) { alert('Choisis une cliente.'); return; }

  await window.withButtonLoading(btn, async () => {
    await DataManager.addRelance(clientId, groupe, { precisions, intervalleJours: intervalle });
    closeModal();
    relanceGroupeActif = groupe;
    updateRelancesDisplay();
  }, { loadingText: 'Ajout…' });
}

// ----- Modal : note complete de la cliente -----
function showRelanceNotesModal(clientId) {
  const client = DataManager.getClientById(clientId);
  if (!client) return;
  const nom = `${client.prenom || ''} ${client.nom || ''}`.trim();
  const notes = (client.notes || '').trim();
  const escHtml = s => String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const html = `
    <h3 style="margin:0 0 0.25rem 0;">${escHtml(nom)}</h3>
    <p style="margin:0 0 1rem 0;color:var(--text-light);font-size:0.88rem;">Notes de la fiche cliente</p>
    <div class="relance-notes-full">${notes ? escHtml(notes).replace(/\n/g, '<br>') : '<em>Aucune note</em>'}</div>
    <div style="display:flex;gap:0.5rem;margin-top:1rem;">
      <button class="btn-primary" onclick="closeModal();ClientServices.showClientDetails('${clientId}')">Ouvrir la fiche</button>
      <button class="btn-secondary" onclick="closeModal()">Fermer</button>
    </div>`;
  showModal('relance-notes-modal', html);
}

// ----- Modal : editer un suivi -----
function showEditRelanceModal(id) {
  const r = DataManager.getRelanceById(id);
  if (!r) return;
  const client = DataManager.getClientById(r.clientId);
  const nom = client ? `${client.prenom || ''} ${client.nom || ''}`.trim() : '';
  const auto = DataManager.getDernierRdvGroupe(r.clientId, r.groupe);
  const esc = s => String(s || '').replace(/"/g, '&quot;');

  const html = `
    <h3 style="margin:0 0 0.25rem 0;">${nom}</h3>
    <p style="margin:0 0 1rem 0;color:var(--text-light);font-size:0.9rem;">Suivi ${r.groupe}</p>
    <div class="form-group">
      <label>Zones / mémo</label>
      <input type="text" id="relance-e-precisions" value="${esc(r.precisions)}">
    </div>
    <div class="form-group">
      <label>Relance tous les… (jours)</label>
      <input type="number" id="relance-e-intervalle" value="${r.intervalleJours}" min="1" max="365">
    </div>
    <div class="form-group">
      <label>Dernier RDV — surcharge <span style="font-weight:normal;color:var(--text-light);">(vide = calculé : ${auto ? DataManager.formatDate(auto) : 'aucun'})</span></label>
      <input type="date" id="relance-e-dernier" value="${r.dernierRdvOverride || ''}">
    </div>
    <div class="form-group">
      <label>Date de relance — surcharge <span style="font-weight:normal;color:var(--text-light);">(vide = calculée)</span></label>
      <input type="date" id="relance-e-date" value="${r.dateRelanceOverride || ''}">
    </div>
    <div style="display:flex;gap:0.5rem;margin-top:1rem;">
      <button class="btn-primary" onclick="ViewManager.saveEditRelance('${id}', this)">Enregistrer</button>
      <button class="btn-secondary" onclick="closeModal()">Annuler</button>
    </div>`;
  showModal('relance-edit-modal', html);
}

async function saveEditRelance(id, btn) {
  await window.withButtonLoading(btn, async () => {
    await DataManager.updateRelance(id, {
      precisions: document.getElementById('relance-e-precisions')?.value || '',
      intervalleJours: parseInt(document.getElementById('relance-e-intervalle')?.value) || 28,
      dernierRdvOverride: document.getElementById('relance-e-dernier')?.value || '',
      dateRelanceOverride: document.getElementById('relance-e-date')?.value || ''
    });
    closeModal();
    updateRelancesDisplay();
  }, { loadingText: 'Enregistrement…' });
}

// ----- Actions -----
async function relanceMarquer(id) {
  await DataManager.marquerRelancee(id);
  updateRelancesDisplay();
}
async function relanceAnnuler(id) {
  await DataManager.annulerRelancee(id);
  updateRelancesDisplay();
}
async function relanceRetirer(id) {
  const r = DataManager.getRelanceById(id);
  const client = r ? DataManager.getClientById(r.clientId) : null;
  const nom = client ? `${client.prenom || ''} ${client.nom || ''}`.trim() : 'cette cliente';
  if (!confirm(`Retirer ${nom} du suivi ${r?.groupe} ?\n\nSes prestations et sa fiche ne sont pas touchées.`)) return;
  await DataManager.deleteRelanceById(id);
  updateRelancesDisplay();
}

// ----- Modal SMS -----
function showRelanceSmsModal(id) {
  const r = DataManager.getRelanceById(id);
  if (!r) return;
  const client = DataManager.getClientById(r.clientId);
  const message = DataManager.buildRelanceSms(r);
  const tel = (client?.telephone || '').replace(/[^0-9+]/g, '');
  const nom = client ? `${client.prenom || ''} ${client.nom || ''}`.trim() : '';

  const html = `
    <h3 style="margin:0 0 0.25rem 0;">SMS pour ${nom}</h3>
    <p style="margin:0 0 1rem 0;color:var(--text-light);font-size:0.9rem;">
      ${tel ? client.telephone : 'Aucun téléphone renseigné'} · relis et modifie avant d'envoyer
    </p>
    <div class="form-group">
      <textarea id="relance-sms-text" rows="6" style="width:100%;font-family:inherit;">${message}</textarea>
    </div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem;">
      <button class="btn-secondary" onclick="ViewManager.copyRelanceSms(this)">📋 Copier</button>
      ${tel ? `<a class="btn-primary" style="text-decoration:none;display:inline-flex;align-items:center;"
          onclick="ViewManager.openRelanceSms('${tel}')">📱 Ouvrir SMS</a>` : ''}
      <button class="btn-primary" onclick="ViewManager.relanceMarquerDepuisSms('${id}', this)">✅ Marquer relancée</button>
      <button class="btn-secondary" onclick="closeModal()">Fermer</button>
    </div>
    <p style="margin:1rem 0 0 0;color:var(--text-light);font-size:0.82rem;">
      L'application n'envoie jamais de SMS toute seule : elle prépare le message, tu l'envoies depuis ton téléphone.
    </p>`;
  showModal('relance-sms-modal', html);
}

function copyRelanceSms(btn) {
  const txt = document.getElementById('relance-sms-text')?.value || '';
  navigator.clipboard.writeText(txt).then(() => {
    const old = btn.textContent;
    btn.textContent = '✅ Copié !';
    setTimeout(() => { btn.textContent = old; }, 1500);
  }).catch(() => alert('Copie impossible — sélectionne le texte manuellement.'));
}

function openRelanceSms(tel) {
  const txt = document.getElementById('relance-sms-text')?.value || '';
  // iOS veut &body=, Android ?body= : le separateur ci-dessous marche sur les deux.
  window.location.href = `sms:${tel}${/iPhone|iPad|iPod|Mac/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(txt)}`;
}

async function relanceMarquerDepuisSms(id, btn) {
  await window.withButtonLoading(btn, async () => {
    await DataManager.marquerRelancee(id);
    closeModal();
    updateRelancesDisplay();
  }, { loadingText: '…' });
}

// ----- Modal : modeles de SMS -----
function showRelanceSmsTemplatesModal() {
  const templates = DataManager.getRelanceSmsTemplates();
  const groupes = _relanceGroupes();
  const esc = s => String(s || '').replace(/</g, '&lt;');

  const html = `
    <h3 style="margin:0 0 0.5rem 0;">Modèles de SMS</h3>
    <p style="margin:0 0 1rem 0;color:var(--text-light);font-size:0.88rem;">
      Variables disponibles : <code>{prenom}</code>, <code>{nom}</code>, <code>{dernierRdv}</code>, <code>{precisions}</code>
    </p>
    ${groupes.map((g, i) => `
      <div class="form-group">
        <label>${g}</label>
        <textarea id="relance-tpl-${i}" data-groupe="${g}" rows="4" style="width:100%;font-family:inherit;">${esc(templates[g] || '')}</textarea>
      </div>`).join('')}
    <div style="display:flex;gap:0.5rem;margin-top:1rem;">
      <button class="btn-primary" onclick="ViewManager.saveRelanceSmsTemplates(this)">Enregistrer</button>
      <button class="btn-secondary" onclick="closeModal()">Annuler</button>
    </div>`;
  showModal('relance-tpl-modal', html);
}

async function saveRelanceSmsTemplates(btn) {
  await window.withButtonLoading(btn, async () => {
    const templates = {};
    document.querySelectorAll('[id^="relance-tpl-"]').forEach(ta => {
      templates[ta.dataset.groupe] = ta.value;
    });
    await DataManager.setRelanceSmsTemplates(templates);
    closeModal();
  }, { loadingText: 'Enregistrement…' });
}

// ============================================================================
// v1.0.14.0 : ONGLETS DE LA PAGE ANALYTICS
// La page empilait 14 sections sur 3358 px (4,1 ecrans sur mobile). Les memes
// blocs sont repartis en 4 vues. Rien n'est recalcule : on masque et on affiche.
// ============================================================================

const ANALYTICS_ONGLET_DEFAUT = 'ov';

function setAnalyticsTab(cle) {
  const panneau = document.querySelector('[data-ana-panel="' + cle + '"]');
  if (!panneau) {
    console.warn('Onglet Analytics inconnu :', cle);
    return;
  }

  document.querySelectorAll('.ana-tab').forEach(b => {
    const actif = b.dataset.ana === cle;
    b.classList.toggle('active', actif);
    b.setAttribute('aria-selected', String(actif));
  });
  document.querySelectorAll('.ana-panel').forEach(p => {
    p.classList.toggle('active', p.dataset.anaPanel === cle);
  });

  // ApexCharts rendu dans un panneau masque calcule une largeur de 0 : les
  // graphiques apparaissent alors ecrases ou vides. L'evenement resize leur
  // fait reprendre les dimensions reelles une fois le panneau visible.
  setTimeout(() => window.dispatchEvent(new Event('resize')), 60);

  // Preference d'affichage locale a l'appareil : localStorage suffit et evite
  // un aller-retour reseau vers Supabase a chaque clic sur un onglet.
  try { localStorage.setItem('analyticsActiveTab', cle); } catch (e) {}
}

function restoreAnalyticsTab() {
  let cle = ANALYTICS_ONGLET_DEFAUT;
  try {
    const stocke = localStorage.getItem('analyticsActiveTab');
    if (stocke && document.querySelector('[data-ana-panel="' + stocke + '"]')) cle = stocke;
  } catch (e) {}
  setAnalyticsTab(cle);
}

window.genererSuiviBonCadeau = genererSuiviBonCadeau; // v1.5.0.0 (fiche du bon)
window.ViewManager = {
  // Navigation
  showTab,
  setAnalyticsTab,
  restoreAnalyticsTab,

  // v1.0.10.0 : relances
  updateRelancesDisplay,
  setRelanceGroupe,
  // v1.2.0.0 : encart du tableau de bord
  renderRelancesAPrevoir,
  ouvrirOngletRelances,
  updateRelanceBadges,
  showAddRelanceModal,
  onRelanceFormChange,
  saveNewRelance,
  showEditRelanceModal,
  saveEditRelance,
  relanceMarquer,
  relanceAnnuler,
  relanceRetirer,
  showRelanceNotesModal,
  showRelanceSmsModal,
  copyRelanceSms,
  openRelanceSms,
  relanceMarquerDepuisSms,
  showRelanceSmsTemplatesModal,
  saveRelanceSmsTemplates,

  // Dashboard
  updateDashboard,
  toggleCustomizeMode,
  saveDashboardConfig,
  resetDashboardConfig,
  toggleKpiVisibility,
  // v1.0.8.0 : nouveaux onglets stats par groupe
  renderStatsTabs,
  switchStatsTab,
  // v1.0.9.0 : section clients a feliciter
  renderFideliteSection,
  // v1.0.8.2 : drag&drop par lignes + breakdowns repliables
  addStatsRow,
  resetStatsLayout,
  toggleBreakdown,
  _statsCardDragStart,
  _statsCardDragEnd,
  _statsCardDragOver,
  _statsCardDrop,
  _statsRowDragOver,
  _statsRowDrop,
  _statsRowDragLeave,
  _statsRowAddDragOver,
  _statsRowAddDrop,

  // Drag & Drop
  handleDragStart,
  handleDragOver,
  handleDrop,
  handleDragEnd,

  // Calendrier
  updateCalendar,
  previousMonth,
  nextMonth,
  toggleJourInstitut,

  // Tables et vues
  updatePrestationsTable,
  updateClientsDisplay,
  updateDepensesDisplay,

  // Collaborateurs
  updateCollaborateursList,
  generateFallbackTagsHTML,
  getTagColor,

  // Recherche clients avec suppression
  displayFilteredClients,

  // Filtre par ville
  filterByVille,
  applyVilleFilter,
  // v1.0.9.2 : filtre par groupe de prestation
  setAnnuaireGroupeFilter,
  // v1.0.9.4 : annuaire unifie (onglets entite)
  setAnnuaireEntity,
  renderAnnuaire,

  // Bons Cadeaux
  updateBonsCadeauxDisplay,

  // Gestion des vues Annuaire
  initAnnuaireViewControls,
  setViewMode,
  toggleSection,
  setSortMode,
  toggleClientCard,
  generateSortableTableHeaders
};

// Fonctions globales
window.handleDragStart = handleDragStart;
window.handleDragOver = handleDragOver;
window.handleDrop = handleDrop;
window.handleDragEnd = handleDragEnd;
window.toggleKpiVisibility = toggleKpiVisibility;
window.duplicatePrestation = duplicatePrestation;

console.log('✅ View Manager avec collaborateurs propres (sans bouton Appeler + Tags unifié) chargé');