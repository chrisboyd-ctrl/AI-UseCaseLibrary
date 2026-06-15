// ===== STATE =====
let formTags = [];
let activeFilters = { status: 'all', function: 'all', model: 'all', risk: 'all' };
let currentView = 'grid';
let searchQuery = '';
let searchDebounce = null;
let activeMainView = 'marketplace';
let selectedGovAgentId = null;
let govActivityLog = [];

// ===== PERSISTENCE =====
// `agents` (the seed) is defined in data.js. On load we replace it with any
// saved state from localStorage; on every change we write back.
const STORAGE_KEY = 'nrg-ai-tracker-v1';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ agents, govActivityLog }));
  } catch (e) {
    console.warn('Could not save state:', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.agents) && saved.agents.length) agents = saved.agents;
    if (Array.isArray(saved.govActivityLog)) govActivityLog = saved.govActivityLog;
  } catch (e) {
    console.warn('Could not load saved state, using defaults:', e);
  }
}

function resetDemoData() {
  if (!confirm('Reset all data back to the original demo set? This clears any submitted use cases and governance changes.')) return;
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  location.reload();
}

// ===== VIEW SWITCHING =====
function showMainView(view) {
  activeMainView = view;

  ['marketplace', 'governance', 'analytics'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('active', t === view);
  });

  document.getElementById('heroSection').style.display       = view === 'marketplace' ? '' : 'none';
  document.getElementById('marketplaceLayout').style.display = view === 'marketplace' ? '' : 'none';
  document.getElementById('governanceView').style.display    = view === 'governance'  ? '' : 'none';
  document.getElementById('analyticsView').style.display     = view === 'analytics'   ? '' : 'none';

  if (view === 'governance') renderGovernanceQueue();
  if (view === 'analytics')  renderAnalytics();
}

// ===== SEMANTIC SEARCH =====
function computeSemanticScore(agent, query) {
  if (!query || query.trim() === '') return 1;
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter(w => w.length > 2);

  let score = 0;
  const searchFields = [
    agent.name.toLowerCase(),
    agent.description.toLowerCase(),
    agent.owner.toLowerCase(),
    (agent.tags || []).join(' ').toLowerCase(),
    (agent.semanticKeywords || []).join(' ').toLowerCase(),
    agent.function.toLowerCase(),
    (agent.inputs || '').toLowerCase(),
    (agent.outputs || '').toLowerCase()
  ].join(' ');

  if (searchFields.includes(q)) score += 50;

  for (const word of words) {
    if (agent.name.toLowerCase().includes(word)) score += 20;
    if ((agent.semanticKeywords || []).some(k => k.toLowerCase().includes(word))) score += 15;
    if (agent.description.toLowerCase().includes(word)) score += 10;
    if ((agent.tags || []).some(t => t.toLowerCase().includes(word))) score += 12;
    if (searchFields.includes(word)) score += 5;
  }

  for (const word of words) {
    if (word.length >= 4) {
      const partial = word.substring(0, Math.floor(word.length * 0.7));
      if (searchFields.includes(partial)) score += 3;
    }
  }

  return score;
}

function getMatchPercent(score) {
  if (score <= 0) return 0;
  return Math.min(99, Math.round(20 + (score / 80) * 79));
}

// ===== RENDER MARKETPLACE =====
function renderAgents() {
  const container = document.getElementById('agentsContainer');
  container.className = currentView === 'grid' ? 'agents-grid' : 'agents-list';

  let filtered = agents.filter(a => {
    if (activeFilters.status !== 'all' && a.status !== activeFilters.status) return false;
    if (activeFilters.function !== 'all' && a.function !== activeFilters.function) return false;
    if (activeFilters.model !== 'all' && a.model !== activeFilters.model) return false;
    if (activeFilters.risk !== 'all' && a.risk !== activeFilters.risk) return false;
    return true;
  });

  if (searchQuery.trim()) {
    filtered = filtered.map(a => ({ ...a, _score: computeSemanticScore(a, searchQuery) }));
    filtered = filtered.filter(a => a._score > 0);
    filtered.sort((a, b) => b._score - a._score);
    document.getElementById('resultsInfo').classList.add('visible');
    document.getElementById('resultsText').textContent =
      `Found ${filtered.length} use case${filtered.length !== 1 ? 's' : ''} matching "${searchQuery}" — sorted by relevance`;
  } else {
    filtered = filtered.map(a => ({ ...a, _score: 0 }));
    document.getElementById('resultsInfo').classList.remove('visible');
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon">🔍</div>
        <div class="empty-title">No use cases found</div>
        <p>Try adjusting your search or filters, or <a href="#" onclick="openSubmitModal()" style="color:var(--accent)">submit a new one</a></p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(agent => renderCard(agent)).join('');
}

function renderCard(agent) {
  const matchPct = searchQuery.trim() ? getMatchPercent(agent._score) : 0;
  const iconBg = FUNCTION_COLORS[agent.function] || '#4f7cff';

  return `
    <div class="agent-card" data-status="${agent.status}" onclick="openDetail(${agent.id})">
      ${matchPct > 0 ? `<div class="match-indicator visible">▲ ${matchPct}% match</div>` : ''}
      <div class="card-top">
        <div style="display:flex;align-items:flex-start;gap:12px;flex:1;min-width:0">
          <div class="agent-icon" style="background:${iconBg}22;border:1px solid ${iconBg}44">${agent.icon}</div>
          <div style="min-width:0">
            <div class="agent-name">${agent.name}</div>
            <div class="agent-owner">${agent.owner}</div>
          </div>
        </div>
        <div class="status-badge status-${agent.status}">${agent.status}</div>
      </div>
      <div class="agent-description">${agent.description.substring(0, 120)}${agent.description.length > 120 ? '...' : ''}</div>
      <div class="tag-row">
        ${agent.tags.slice(0, 4).map(t => `<span class="tag">${t}</span>`).join('')}
      </div>
      <div class="card-footer">
        <div class="card-meta">
          <span class="meta-item">⚡ ${agent.model.toUpperCase()}</span>
          <span class="meta-item">📊 ${agent.usageCount} uses</span>
        </div>
        <div class="score-bar">
          <span class="score-label">Maturity</span>
          <span class="score-value">${agent.maturity}%</span>
        </div>
      </div>
    </div>`;
}

// ===== DETAIL MODAL =====
function openDetail(id) {
  const agent = agents.find(a => a.id === id);
  if (!agent) return;

  const similar = findSimilarAgents(agent, 3);
  const riskColor = { low: 'risk-low', medium: 'risk-medium', high: 'risk-high' }[agent.risk];
  const riskWidth = { low: '25', medium: '60', high: '90' }[agent.risk];
  const iconBg = FUNCTION_COLORS[agent.function] || '#4f7cff';

  document.getElementById('detailContent').innerHTML = `
    <div class="detail-header">
      <div class="detail-icon" style="background:${iconBg}22;border:1px solid ${iconBg}44">${agent.icon}</div>
      <div>
        <div class="detail-title">${agent.name}</div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
          <span class="status-badge status-${agent.status}">${agent.status}</span>
          <span style="font-size:12px;color:var(--text-muted)">${agent.ownerTeam} · ${agent.owner}</span>
          <span style="font-size:12px;color:var(--text-dim)">Updated ${agent.lastUpdated}</span>
        </div>
      </div>
    </div>

    <div class="detail-full">
      <div class="detail-section-title">Description</div>
      <div class="detail-section-content">${agent.description}</div>
    </div>

    <div class="detail-grid">
      <div class="detail-section">
        <div class="detail-section-title">Inputs</div>
        <div class="detail-section-content">${agent.inputs}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-title">Outputs</div>
        <div class="detail-section-content">${agent.outputs}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-title">Integrations</div>
        <div class="chip-list">${agent.integrations.map(i => `<span class="tag">${i}</span>`).join('')}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-title">Risk Assessment</div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <span class="detail-section-content">${agent.risk.charAt(0).toUpperCase() + agent.risk.slice(1)} Risk</span>
          <span style="font-size:11px;color:var(--text-dim)">Model: ${agent.model.toUpperCase()}</span>
        </div>
        <div class="risk-bar"><div class="risk-fill ${riskColor}" style="width:${riskWidth}%"></div></div>
      </div>
    </div>

    <div class="detail-full">
      <div class="detail-section-title">Business Value</div>
      <div class="detail-section-content" style="color:var(--accent2)">${agent.value}</div>
      <div style="display:flex;align-items:center;gap:24px;margin-top:12px">
        <div><span style="font-size:22px;font-family:'Syne',sans-serif;font-weight:700">${agent.maturity}%</span><span style="font-size:11px;color:var(--text-muted);margin-left:4px">Maturity</span></div>
        <div><span style="font-size:22px;font-family:'Syne',sans-serif;font-weight:700">${agent.usageCount}</span><span style="font-size:11px;color:var(--text-muted);margin-left:4px">Deployments</span></div>
        <div><span class="tag" style="font-size:11px">${agent.function.toUpperCase()}</span></div>
      </div>
    </div>

    ${similar.length > 0 ? `
    <div class="similar-section">
      <div class="similar-title">Similar Use Cases</div>
      <div class="similar-list">
        ${similar.map(s => `
          <div class="similar-card" onclick="event.stopPropagation();openDetail(${s.id})">
            <div style="font-size:18px;margin-bottom:6px">${s.icon}</div>
            <div class="similar-card-name">${s.name}</div>
            <div class="similar-card-match">▲ ${s.matchPct}% similar</div>
            <div style="margin-top:6px"><span class="status-badge status-${s.status}">${s.status}</span></div>
          </div>`).join('')}
      </div>
    </div>` : ''}
  `;

  document.getElementById('detailModal').classList.add('open');
}

function findSimilarAgents(agent, n) {
  const keywords = [...(agent.semanticKeywords || []), ...(agent.tags || []), agent.function, agent.model];
  return agents
    .filter(a => a.id !== agent.id)
    .map(a => {
      const aKeywords = [...(a.semanticKeywords || []), ...(a.tags || []), a.function, a.model];
      const overlap = keywords.filter(k =>
        aKeywords.some(ak => ak.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(ak.toLowerCase()))
      ).length;
      return { ...a, _sim: overlap };
    })
    .sort((a, b) => b._sim - a._sim)
    .slice(0, n)
    .map(a => ({ ...a, matchPct: Math.min(95, Math.round(30 + (a._sim / keywords.length) * 65)) }));
}

// ===== SEARCH =====
function handleSearch(val) {
  searchQuery = val;
  clearTimeout(searchDebounce);
  if (val.trim()) {
    document.getElementById('loadingDots').classList.add('active');
    searchDebounce = setTimeout(() => {
      document.getElementById('loadingDots').classList.remove('active');
      renderAgents();
    }, 350);
  } else {
    document.getElementById('loadingDots').classList.remove('active');
    renderAgents();
  }
}

function triggerSearch() {
  searchQuery = document.getElementById('searchInput').value;
  document.getElementById('loadingDots').classList.remove('active');
  renderAgents();
}

function fillSearch(q) {
  document.getElementById('searchInput').value = q;
  handleSearch(q);
}

// ===== FILTERS =====
function setFilter(type, value, el) {
  activeFilters[type] = value;
  const groupId = { status: 'statusFilters', function: 'functionFilters', model: 'modelFilters' }[type];
  if (groupId) {
    document.getElementById(groupId).querySelectorAll('.filter-item').forEach(i => i.classList.remove('active'));
  } else {
    el.closest('.filter-group').querySelectorAll('.filter-item').forEach(i => i.classList.remove('active'));
  }
  el.classList.add('active');
  renderAgents();
}

// ===== VIEWS =====
function setView(v) {
  currentView = v;
  document.getElementById('gridBtn').classList.toggle('active', v === 'grid');
  document.getElementById('listBtn').classList.toggle('active', v === 'list');
  renderAgents();
}

// ===== MODALS =====
function openSubmitModal() {
  formTags = [];
  document.getElementById('tagInputWrap').querySelectorAll('.tag-pill').forEach(e => e.remove());
  ['f_name', 'f_owner', 'f_desc', 'f_inputs', 'f_outputs', 'f_integrations', 'f_icon'].forEach(id => {
    document.getElementById(id).value = '';
  });
  ['f_function', 'f_model', 'f_risk'].forEach(id => {
    document.getElementById(id).selectedIndex = 0;
  });
  document.getElementById('submitModal').classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) e.target.classList.remove('open');
});

// ===== TAGS =====
function handleTagInput(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const val = e.target.value.trim().replace(',', '');
    if (val && !formTags.includes(val)) {
      formTags.push(val);
      addTagPill(val);
    }
    e.target.value = '';
  }
}

function addTagPill(tag) {
  const wrap = document.getElementById('tagInputWrap');
  const input = document.getElementById('tagInput');
  const pill = document.createElement('div');
  pill.className = 'tag-pill';
  pill.innerHTML = `${tag}<button type="button" onclick="removeTag('${tag}',this)">×</button>`;
  wrap.insertBefore(pill, input);
}

function removeTag(tag, btn) {
  formTags = formTags.filter(t => t !== tag);
  btn.parentElement.remove();
}

// ===== SUBMIT =====
function submitAgent() {
  const name  = document.getElementById('f_name').value.trim();
  const owner = document.getElementById('f_owner').value.trim();
  const desc  = document.getElementById('f_desc').value.trim();
  const func  = document.getElementById('f_function').value;
  const model = document.getElementById('f_model').value;
  const risk  = document.getElementById('f_risk').value;

  if (!name || !owner || !desc || !func || !model || !risk) {
    alert('Please fill in all required fields (*)');
    return;
  }

  const newAgent = {
    id: agents.length + 1,
    name, owner,
    ownerTeam: func.charAt(0).toUpperCase() + func.slice(1),
    icon: document.getElementById('f_icon').value.trim() || '🤖',
    status: document.getElementById('f_status').value,
    function: func, model, risk,
    description: desc,
    inputs: document.getElementById('f_inputs').value || 'Not specified',
    outputs: document.getElementById('f_outputs').value || 'Not specified',
    integrations: (document.getElementById('f_integrations').value || '').split(',').map(s => s.trim()).filter(Boolean),
    tags: [...formTags, func, model],
    maturity: 10,
    usageCount: 0,
    lastUpdated: 'Jun 2025',
    value: 'Pending evaluation',
    semanticKeywords: [...formTags, ...name.toLowerCase().split(' '), ...desc.toLowerCase().split(' ')].filter(w => w.length > 3)
  };

  agents.push(newAgent);
  saveState();
  updateStats();
  closeModal('submitModal');
  renderAgents();
  showToast(`"${name}" submitted for review!`);
}

// ===== STATS =====
function updateStats() {
  document.getElementById('statTotal').textContent = agents.length;
  document.getElementById('statApproved').textContent = agents.filter(a => a.status === 'approved').length;
  document.getElementById('statPilot').textContent = agents.filter(a => a.status === 'pilot').length;
  document.getElementById('statExperimental').textContent = agents.filter(a => a.status === 'experimental').length;
  document.getElementById('fc-all').textContent = agents.length;
  document.getElementById('fc-approved').textContent = agents.filter(a => a.status === 'approved').length;
  document.getElementById('fc-pilot').textContent = agents.filter(a => a.status === 'pilot').length;
  document.getElementById('fc-experimental').textContent = agents.filter(a => a.status === 'experimental').length;
  document.getElementById('fc-restricted').textContent = agents.filter(a => a.status === 'restricted').length;
  document.getElementById('fc-deprecated').textContent = agents.filter(a => a.status === 'deprecated').length;
  document.getElementById('statBUs').textContent = new Set(agents.map(a => a.ownerTeam)).size;
}

// ===== TOAST =====
function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
}

// ===== GOVERNANCE =====
function renderGovernanceQueue() {
  const priority = { experimental: 0, restricted: 1, pilot: 2, approved: 3, deprecated: 4 };
  const sorted = [...agents].sort((a, b) => priority[a.status] - priority[b.status]);
  const pending = agents.filter(a => ['experimental', 'pilot', 'restricted'].includes(a.status)).length;

  document.getElementById('govQueue').innerHTML = `
    <div class="gov-queue-header">
      <div class="gov-queue-title">Review Queue</div>
      <span class="gov-queue-badge">${pending} need attention</span>
    </div>
    <div class="gov-queue-list">
      ${sorted.map(a => `
        <div class="gov-item ${selectedGovAgentId === a.id ? 'active' : ''}"
             id="gov-item-${a.id}"
             onclick="selectGovAgent(${a.id})">
          <div class="gov-item-icon">${a.icon}</div>
          <div class="gov-item-info">
            <div class="gov-item-name">${a.name}</div>
            <div class="gov-item-owner">${a.owner}</div>
          </div>
          <span class="status-badge status-${a.status}">${a.status}</span>
        </div>`).join('')}
    </div>`;
}

function selectGovAgent(id) {
  selectedGovAgentId = id;
  document.querySelectorAll('.gov-item').forEach(el => el.classList.remove('active'));
  const item = document.getElementById(`gov-item-${id}`);
  if (item) item.classList.add('active');

  const agent = agents.find(a => a.id === id);
  if (!agent) return;

  const actions = getGovernanceActions(agent.status);
  const log = govActivityLog.filter(e => e.agentId === id);
  const riskWidth = { low: 25, medium: 60, high: 90 }[agent.risk];
  const riskClass = { low: 'risk-low', medium: 'risk-medium', high: 'risk-high' }[agent.risk];
  const iconBg = FUNCTION_COLORS[agent.function] || '#4f7cff';

  document.getElementById('govDetail').innerHTML = `
    <div class="gov-detail-inner">
      <div class="gov-detail-header">
        <div class="gov-detail-icon" style="background:${iconBg}22;border:1px solid ${iconBg}44">${agent.icon}</div>
        <div style="flex:1;min-width:0">
          <div class="gov-detail-name">${agent.name}</div>
          <div class="gov-detail-meta">${agent.ownerTeam} · ${agent.owner} · Updated ${agent.lastUpdated}</div>
          <div style="margin-top:8px"><span class="status-badge status-${agent.status}">${agent.status}</span></div>
        </div>
      </div>

      <div class="gov-section">
        <div class="gov-section-title">Description</div>
        <div class="gov-section-content">${agent.description}</div>
      </div>

      <div class="gov-two-col">
        <div class="gov-section">
          <div class="gov-section-title">Risk Profile</div>
          <div class="gov-section-content" style="margin-bottom:8px">
            ${agent.risk.charAt(0).toUpperCase() + agent.risk.slice(1)} Risk · ${agent.model.toUpperCase()}
          </div>
          <div class="risk-bar"><div class="risk-fill ${riskClass}" style="width:${riskWidth}%"></div></div>
        </div>
        <div class="gov-section">
          <div class="gov-section-title">Metrics</div>
          <div class="gov-metrics">
            <div class="gov-metric">
              <div class="gov-metric-value">${agent.maturity}%</div>
              <div class="gov-metric-label">Maturity</div>
            </div>
            <div class="gov-metric">
              <div class="gov-metric-value">${agent.usageCount}</div>
              <div class="gov-metric-label">Deployments</div>
            </div>
          </div>
        </div>
      </div>

      <div class="gov-section">
        <div class="gov-section-title">Business Value</div>
        <div class="gov-section-content" style="color:var(--accent2)">${agent.value}</div>
      </div>

      ${actions.length > 0 ? `
      <div class="gov-section">
        <div class="gov-section-title">Governance Actions</div>
        <div class="gov-actions">
          ${actions.map(a => `
            <button class="gov-action-btn gov-action-${a.type}" onclick="performGovAction(${id}, '${a.action}')">
              ${a.label}
            </button>`).join('')}
        </div>
      </div>` : ''}

      <div class="gov-section">
        <div class="gov-section-title">Reviewer Notes</div>
        <textarea class="form-textarea" id="govNotes-${id}"
          placeholder="Add notes before taking an action..." style="min-height:72px"></textarea>
      </div>

      <div class="gov-section">
        <div class="gov-section-title">Activity Log</div>
        ${log.length > 0 ? `
          <div class="gov-log">
            ${log.slice().reverse().map(e => `
              <div class="gov-log-entry">
                <span class="gov-log-time">${e.time}</span>
                <span class="gov-log-transition">${e.from} → ${e.to}</span>
                ${e.note ? `<span class="gov-log-note">"${e.note}"</span>` : ''}
              </div>`).join('')}
          </div>` : '<div class="gov-log-empty">No governance actions recorded yet.</div>'}
      </div>
    </div>`;
}

function getGovernanceActions(status) {
  return {
    experimental: [
      { type: 'promote',   action: 'pilot',       label: '→ Move to Pilot' },
      { type: 'restrict',  action: 'restricted',   label: '⚠ Restrict' },
      { type: 'deprecate', action: 'deprecated',   label: '✕ Deprecate' }
    ],
    pilot: [
      { type: 'approve',   action: 'approved',     label: '✓ Approve for Production' },
      { type: 'demote',    action: 'experimental', label: '← Return to Experimental' },
      { type: 'restrict',  action: 'restricted',   label: '⚠ Restrict' }
    ],
    approved: [
      { type: 'restrict',  action: 'restricted',   label: '⚠ Restrict' },
      { type: 'deprecate', action: 'deprecated',   label: '✕ Deprecate' }
    ],
    restricted: [
      { type: 'promote',   action: 'pilot',        label: '→ Move to Pilot' },
      { type: 'deprecate', action: 'deprecated',   label: '✕ Deprecate' }
    ],
    deprecated: [
      { type: 'reactivate', action: 'experimental', label: '↑ Reactivate' }
    ]
  }[status] || [];
}

function performGovAction(agentId, newStatus) {
  const agent = agents.find(a => a.id === agentId);
  if (!agent) return;

  const noteEl = document.getElementById(`govNotes-${agentId}`);
  const note = noteEl ? noteEl.value.trim() : '';
  const oldStatus = agent.status;
  agent.status = newStatus;

  const now = new Date();
  govActivityLog.push({
    agentId,
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    from: oldStatus,
    to: newStatus,
    note
  });

  saveState();
  updateStats();
  renderGovernanceQueue();
  setTimeout(() => selectGovAgent(agentId), 10);
  showToast(`"${agent.name}" moved to ${newStatus}`);
}

// ===== ANALYTICS =====
function renderAnalytics() {
  const totalUsage = agents.reduce((s, a) => s + a.usageCount, 0);
  const avgMaturity = Math.round(agents.reduce((s, a) => s + a.maturity, 0) / agents.length);
  const approvedPct = Math.round(agents.filter(a => a.status === 'approved').length / agents.length * 100);

  const statusCounts = {
    approved: agents.filter(a => a.status === 'approved').length,
    pilot: agents.filter(a => a.status === 'pilot').length,
    experimental: agents.filter(a => a.status === 'experimental').length,
    restricted: agents.filter(a => a.status === 'restricted').length,
    deprecated: agents.filter(a => a.status === 'deprecated').length,
  };

  const functionCounts = {};
  agents.forEach(a => { functionCounts[a.function] = (functionCounts[a.function] || 0) + 1; });

  const modelCounts = {};
  agents.forEach(a => { modelCounts[a.model] = (modelCounts[a.model] || 0) + 1; });

  const topAgents = [...agents].sort((a, b) => b.usageCount - a.usageCount).slice(0, 5);

  document.getElementById('analyticsContent').innerHTML = `
    <div class="analytics-grid">
      <div class="kpi-row">
        <div class="kpi-card">
          <div class="kpi-value">${agents.length}</div>
          <div class="kpi-label">Registered Use Cases</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-value" style="color:var(--approved)">${approvedPct}%</div>
          <div class="kpi-label">Production Ready</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-value">${avgMaturity}%</div>
          <div class="kpi-label">Avg Maturity Score</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-value">${totalUsage.toLocaleString()}</div>
          <div class="kpi-label">Total Deployments</div>
        </div>
      </div>

      <div class="analytics-charts-row">
        <div class="chart-card">
          <div class="chart-card-title">Status Distribution</div>
          ${renderDonutChart([
            { label: 'Approved',     value: statusCounts.approved,     color: '#10b981' },
            { label: 'Pilot',        value: statusCounts.pilot,        color: '#3b82f6' },
            { label: 'Experimental', value: statusCounts.experimental, color: '#a855f7' },
            { label: 'Restricted',   value: statusCounts.restricted,   color: '#f59e0b' },
            { label: 'Deprecated',   value: statusCounts.deprecated,   color: '#6b7280' },
          ])}
        </div>

        <div class="chart-card">
          <div class="chart-card-title">By Business Function</div>
          ${renderHBarChart(
            Object.entries(functionCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: v, color: FUNCTION_COLORS[k] || '#4f7cff' }))
          )}
        </div>

        <div class="chart-card">
          <div class="chart-card-title">Model Type Mix</div>
          ${renderHBarChart(
            Object.entries(modelCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => ({ label: k.toUpperCase(), value: v, color: '#4f7cff' }))
          )}
        </div>
      </div>

      <div class="analytics-bottom-row">
        <div class="chart-card">
          <div class="chart-card-title">Top Use Cases by Deployment Count</div>
          ${renderHBarChart(
            topAgents.map(a => ({
              label: a.icon + ' ' + a.name,
              value: a.usageCount,
              color: FUNCTION_COLORS[a.function] || '#4f7cff'
            }))
          )}
        </div>

        <div class="chart-card">
          <div class="chart-card-title">Avg Maturity by Status</div>
          ${renderHBarChart(
            ['approved', 'pilot', 'experimental', 'restricted', 'deprecated']
              .map(s => {
                const group = agents.filter(a => a.status === s);
                const avg = group.length ? Math.round(group.reduce((sum, a) => sum + a.maturity, 0) / group.length) : 0;
                return { label: s.charAt(0).toUpperCase() + s.slice(1), value: avg, color: STATUS_COLORS[s] };
              })
              .filter(d => d.value > 0)
          )}
        </div>
      </div>
    </div>`;
}

function renderDonutChart(data) {
  const r = 60;
  const cx = 85, cy = 85;
  const circumference = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return '<p style="color:var(--text-muted);font-size:13px">No data available</p>';

  let accumulated = 0;
  const segments = data.filter(d => d.value > 0).map(d => {
    const pct = d.value / total;
    const dashLen = pct * circumference;
    const startAngle = -90 + 360 * accumulated;
    accumulated += pct;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="20"
      stroke-dasharray="${dashLen.toFixed(2)} ${circumference.toFixed(2)}"
      transform="rotate(${startAngle.toFixed(2)}, ${cx}, ${cy})"/>`;
  }).join('\n');

  const legend = data.filter(d => d.value > 0).map(d => `
    <div class="donut-legend-item">
      <span class="donut-legend-dot" style="background:${d.color}"></span>
      <span class="donut-legend-label">${d.label}</span>
      <span class="donut-legend-value">${d.value}</span>
    </div>`).join('');

  return `
    <div class="donut-wrap">
      <svg viewBox="0 0 170 170" width="150" height="150" style="flex-shrink:0">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface2)" stroke-width="20"/>
        ${segments}
        <text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="#e8eaf0"
              font-family="Syne,sans-serif" font-size="22" font-weight="700">${total}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#6b7280" font-size="10">total</text>
      </svg>
      <div class="donut-legend">${legend}</div>
    </div>`;
}

function renderHBarChart(data) {
  if (!data.length) return '<p style="color:var(--text-muted);font-size:13px">No data available</p>';
  const max = Math.max(...data.map(d => d.value));

  return `
    <div class="hbar-chart">
      ${data.map(d => `
        <div class="hbar-row">
          <div class="hbar-label" title="${d.label}">${d.label}</div>
          <div class="hbar-track">
            <div class="hbar-fill" style="width:${max > 0 ? ((d.value / max) * 100).toFixed(1) : 0}%;background:${d.color || '#4f7cff'}"></div>
          </div>
          <div class="hbar-value">${d.value.toLocaleString()}</div>
        </div>`).join('')}
    </div>`;
}

// ===== INIT =====
loadState();
updateStats();
renderAgents();
