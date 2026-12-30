import html2pdf from 'html2pdf.js';
import { generateQRDataURL } from './qr.js';
import {
  TRACK_PRESETS,
  DEFAULT_RESPONSIBILITIES as DEFAULT_TERMS,
  getResponsibilitiesForTrack,
} from './tracks.js';

// =====================================================================
// Constants & Default Data
// =====================================================================
const STORAGE_KEYS = {
  working: 'melmaa_studio_working_v2',
  drafts: 'melmaa_studio_drafts_v2',
  studioTheme: 'melmaa_studio_theme_v2',
  customTracks: 'melmaa_studio_custom_tracks_v1',
  tracks: 'melmaa_studio_tracks_v1',
};

const DOC_DIMENSIONS = {
  offer: { width: 794, height: 1122, stackHeight: 2272, pages: 2, orientation: 'portrait', spec: 'A4 Portrait • 2 Pages', title: 'Offer Letter Preview (2 Pages)' },
};

const DOC_THEME_COLORS = {
  ocean: '#1a365d',
  indigo: '#1e1b4b',
  emerald: '#064e3b',
  gold: '#1e293b',
};

// Detects legacy cached Terms & Conditions text so returning browsers upgrade cleanly
function isLegacyTermsText(text) {
  if (!text) return false;
  return text.includes('minimum of 80% attendance') && text.includes('valid for 3 days');
}

// Seed all built-in tracks with stable IDs so users can ADD, EDIT, and DELETE any track
function getDefaultTracksWithIds() {
  return TRACK_PRESETS.map((t, idx) => ({
    id: `builtin_${idx}`,
    label: t.label || t.value,
    value: t.value,
    chip: t.chip || '',
    keywords: Array.isArray(t.keywords) ? [...t.keywords] : [],
    items: Array.isArray(t.items) ? [...t.items] : [],
  }));
}

function getAllTracks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tracks);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    // Migrate any previously added custom tracks cleanly into the unified list
    const legacyRaw = localStorage.getItem(STORAGE_KEYS.customTracks);
    const legacy = legacyRaw ? JSON.parse(legacyRaw) : [];
    const seeded = [...(Array.isArray(legacy) ? legacy : []), ...getDefaultTracksWithIds()];
    localStorage.setItem(STORAGE_KEYS.tracks, JSON.stringify(seeded));
    return seeded;
  } catch {
    return getDefaultTracksWithIds();
  }
}

function setAllTracks(tracks) {
  localStorage.setItem(STORAGE_KEYS.tracks, JSON.stringify(tracks));
  renderTrackControls();
  renderCustomTracksList();
}

function matchResponsibilities(techFocus) {
  return getResponsibilitiesForTrack(techFocus, getAllTracks());
}

// Auto-populates Technology Focus autocomplete (<datalist>) and quick-select chips from unified track list
function renderTrackControls() {
  const allTracks = getAllTracks();
  const datalist = getEl('techSuggestions');
  if (datalist) {
    datalist.innerHTML = allTracks
      .map((t) => `<option value="${escapeHtml(t.value)}"></option>`)
      .join('');
  }

  const chipRow = document.querySelector('.chip-row');
  if (chipRow) {
    const chipHtml = allTracks
      .filter((t) => t.chip)
      .map((t) => `<button type="button" class="preset-chip" data-tech="${escapeHtml(t.value)}">${escapeHtml(t.chip)}</button>`)
      .join('');
    chipRow.innerHTML = `${chipHtml}<button type="button" id="openTracksBtn" class="preset-chip add-track-chip" title="Add, edit, or delete Technology Focus tracks">+ Tracks</button>`;
  }
  syncActiveTechChip();
}

function resetTrackForm() {
  state.editingTrackId = null;
  getEl('trackFormTitle').textContent = 'Add New Track';
  getEl('saveTrackBtn').textContent = 'Save Track';
  getEl('cancelTrackEditBtn').classList.add('hidden');
  getEl('trackValueInput').value = '';
  getEl('trackChipInput').value = '';
  getEl('trackKeywordsInput').value = '';
  getEl('trackItemsInput').value = '';
}

function renderCustomTracksList() {
  const all = getAllTracks();
  const query = (getEl('trackSearchInput')?.value || '').trim().toLowerCase();
  const filtered = all.filter((t) => {
    if (!query) return true;
    return (
      (t.value || '').toLowerCase().includes(query) ||
      (t.label || '').toLowerCase().includes(query) ||
      (t.chip || '').toLowerCase().includes(query) ||
      (t.keywords || []).some((k) => k.toLowerCase().includes(query))
    );
  });

  const countEl = getEl('customTracksCount');
  const subtitleEl = getEl('tracksSubtitle');
  const listEl = getEl('customTracksList');
  if (countEl) countEl.textContent = String(all.length);
  if (subtitleEl) subtitleEl.textContent = 'Add, edit, or delete any track — saved locally';
  if (!listEl) return;

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="draft-empty" style="padding: 1.5rem 0.75rem;">${query ? 'No matching tracks found.' : 'No tracks yet. Add one above or click <strong>Restore Defaults</strong>.'}</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((t) => `
      <div class="draft-item" data-track-id="${escapeHtml(t.id)}">
        <div class="draft-item-top">
          <div class="draft-name">${escapeHtml(t.value)}</div>
          ${t.chip ? `<span class="draft-pin">${escapeHtml(t.chip)}</span>` : ''}
        </div>
        <div class="draft-meta">${(t.items || []).length} responsibilities${t.keywords?.length ? ` • ${escapeHtml(t.keywords.slice(0, 3).join(', '))}` : ''}</div>
        <div class="draft-actions">
          <button type="button" class="mini-btn" data-track-action="use">Use</button>
          <button type="button" class="mini-btn" data-track-action="edit">Edit</button>
          <button type="button" class="mini-btn danger-btn" data-track-action="delete">Delete</button>
        </div>
      </div>
    `)
    .join('');
}

function openTracksDrawer() {
  renderCustomTracksList();
  getEl('tracksBackdrop').classList.remove('hidden');
  getEl('tracksDrawer').classList.remove('hidden');
  getEl('trackValueInput').focus();
}

function closeTracksDrawer() {
  getEl('tracksBackdrop').classList.add('hidden');
  getEl('tracksDrawer').classList.add('hidden');
}

// =====================================================================
// State
// =====================================================================
const state = {
  activeDoc: 'offer',
  mode: 'On-Site',
  stipendType: 'Unpaid',
  docTheme: 'ocean',
  zoomMode: 'fit', // 'fit' | number
  fitScale: 0.7,
  endDateManuallyEdited: false,
  deadlineManuallyEdited: false,
  responsibilitiesManuallyEdited: false,
  editingTrackId: null,
  lastQRPayload: '',
  qrTimer: null,
  saveTimer: null,
};

// =====================================================================
// Date & Text Helpers
// =====================================================================
function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateDDMMYYYY(dateString) {
  if (!dateString) return '--/--/----';
  const parts = dateString.split('-');
  if (parts.length !== 3) return '--/--/----';
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function addDaysISO(dateString, daysToAdd = 3) {
  if (!dateString) return '';
  const parts = dateString.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2] + daysToAdd);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatLongDatePlusDays(dateString, daysToAdd = 3) {
  if (!dateString) return '-- Month ----';
  const parts = dateString.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '-- Month ----';
  const d = new Date(parts[0], parts[1] - 1, parts[2] + daysToAdd);
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'long' });
  return `${day} ${month} ${d.getFullYear()}`;
}

function formatMonthSpaceYear(dateOrMonthStr) {
  if (!dateOrMonthStr) return '';
  const parts = dateOrMonthStr.split('-').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '';
  const d = new Date(parts[0], parts[1] - 1, 1);
  return `${d.toLocaleString('en-US', { month: 'long' })} ${parts[0]}`;
}

function formatDurationHighlights(durationVal, startDateStr, endDateStr) {
  const num = Number(durationVal);
  let label = durationVal ? `${durationVal} Months` : '6 Months';
  if (num === 12) label = '1 Year';
  else if (num > 12 && num % 12 === 0) label = `${num / 12} Years`;
  else if (num === 1) label = '1 Month';

  const startLabel = formatMonthSpaceYear(startDateStr);
  const endLabel = formatMonthSpaceYear(endDateStr);
  if (startLabel && endLabel) return `${label} (${startLabel} to ${endLabel})`;
  return label;
}

function formatRoleTitle(customRole, techFocus) {
  if (customRole) return customRole;
  const track = (techFocus || 'Full Stack Java Development').trim();
  return /\bintern$/i.test(track) ? track : `${track} Intern`;
}

function formatEndMonth(monthString) {
  if (!monthString) return '--/----';
  const parts = monthString.split('-');
  if (parts.length < 2) return '--/----';
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const dateObj = new Date(y, m - 1, 1);
  if (Number.isNaN(dateObj.getTime())) return '--/----';
  const monthName = dateObj.toLocaleString('en-US', { month: 'long' });
  return `${monthName}/${y}`;
}

function computeEndMonthISO(startDateStr, durationMonths) {
  if (!startDateStr || !durationMonths || Number(durationMonths) <= 0) return '';
  const [y, m] = startDateStr.split('-').map(Number);
  if (!y || !m) return '';
  const monthsToAdd = Math.max(0, Math.floor(Number(durationMonths)) - 1);
  const target = new Date(y, m - 1 + monthsToAdd, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
}

function generateRefId(pinValue = '') {
  const year = new Date().getFullYear();
  const digits = (pinValue || '').replace(/[^a-zA-Z0-9]/g, '').slice(-3).toUpperCase();
  const suffix = digits.length >= 2 ? digits : String(Math.floor(100 + Math.random() * 900));
  return `MT-${year}-INT-${suffix}`;
}

function safeFileName(name, suffix) {
  const cleaned = (name || 'Candidate').trim().replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_').slice(0, 48);
  return `${cleaned || 'Candidate'}_${suffix}.pdf`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =====================================================================
// Toast Notifications
// =====================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const dot = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
  toast.innerHTML = `<span style="font-weight:900;opacity:0.9;">${dot}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 260);
  }, 3000);
}

// =====================================================================
// Form Data Read / Write
// =====================================================================
function getEl(id) {
  return document.getElementById(id);
}

function collectFormData() {
  return {
    studentName: getEl('studentName').value.trim(),
    studentPin: getEl('studentPin').value.trim(),
    studentCollege: getEl('studentCollege').value.trim(),
    studentEmail: getEl('studentEmail').value.trim(),
    acceptanceDeadline: getEl('acceptanceDeadline').value,
    studentAddress: getEl('studentAddress').value.trim(),
    techFocus: getEl('techFocus').value.trim(),
    mode: state.mode,
    stipendType: state.stipendType,
    stipendAmount: getEl('stipendAmount').value.trim(),
    roleTitle: getEl('roleTitle').value.trim(),
    reportingManager: getEl('reportingManager').value.trim(),
    offerDate: getEl('offerDate').value,
    duration: getEl('duration').value.trim(),
    startDate: getEl('startDate').value,
    endDate: getEl('endDate').value,
    docTheme: state.docTheme,
    refId: getEl('refId').value.trim() || generateRefId(getEl('studentPin').value),
    signerName: getEl('signerName').value.trim() || 'Polamarasetti Rama Chandra Rao',
    signerRole: getEl('signerRole').value.trim() || 'Senior Technical Trainer & IT Consultant',
    toggleStamp: getEl('toggleStamp').checked,
    toggleSignature: getEl('toggleSignature').checked,
    toggleQR: getEl('toggleQR').checked,
    toggleWatermark: getEl('toggleWatermark').checked,
    customTerms: getEl('customTerms').value,
    responsibilitiesManuallyEdited: state.responsibilitiesManuallyEdited,
  };
}

function applyFormData(data, { skipRefFallback = false } = {}) {
  if (!data) return;
  getEl('studentName').value = data.studentName ?? '';
  getEl('studentPin').value = data.studentPin ?? '';
  getEl('studentCollege').value = data.studentCollege ?? '';
  getEl('studentEmail').value = data.studentEmail ?? '';
  getEl('studentAddress').value = data.studentAddress ?? '';
  getEl('techFocus').value = data.techFocus ?? '';
  getEl('stipendAmount').value = data.stipendAmount ?? '';
  getEl('roleTitle').value = data.roleTitle ?? '';
  getEl('reportingManager').value = data.reportingManager ?? '';
  const offerDateVal = data.offerDate || todayISO();
  getEl('offerDate').value = offerDateVal;
  const autoDeadlineVal = addDaysISO(offerDateVal, 3);
  getEl('acceptanceDeadline').value = data.acceptanceDeadline || autoDeadlineVal;
  state.deadlineManuallyEdited = Boolean(data.acceptanceDeadline && data.acceptanceDeadline !== autoDeadlineVal);
  const dlBadgeEl = getEl('autoDeadlineBtn');
  if (dlBadgeEl) {
    dlBadgeEl.classList.toggle('manual', state.deadlineManuallyEdited);
    dlBadgeEl.textContent = state.deadlineManuallyEdited ? 'Re-Sync' : 'Auto +3d';
  }
  getEl('duration').value = data.duration ?? '';
  getEl('startDate').value = data.startDate ?? '';
  getEl('endDate').value = data.endDate ?? '';
  const autoEndCalc = computeEndMonthISO(data.startDate, data.duration);
  state.endDateManuallyEdited = Boolean(data.endDate && autoEndCalc && data.endDate !== autoEndCalc);
  const autoBadgeEl = getEl('autoEndBtn');
  if (autoBadgeEl) {
    autoBadgeEl.classList.toggle('manual', state.endDateManuallyEdited);
    autoBadgeEl.textContent = state.endDateManuallyEdited ? 'Re-Sync' : 'Auto';
  }
  if (data.refId || !skipRefFallback) getEl('refId').value = data.refId || generateRefId(data.studentPin);
  const normalizedSigner = !data.signerName || data.signerName === 'P.Rama Chandra Rao'
    ? 'Polamarasetti Rama Chandra Rao'
    : data.signerName;
  getEl('signerName').value = normalizedSigner;
  getEl('signerRole').value = data.signerRole || 'Senior Technical Trainer & IT Consultant';

  getEl('toggleStamp').checked = data.toggleStamp ?? true;
  getEl('toggleSignature').checked = data.toggleSignature ?? true;
  getEl('toggleQR').checked = data.toggleQR ?? true;
  getEl('toggleWatermark').checked = data.toggleWatermark ?? true;
  state.responsibilitiesManuallyEdited = Boolean(data.responsibilitiesManuallyEdited) && !isLegacyTermsText(data.customTerms);
  if (state.responsibilitiesManuallyEdited && data.customTerms) {
    getEl('customTerms').value = data.customTerms;
  } else {
    const matched = matchResponsibilities(data.techFocus);
    getEl('customTerms').value = matched.items.join('\n');
  }
  syncRespBadge(data.techFocus);

  setMode(data.mode || 'On-Site', false);
  setStipend(data.stipendType || 'Unpaid', false);
  setDocTheme(data.docTheme || 'ocean', false);
  syncActiveTechChip();
  renderPreviews();
}

// =====================================================================
// Segmented Controls & Theme Setters
// =====================================================================
function setMode(mode, rerender = true) {
  state.mode = mode;
  document.querySelectorAll('#modeControl .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  if (rerender) {
    renderPreviews();
    scheduleWorkingSave();
  }
}

function setStipend(type, rerender = true) {
  state.stipendType = type;
  document.querySelectorAll('#stipendControl .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.stipend === type);
  });
  getEl('stipendAmountGroup').classList.toggle('hidden', type !== 'Paid');
  if (rerender) {
    renderPreviews();
    scheduleWorkingSave();
  }
}

function setDocTheme(theme, rerender = true) {
  state.docTheme = DOC_THEME_COLORS[theme] ? theme : 'ocean';
  document.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.docTheme === state.docTheme);
  });
  getEl('offer-letter-template').dataset.docTheme = state.docTheme;
  getEl('offer-letter-page-2').dataset.docTheme = state.docTheme;
  if (rerender) {
    state.lastQRPayload = ''; // force QR recolor
    renderPreviews();
    scheduleWorkingSave();
  }
}

function setStudioTheme(theme) {
  document.documentElement.dataset.studioTheme = theme;
  localStorage.setItem(STORAGE_KEYS.studioTheme, theme);
}

function syncActiveTechChip() {
  const val = getEl('techFocus').value.trim().toLowerCase();
  document.querySelectorAll('.preset-chip[data-tech]').forEach((chip) => {
    chip.classList.toggle('active', (chip.dataset.tech || '').toLowerCase() === val);
  });
}

function syncRespBadge(techFocus) {
  const badge = getEl('respMatchBadge');
  if (!badge) return;
  if (state.responsibilitiesManuallyEdited) {
    badge.textContent = 'Custom';
    badge.classList.add('manual');
  } else {
    const matched = matchResponsibilities(techFocus);
    badge.textContent = matched.isMatched ? `Auto • ${matched.label}` : 'Auto';
    badge.classList.remove('manual');
  }
}

function applyResponsibilitiesForTrack(techFocus) {
  const matched = matchResponsibilities(techFocus);
  getEl('customTerms').value = matched.items.join('\n');
  syncRespBadge(techFocus);
}

// =====================================================================
// Live Sync Rendering (2-Page Offer Letter)
// =====================================================================
function updateProgress(data) {
  const required = [
    Boolean(data.studentName),
    Boolean(data.studentAddress),
    Boolean(data.techFocus),
    Boolean(data.offerDate),
    Boolean(data.duration && Number(data.duration) > 0),
    Boolean(data.startDate),
    Boolean(data.endDate),
  ];
  const done = required.filter(Boolean).length;
  const pct = Math.round((done / required.length) * 100);

  getEl('completionBar').style.width = `${pct}%`;
  getEl('completionPercent').textContent = `${pct}%`;

  const dot = getEl('readinessDot');
  const text = getEl('readinessText');
  const pctBadge = getEl('completionPercent');
  if (pct === 100) {
    dot.classList.add('ready');
    pctBadge.classList.add('ready');
    text.textContent = 'Ready to export Offer Letter';
  } else {
    dot.classList.remove('ready');
    pctBadge.classList.remove('ready');
    text.textContent = `${done}/${required.length} required fields completed`;
  }
}

function updateQRCodes(data) {
  if (!data.toggleQR) return;
  const color = DOC_THEME_COLORS[data.docTheme] || '#1a365d';
  const payloadParts = [
    'MELMAA TECH',
    `ID:${data.refId}`,
  ];
  if (data.studentPin) payloadParts.push(`PIN:${data.studentPin}`);
  payloadParts.push(
    `NAME:${data.studentName || 'Candidate'}`,
    `TRACK:${data.techFocus || 'Internship'}`
  );
  if (data.studentEmail) payloadParts.push(`EMAIL:${data.studentEmail}`);
  payloadParts.push('https://www.melmaatech.in');
  const payload = payloadParts.join('|');

  const cacheKey = `${color}::${payload}`;
  if (cacheKey === state.lastQRPayload) return;
  state.lastQRPayload = cacheKey;

  try {
    const dataUrl = generateQRDataURL(payload, { color, bg: '#ffffff', size: 220, quiet: 3 });
    getEl('offer-qr-img').src = dataUrl;
  } catch (err) {
    console.warn('QR generation failed:', err);
  }
}

function scheduleQRUpdate(data) {
  clearTimeout(state.qrTimer);
  state.qrTimer = setTimeout(() => updateQRCodes(data), 120);
}

function renderPreviews() {
  const data = collectFormData();
  const displayName = data.studentName || 'STUDENT NAME';
  const displayAddress = data.studentAddress || 'Candidate Full Address, City, State';
  const displayTrack = data.techFocus || 'Full Stack Java Development';
  const displayDuration = data.duration || '6';
  const formattedOfferDate = formatDateDDMMYYYY(data.offerDate);
  const formattedStartDate = formatDateDDMMYYYY(data.startDate);
  const formattedEndDate = formatEndMonth(data.endDate);
  const stipendText =
    data.stipendType === 'Paid'
      ? `As Per Company Policy - Paid${data.stipendAmount ? ` (${data.stipendAmount})` : ''}`
      : 'As Per Company Policy - Unpaid';
  const reportingManagerText = data.reportingManager
    ? data.reportingManager
    : `${data.signerName} (${data.signerRole})`;

  // ---- Offer Letter ----
  getEl('pdf-name').textContent = displayName;
  getEl('pdf-name-body').textContent = displayName;
  getEl('pdf-address').textContent = displayAddress;
  getEl('pdf-date').textContent = formattedOfferDate;
  getEl('pdf-tech-focus').textContent = displayTrack;
  getEl('pdf-tech-focus-subj').textContent = displayTrack;
  getEl('pdf-role-title').textContent = formatRoleTitle(data.roleTitle, displayTrack);
  getEl('pdf-duration-body').textContent = displayDuration;
  getEl('pdf-duration-full').textContent = formatDurationHighlights(data.duration, data.startDate, data.endDate);
  getEl('pdf-start-body').textContent = formattedStartDate;
  getEl('pdf-end-body').textContent = formattedEndDate;
  getEl('pdf-mode-pill').textContent = data.mode;
  getEl('pdf-mode-cell').textContent = `${data.mode} Mode`;
  getEl('pdf-stipend-cell').textContent = stipendText;
  getEl('pdf-reporting-manager').textContent = reportingManagerText;
  getEl('pdf-ref-id').textContent = data.refId;
  getEl('pdf-p2-ref').textContent = data.refId;
  getEl('pdf-p2-date').textContent = formattedOfferDate;
  getEl('pdf-p2-student-name').textContent = data.studentName || 'STUDENT NAME';
  getEl('pdf-p2-name-sign').textContent = data.studentName || 'STUDENT NAME';
  getEl('pdf-p2-signer-inline').textContent = data.signerName;
  getEl('pdf-p2-signer-role-inline').textContent = data.signerRole;
  getEl('pdf-p2-deadline').textContent = data.acceptanceDeadline
    ? formatLongDatePlusDays(data.acceptanceDeadline, 0)
    : formatLongDatePlusDays(data.offerDate, 3);
  getEl('previewRefBadge').textContent = data.refId;
  getEl('pdf-signer-name').textContent = data.signerName;
  getEl('pdf-signer-role').textContent = data.signerRole;

  const pinWrap = getEl('pdf-pin-wrap');
  const pinEl = getEl('pdf-pin');
  const hasPin = Boolean(data.studentPin);
  if (hasPin) {
    pinEl.textContent = data.studentPin;
    pinWrap.classList.remove('hidden');
  } else {
    pinEl.textContent = '';
    pinWrap.classList.add('hidden');
  }

  const pdfCollege = getEl('pdf-college');
  const hasCollege = Boolean(data.studentCollege);
  if (hasCollege) {
    pdfCollege.textContent = data.studentCollege;
    pdfCollege.classList.remove('hidden');
    pdfCollege.classList.toggle('with-divider', hasPin);
  } else {
    pdfCollege.classList.add('hidden');
    pdfCollege.classList.remove('with-divider');
  }

  getEl('pdf-meta-row').classList.toggle('hidden', !hasPin && !hasCollege);

  const pdfEmail = getEl('pdf-email');
  if (data.studentEmail) {
    pdfEmail.textContent = `Email: ${data.studentEmail}`;
    pdfEmail.classList.remove('hidden');
  } else {
    pdfEmail.classList.add('hidden');
  }

  // Terms bullets
  const termsList = getEl('pdf-terms-list');
  const lines = data.customTerms
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const activeLines = lines.length ? lines : DEFAULT_TERMS;
  termsList.innerHTML = activeLines
    .map((line, idx) => `<li><span class="p1-resp-num">${String(idx + 1).padStart(2, '0')}</span><span>${escapeHtml(line)}</span></li>`)
    .join('');

  // ---- Toggles ----
  getEl('offer-stamp-img').classList.toggle('hidden', !data.toggleStamp);
  getEl('offer-sign-img').classList.toggle('hidden', !data.toggleSignature);
  getEl('offer-watermark').classList.toggle('hidden', !data.toggleWatermark);
  getEl('offer-p2-watermark').classList.toggle('hidden', !data.toggleWatermark);
  getEl('offer-qr-box').classList.toggle('hidden', !data.toggleQR);

  // Update QR & progress bar
  scheduleQRUpdate(data);
  updateProgress(data);
}

// =====================================================================
// Preview Scaling
// =====================================================================
function getActiveSheetEl() {
  return getEl('offer-pages-stack');
}

function applyPreviewScale() {
  const viewport = getEl('previewViewport');
  const scaler = getEl('previewScaler');
  const sheet = getActiveSheetEl();
  const dims = DOC_DIMENSIONS[state.activeDoc];

  const availW = Math.max(240, viewport.clientWidth - 48);
  const availH = Math.max(240, viewport.clientHeight - 48);
  const scaleW = availW / dims.width;
  const scaleH = availH / dims.height;
  state.fitScale = Math.min(scaleW, scaleH, 1.0);

  const scale = state.zoomMode === 'fit' ? state.fitScale : state.zoomMode;
  sheet.style.transform = `scale(${scale})`;
  scaler.style.width = `${Math.round(dims.width * scale)}px`;
  scaler.style.height = `${Math.round((dims.stackHeight || dims.height) * scale)}px`;

  getEl('zoomFitBtn').textContent = state.zoomMode === 'fit' ? 'Fit' : `${Math.round(scale * 100)}%`;
}

function switchEditorTab(tabName) {
  document.querySelectorAll('.editor-tab').forEach((btn) => {
    const active = btn.dataset.editorTab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.editor-pane').forEach((pane) => {
    pane.classList.toggle('active', pane.dataset.pane === tabName);
  });
}

// =====================================================================
// Validation
// =====================================================================
function clearFieldErrors() {
  document.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  document.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
}

function validateForm() {
  clearFieldErrors();
  const data = collectFormData();
  const checks = [
    { id: 'studentName', tab: 'details', valid: Boolean(data.studentName), msg: 'Student name is required.' },
    { id: 'studentAddress', tab: 'details', valid: Boolean(data.studentAddress), msg: 'Full address is required.' },
    { id: 'techFocus', tab: 'details', valid: Boolean(data.techFocus), msg: 'Technology focus is required.' },
    { id: 'duration', tab: 'details', valid: Boolean(data.duration && Number(data.duration) > 0), msg: 'Enter valid months (1–36).' },
    { id: 'offerDate', tab: 'details', valid: Boolean(data.offerDate), msg: 'Issue date is required.' },
    { id: 'startDate', tab: 'details', valid: Boolean(data.startDate), msg: 'Start date is required.' },
    { id: 'endDate', tab: 'details', valid: Boolean(data.endDate), msg: 'End date is required.' },
    { id: 'studentEmail', tab: 'options', valid: !data.studentEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.studentEmail), msg: 'Enter a valid email address.' },
  ];

  let firstBad = null;
  let firstBadTab = 'details';
  for (const c of checks) {
    if (!c.valid) {
      const input = getEl(c.id);
      input.classList.add('invalid');
      const errSpan = getEl(`err-${c.id}`);
      if (errSpan) errSpan.textContent = c.msg;
      if (!firstBad) {
        firstBad = input;
        firstBadTab = c.tab;
      }
    }
  }

  if (firstBad) {
    // Switch to the tab containing the first invalid field
    switchEditorTab(firstBadTab);
    document.querySelector('.studio-workspace').dataset.mobileView = 'editor';
    document.querySelectorAll('.mobile-tab').forEach((t) => t.classList.toggle('active', t.dataset.mobileView === 'editor'));
    firstBad.focus();
    showToast(
      firstBadTab === 'options' ? 'Please fix the email format in the More tab.' : 'Please complete all required fields highlighted in red.',
      'error'
    );
    return false;
  }
  return true;
}

// =====================================================================
// Crisp Unscaled PDF Export (immune to preview zoom!)
// =====================================================================
const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB hard cap

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function renderElementOffscreen(sourceEl, dims, preset, { asPdf = false } = {}) {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.top = '0';
  wrapper.style.left = '-12000px';
  wrapper.style.width = `${dims.width}px`;
  wrapper.style.height = `${dims.height}px`;
  wrapper.style.background = '#ffffff';
  wrapper.style.zIndex = '-1';

  const clone = sourceEl.cloneNode(true);
  clone.id = `${sourceEl.id}-export-clone`;
  clone.classList.remove('hidden-sheet');
  clone.style.transform = 'none';
  clone.style.boxShadow = 'none';
  clone.style.position = 'relative';
  clone.style.visibility = 'visible';
  clone.style.margin = '0';

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  try {
    const imgs = Array.from(clone.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener('load', res, { once: true });
          img.addEventListener('error', res, { once: true });
        });
      })
    );
    await new Promise((r) => setTimeout(r, 120));

    const opt = {
      margin: 0,
      image: { type: 'jpeg', quality: preset.quality },
      html2canvas: {
        scale: preset.scale,
        useCORS: true,
        scrollX: 0,
        scrollY: 0,
        logging: false,
        backgroundColor: '#ffffff',
        width: dims.width,
        height: dims.height,
        windowWidth: dims.width,
        windowHeight: dims.height,
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation: dims.orientation,
        compress: true,
      },
    };

    if (asPdf) {
      return await html2pdf().set(opt).from(clone).toPdf().get('pdf');
    }
    const canvas = await html2pdf().set(opt).from(clone).toCanvas().get('canvas');
    return canvas.toDataURL('image/jpeg', preset.quality);
  } finally {
    wrapper.remove();
  }
}

async function exportDocumentPDF(docType) {
  const data = collectFormData();
  // Ensure QR image is fresh right before export
  if (data.toggleQR) updateQRCodes(data);

  // Ensure web fonts finished loading before capture
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed if fonts API rejects
    }
  }

  const dims = DOC_DIMENSIONS.offer;
  const pages = [getEl('offer-letter-template'), getEl('offer-letter-page-2')];
  const fileName = safeFileName(data.studentName, 'Offer_Letter');

  // High-quality JPEG + PDF stream compression keeps text & signature razor-sharp while capping at 2 MB total
  const presets = [
    { scale: 2.1, quality: 0.90 },
    { scale: 1.9, quality: 0.82 },
    { scale: 1.75, quality: 0.74 },
    { scale: 1.5, quality: 0.68 },
  ];

  const pageW = dims.orientation === 'landscape' ? 297 : 210;
  const pageH = dims.orientation === 'landscape' ? 210 : 297;

  let finalBlob = null;
  for (const preset of presets) {
    // Render Page 1 directly into jsPDF, then append any additional pages cleanly
    const pdf = await renderElementOffscreen(pages[0], dims, preset, { asPdf: true });

    for (let i = 1; i < pages.length; i++) {
      const imgData = await renderElementOffscreen(pages[i], dims, preset, { asPdf: false });
      pdf.addPage('a4', dims.orientation);
      pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);
    }

    const blob = pdf.output('blob');
    finalBlob = blob;
    if (blob.size <= MAX_PDF_BYTES) break;
  }

  triggerBlobDownload(finalBlob, fileName);
  return { fileName, sizeBytes: finalBlob ? finalBlob.size : 0 };
}

async function handleExport() {
  if (!validateForm()) return;

  const btn = getEl('generateBtn');
  const btnText = btn.querySelector('.btn-text');
  const spinner = btn.querySelector('.loading-spinner');
  const originalLabel = btnText.textContent;

  btn.disabled = true;
  spinner.classList.remove('hidden');

  try {
    btnText.textContent = 'Generating PDF...';
    const { fileName, sizeBytes } = await exportDocumentPDF('offer');
    showToast(`Downloaded ${fileName} (${formatBytes(sizeBytes)})`, 'success');
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast(`Export failed: ${err?.message || 'Unexpected error'}`, 'error');
  } finally {
    btnText.textContent = originalLabel;
    spinner.classList.add('hidden');
    btn.disabled = false;
  }
}

// =====================================================================
// Print Support (Active Document Only)
// =====================================================================
function handlePrint() {
  const data = collectFormData();
  if (data.toggleQR) updateQRCodes(data);
  const dims = DOC_DIMENSIONS[state.activeDoc];
  const mount = getEl('print-mount');
  mount.innerHTML = '';

  const clone = getActiveSheetEl().cloneNode(true);
  clone.classList.remove('hidden-sheet');
  clone.style.transform = 'none';
  mount.appendChild(clone);

  // Dynamic @page rule so portrait/landscape prints cleanly
  let styleTag = document.getElementById('dynamic-print-page');
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'dynamic-print-page';
    document.head.appendChild(styleTag);
  }
  styleTag.textContent = `@media print { @page { size: A4 ${dims.orientation}; margin: 0; } }`;

  const cleanup = () => {
    mount.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

// =====================================================================
// Transparent Signature Extraction (removes white box in PDFs & gradients)
// =====================================================================
function prepareTransparentSignature() {
  const offerImg = getEl('offer-sign-img');
  if (!offerImg) return;

  const loader = new Image();
  loader.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = loader.naturalWidth;
      c.height = loader.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(loader, 0, 0);
      const imageData = ctx.getImageData(0, 0, c.width, c.height);
      const d = imageData.data;

      // Soft-key near-white background to transparent while preserving crisp blue ink edges
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const minC = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum >= 245 && minC >= 232) {
          d[i + 3] = 0;
        } else if (lum > 180 && minC > 165) {
          // Smooth anti-aliased edge fade
          const fade = Math.max(0, Math.min(1, (245 - lum) / 65));
          d[i + 3] = Math.round(d[i + 3] * fade);
        }
      }

      ctx.putImageData(imageData, 0, 0);
      const transparentUrl = c.toDataURL('image/png');
      offerImg.src = transparentUrl;
    } catch (err) {
      console.warn('Signature transparency pass skipped:', err);
    }
  };
  loader.src = '/RCR_Signature.png';
}

// =====================================================================
// LocalStorage: Auto-save Working State & Saved Drafts Drawer
// =====================================================================
function scheduleWorkingSave() {
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.working, JSON.stringify(collectFormData()));
    } catch {
      // ignore quota errors
    }
  }, 300);
}

function getDrafts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.drafts);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function setDrafts(drafts) {
  localStorage.setItem(STORAGE_KEYS.drafts, JSON.stringify(drafts));
  updateDraftBadge();
}

function updateDraftBadge() {
  getEl('draftCountBadge').textContent = String(getDrafts().length);
}

function saveCurrentDraft() {
  const data = collectFormData();
  if (!data.studentName && !data.studentPin) {
    showToast('Enter at least a student name or PIN to save a draft.', 'info');
    return;
  }
  const drafts = getDrafts();
  const entry = {
    id: `draft_${Date.now()}`,
    savedAt: new Date().toISOString(),
    data,
  };
  drafts.unshift(entry);
  setDrafts(drafts.slice(0, 50));
  renderDraftsList();
  showToast(`Saved draft for ${data.studentName || data.studentPin}`, 'success');
}

function renderDraftsList() {
  const listEl = getEl('draftsList');
  const query = getEl('draftSearchInput').value.trim().toLowerCase();
  const drafts = getDrafts().filter((item) => {
    if (!query) return true;
    const d = item.data || {};
    return (
      (d.studentName || '').toLowerCase().includes(query) ||
      (d.studentPin || '').toLowerCase().includes(query) ||
      (d.techFocus || '').toLowerCase().includes(query) ||
      (d.refId || '').toLowerCase().includes(query)
    );
  });

  if (drafts.length === 0) {
    listEl.innerHTML = `<div class="draft-empty">${query ? 'No matching drafts found.' : 'No saved drafts yet.<br>Click <strong>Save Draft</strong> to bookmark records.'}</div>`;
    return;
  }

  listEl.innerHTML = drafts
    .map((item) => {
      const d = item.data || {};
      const dateStr = new Date(item.savedAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      return `
        <div class="draft-item" data-draft-id="${escapeHtml(item.id)}">
          <div class="draft-item-top">
            <div class="draft-name">${escapeHtml(d.studentName || 'Unnamed Candidate')}</div>
            <span class="draft-pin">${escapeHtml(d.studentPin || 'NO-PIN')}</span>
          </div>
          <div class="draft-meta">${escapeHtml(d.techFocus || 'Internship')} &bull; ${escapeHtml(d.duration || '?')} mo &bull; ${escapeHtml(d.mode || 'On-Site')}</div>
          <div class="draft-time">Saved ${escapeHtml(dateStr)} &bull; ${escapeHtml(d.refId || '')}</div>
          <div class="draft-actions">
            <button type="button" class="mini-btn" data-action="load">Load</button>
            <button type="button" class="mini-btn danger-btn" data-action="delete">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function openDraftsDrawer() {
  renderDraftsList();
  getEl('draftsBackdrop').classList.remove('hidden');
  getEl('draftsDrawer').classList.remove('hidden');
}

function closeDraftsDrawer() {
  getEl('draftsBackdrop').classList.add('hidden');
  getEl('draftsDrawer').classList.add('hidden');
}

// =====================================================================
// Fullscreen Modal
// =====================================================================
function renderFullscreenSheet() {
  const modal = getEl('fullscreenModal');
  if (modal.classList.contains('hidden')) return;
  const stage = getEl('fsStage');
  const dims = DOC_DIMENSIONS[state.activeDoc];

  getEl('fsDocTitle').textContent = dims.title;
  getEl('fsPaperSpec').textContent = dims.spec;

  stage.innerHTML = '';
  const scaler = document.createElement('div');
  scaler.className = 'fs-scaler';

  const clone = getActiveSheetEl().cloneNode(true);
  clone.id = `${clone.id}-fs`;
  clone.classList.remove('hidden-sheet');

  const maxW = Math.max(260, window.innerWidth - 64);
  const maxH = Math.max(260, window.innerHeight - 130);
  const scale = Math.min(maxW / dims.width, maxH / dims.height, 1.15);
  const totalH = dims.stackHeight || dims.height;

  scaler.style.width = `${Math.round(dims.width * scale)}px`;
  scaler.style.height = `${Math.round(totalH * scale)}px`;
  clone.style.transform = `scale(${scale})`;
  clone.style.transformOrigin = 'top left';

  scaler.appendChild(clone);
  stage.appendChild(scaler);
}

function openFullscreen() {
  getEl('fullscreenModal').classList.remove('hidden');
  renderFullscreenSheet();
}

function closeFullscreen() {
  getEl('fullscreenModal').classList.add('hidden');
  getEl('fsStage').innerHTML = '';
}

// =====================================================================
// Sample Data & Reset
// =====================================================================
function fillSampleData() {
  const start = todayISO();
  const end = computeEndMonthISO(start, 6);
  state.endDateManuallyEdited = false;
  state.responsibilitiesManuallyEdited = false;
  const autoBadge = getEl('autoEndBtn');
  if (autoBadge) {
    autoBadge.classList.remove('manual');
    autoBadge.textContent = 'Auto';
  }
  applyFormData({
    studentName: 'Ramesh Polamarasetti',
    studentPin: '23028-CM-116',
    studentCollege: 'Sir C.R. Reddy Polytechnic, Eluru',
    studentEmail: 'ramesh.p@student.edu',
    acceptanceDeadline: '',
    studentAddress: 'D.No 4-12-8, Powerpet,\nEluru, Andhra Pradesh - 534002',
    techFocus: 'Full Stack Java Development',
    mode: 'Hybrid',
    stipendType: 'Unpaid',
    stipendAmount: '',
    roleTitle: '',
    reportingManager: '',
    offerDate: start,
    duration: '6',
    startDate: start,
    endDate: end,
    docTheme: state.docTheme,
    refId: generateRefId('23028-CM-116'),
    signerName: 'Polamarasetti Rama Chandra Rao',
    signerRole: 'Senior Technical Trainer & IT Consultant',
    toggleStamp: true,
    toggleSignature: true,
    toggleQR: true,
    toggleWatermark: true,
    responsibilitiesManuallyEdited: false,
    customTerms: getResponsibilitiesForTrack('Full Stack Java Development').items.join('\n'),
  });
  clearFieldErrors();
  scheduleWorkingSave();
  showToast('Sample candidate loaded!', 'success');
}

function resetForm() {
  state.endDateManuallyEdited = false;
  state.responsibilitiesManuallyEdited = false;
  const autoBadge = getEl('autoEndBtn');
  if (autoBadge) {
    autoBadge.classList.remove('manual');
    autoBadge.textContent = 'Auto';
  }
  applyFormData({
    studentName: '',
    studentPin: '',
    studentCollege: '',
    studentEmail: '',
    acceptanceDeadline: '',
    studentAddress: '',
    techFocus: '',
    mode: 'On-Site',
    stipendType: 'Unpaid',
    stipendAmount: '',
    roleTitle: '',
    reportingManager: '',
    offerDate: todayISO(),
    duration: '',
    startDate: '',
    endDate: '',
    docTheme: 'ocean',
    refId: generateRefId(''),
    signerName: 'Polamarasetti Rama Chandra Rao',
    signerRole: 'Senior Technical Trainer & IT Consultant',
    toggleStamp: true,
    toggleSignature: true,
    toggleQR: true,
    toggleWatermark: true,
    customTerms: DEFAULT_TERMS.join('\n'),
  });
  clearFieldErrors();
  localStorage.removeItem(STORAGE_KEYS.working);
  showToast('Form cleared.', 'info');
}

// =====================================================================
// Init & Event Wiring
// =====================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Restore studio theme
  const savedStudioTheme = localStorage.getItem(STORAGE_KEYS.studioTheme) || 'light';
  setStudioTheme(savedStudioTheme);

  // Restore working form state or set clean defaults
  renderTrackControls();
  getEl('customTerms').value = DEFAULT_TERMS.join('\n');
  const initOffer = todayISO();
  getEl('offerDate').value = initOffer;
  getEl('acceptanceDeadline').value = addDaysISO(initOffer, 3);
  getEl('refId').value = generateRefId('');

  try {
    const saved = localStorage.getItem(STORAGE_KEYS.working);
    if (saved) {
      applyFormData(JSON.parse(saved), { skipRefFallback: false });
    } else {
      renderPreviews();
    }
  } catch {
    renderPreviews();
  }

  updateDraftBadge();
  applyPreviewScale();
  // Generate QR immediately on first paint so there is no blank/broken image flash
  updateQRCodes(collectFormData());
  // Convert opaque white background in RCR_Signature.png to clean transparent blue ink
  prepareTransparentSignature();

  // Auto-resize preview on viewport change
  const ro = new ResizeObserver(() => applyPreviewScale());
  ro.observe(getEl('previewViewport'));
  window.addEventListener('resize', renderFullscreenSheet);

  // Clickable Auto badge to re-sync End Date
  const autoEndBtn = getEl('autoEndBtn');
  const syncAutoBadge = () => {
    autoEndBtn.classList.toggle('manual', state.endDateManuallyEdited);
    autoEndBtn.textContent = state.endDateManuallyEdited ? 'Re-Sync' : 'Auto';
  };
  autoEndBtn.addEventListener('click', () => {
    state.endDateManuallyEdited = false;
    syncAutoBadge();
    const calc = computeEndMonthISO(getEl('startDate').value, getEl('duration').value);
    if (calc) {
      getEl('endDate').value = calc;
      renderPreviews();
      scheduleWorkingSave();
      showToast('End Date synced from Start Date & Duration.', 'info');
    } else {
      showToast('Enter Start Date and Duration first.', 'info');
    }
  });

  // Clickable Auto +3d badge to re-sync Acceptance Deadline
  const autoDeadlineBtn = getEl('autoDeadlineBtn');
  const syncDeadlineBadge = () => {
    autoDeadlineBtn.classList.toggle('manual', state.deadlineManuallyEdited);
    autoDeadlineBtn.textContent = state.deadlineManuallyEdited ? 'Re-Sync' : 'Auto +3d';
  };
  autoDeadlineBtn.addEventListener('click', () => {
    state.deadlineManuallyEdited = false;
    syncDeadlineBadge();
    const calc = addDaysISO(getEl('offerDate').value, 3);
    if (calc) {
      getEl('acceptanceDeadline').value = calc;
      renderPreviews();
      scheduleWorkingSave();
      showToast('Deadline synced to Offer Date + 3 days.', 'info');
    } else {
      showToast('Enter Offer / Issue Date first.', 'info');
    }
  });

  // Live form input sync
  const form = getEl('offerForm');
  form.addEventListener('input', (e) => {
    const id = e.target.id;
    if (id === 'endDate') {
      state.endDateManuallyEdited = true;
      syncAutoBadge();
    }
    if (id === 'acceptanceDeadline') {
      state.deadlineManuallyEdited = true;
      syncDeadlineBadge();
    }
    if (id === 'offerDate' && !state.deadlineManuallyEdited) {
      const calcDl = addDaysISO(getEl('offerDate').value, 3);
      if (calcDl) getEl('acceptanceDeadline').value = calcDl;
    }

    // Auto-calculate End Date when Start Date or Duration changes
    if ((id === 'startDate' || id === 'duration') && !state.endDateManuallyEdited) {
      const calc = computeEndMonthISO(getEl('startDate').value, getEl('duration').value);
      if (calc) getEl('endDate').value = calc;
    }

    if (id === 'techFocus') {
      syncActiveTechChip();
      if (!state.responsibilitiesManuallyEdited) {
        applyResponsibilitiesForTrack(e.target.value);
      }
    }

    if (id === 'customTerms') {
      state.responsibilitiesManuallyEdited = true;
      syncRespBadge(getEl('techFocus').value);
    }

    // Clear inline error as user types
    if (e.target.classList.contains('invalid')) {
      e.target.classList.remove('invalid');
      const errSpan = getEl(`err-${id}`);
      if (errSpan) errSpan.textContent = '';
    }

    renderPreviews();
    scheduleWorkingSave();
  });

  form.addEventListener('change', () => {
    renderPreviews();
    scheduleWorkingSave();
  });

  // Form submit -> Download active PDF
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleExport('active');
  });

  // Preset Tech Chips & "+ Add" Track Manager button (event delegation stays live after custom track updates)
  const chipRowEl = document.querySelector('.chip-row');
  if (chipRowEl) {
    chipRowEl.addEventListener('click', (e) => {
      if (e.target.closest('#openTracksBtn')) {
        openTracksDrawer();
        return;
      }
      const chip = e.target.closest('.preset-chip[data-tech]');
      if (!chip) return;
      getEl('techFocus').value = chip.dataset.tech;
      getEl('techFocus').classList.remove('invalid');
      getEl('err-techFocus').textContent = '';
      syncActiveTechChip();
      if (!state.responsibilitiesManuallyEdited) {
        applyResponsibilitiesForTrack(chip.dataset.tech);
      }
      renderPreviews();
      scheduleWorkingSave();
    });
  }

  // Manage Tracks Drawer (Add, Edit, Delete, Search, Restore Defaults for ALL tracks)
  getEl('closeTracksBtn').addEventListener('click', closeTracksDrawer);
  getEl('tracksBackdrop').addEventListener('click', closeTracksDrawer);
  getEl('cancelTrackEditBtn').addEventListener('click', resetTrackForm);
  getEl('trackSearchInput').addEventListener('input', renderCustomTracksList);
  getEl('restoreTracksBtn').addEventListener('click', () => {
    setAllTracks(getDefaultTracksWithIds());
    resetTrackForm();
    if (!state.responsibilitiesManuallyEdited) {
      applyResponsibilitiesForTrack(getEl('techFocus').value);
      renderPreviews();
      scheduleWorkingSave();
    }
    showToast('Default Technology Focus tracks restored.', 'success');
  });

  getEl('customTrackForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = getEl('trackValueInput').value.trim();
    const chip = getEl('trackChipInput').value.trim();
    const kwRaw = getEl('trackKeywordsInput').value.trim();
    const items = getEl('trackItemsInput').value
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (!value) {
      showToast('Enter a Track Name first.', 'error');
      getEl('trackValueInput').focus();
      return;
    }
    if (items.length === 0) {
      showToast('Add at least one Key Responsibility line.', 'error');
      getEl('trackItemsInput').focus();
      return;
    }

    const keywords = kwRaw
      ? kwRaw.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean)
      : [value.toLowerCase()];

    const existing = getAllTracks();
    if (state.editingTrackId) {
      const updated = existing.map((t) =>
        t.id === state.editingTrackId ? { ...t, label: chip || value, value, chip, keywords, items } : t
      );
      setAllTracks(updated);
      showToast(`Updated track "${value}".`, 'success');
    } else {
      const entry = {
        id: `track_${Date.now()}`,
        label: chip || value,
        value,
        chip,
        keywords,
        items,
      };
      setAllTracks([entry, ...existing]);
      showToast(`Added "${value}" to Technology Focus.`, 'success');
    }

    // Refresh active preview immediately if this track matches the current field
    if (getEl('techFocus').value.trim().toLowerCase() === value.toLowerCase()) {
      state.responsibilitiesManuallyEdited = false;
      applyResponsibilitiesForTrack(value);
      renderPreviews();
      scheduleWorkingSave();
    }
    resetTrackForm();
  });

  getEl('customTracksList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-track-action]');
    if (!btn) return;
    const itemEl = btn.closest('.draft-item');
    const id = itemEl?.dataset.trackId;
    const all = getAllTracks();
    const target = all.find((t) => t.id === id);
    if (!target) return;

    if (btn.dataset.trackAction === 'use') {
      getEl('techFocus').value = target.value;
      getEl('techFocus').classList.remove('invalid');
      getEl('err-techFocus').textContent = '';
      state.responsibilitiesManuallyEdited = false;
      syncActiveTechChip();
      applyResponsibilitiesForTrack(target.value);
      renderPreviews();
      scheduleWorkingSave();
      closeTracksDrawer();
      showToast(`Applied "${target.value}".`, 'success');
    } else if (btn.dataset.trackAction === 'edit') {
      state.editingTrackId = target.id;
      getEl('trackFormTitle').textContent = 'Edit Track';
      getEl('saveTrackBtn').textContent = 'Update Track';
      getEl('cancelTrackEditBtn').classList.remove('hidden');
      getEl('trackValueInput').value = target.value;
      getEl('trackChipInput').value = target.chip || '';
      getEl('trackKeywordsInput').value = (target.keywords || []).join(', ');
      getEl('trackItemsInput').value = (target.items || []).join('\n');
      document.querySelector('.tracks-drawer-body')?.scrollTo({ top: 0, behavior: 'smooth' });
      getEl('trackValueInput').focus();
    } else if (btn.dataset.trackAction === 'delete') {
      setAllTracks(all.filter((t) => t.id !== id));
      if (state.editingTrackId === id) resetTrackForm();
      if (!state.responsibilitiesManuallyEdited) {
        applyResponsibilitiesForTrack(getEl('techFocus').value);
        renderPreviews();
      }
      showToast(`Deleted "${target.value}".`, 'info');
    }
  });

  // Mode & Stipend Segmented Controls
  document.querySelectorAll('#modeControl .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });
  document.querySelectorAll('#stipendControl .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setStipend(btn.dataset.stipend));
  });

  // Document Accent Swatches
  document.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.addEventListener('click', () => setDocTheme(btn.dataset.docTheme));
  });

  // Regenerate Ref ID
  getEl('regenRefBtn').addEventListener('click', () => {
    getEl('refId').value = generateRefId(getEl('studentPin').value);
    renderPreviews();
    scheduleWorkingSave();
    showToast('New Reference ID generated.', 'info');
  });

  // Sync Key Responsibilities directly to the current Technology Focus
  getEl('resetTermsBtn').addEventListener('click', () => {
    state.responsibilitiesManuallyEdited = false;
    const track = getEl('techFocus').value.trim();
    applyResponsibilitiesForTrack(track);
    renderPreviews();
    scheduleWorkingSave();
    const matched = matchResponsibilities(track);
    showToast(
      track ? `Synced responsibilities for ${matched.label}.` : 'Default responsibilities restored.',
      'success'
    );
  });

  // Editor Form Tabs (Details / More / Style)
  document.querySelectorAll('.editor-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchEditorTab(tab.dataset.editorTab));
  });

  // Mobile Editor / Preview Switcher
  document.querySelectorAll('.mobile-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const view = tab.dataset.mobileView;
      document.querySelector('.studio-workspace').dataset.mobileView = view;
      document.querySelectorAll('.mobile-tab').forEach((t) => t.classList.toggle('active', t === tab));
      if (view === 'preview') setTimeout(() => applyPreviewScale(), 50);
    });
  });

  // Zoom Controls
  getEl('zoomInBtn').addEventListener('click', () => {
    const current = state.zoomMode === 'fit' ? state.fitScale : state.zoomMode;
    state.zoomMode = Math.min(1.5, Math.round((current + 0.1) * 100) / 100);
    applyPreviewScale();
  });

  // Smooth P1 / P2 Page Jump & Active Scroll Sync
  const previewVp = getEl('previewViewport');
  const setActivePagePill = (pageNum) => {
    document.querySelectorAll('.page-jump-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.jumpPage) === pageNum);
    });
  };
  document.querySelectorAll('.page-jump-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pageNum = Number(btn.dataset.jumpPage);
      const scale = state.zoomMode === 'fit' ? state.fitScale : state.zoomMode;
      const targetTop = pageNum === 2 ? Math.round((1122 + 28) * scale) : 0;
      previewVp.scrollTo({ top: targetTop, behavior: 'smooth' });
      setActivePagePill(pageNum);
    });
  });
  previewVp.addEventListener('scroll', () => {
    const scale = state.zoomMode === 'fit' ? state.fitScale : state.zoomMode;
    const midpoint = Math.round((1122 * 0.6) * scale);
    setActivePagePill(previewVp.scrollTop >= midpoint ? 2 : 1);
  }, { passive: true });
  getEl('zoomOutBtn').addEventListener('click', () => {
    const current = state.zoomMode === 'fit' ? state.fitScale : state.zoomMode;
    state.zoomMode = Math.max(0.3, Math.round((current - 0.1) * 100) / 100);
    applyPreviewScale();
  });
  getEl('zoomFitBtn').addEventListener('click', () => {
    state.zoomMode = 'fit';
    applyPreviewScale();
  });

  // Fullscreen Modal
  getEl('fullscreenBtn').addEventListener('click', openFullscreen);
  getEl('closeFullscreenBtn').addEventListener('click', closeFullscreen);
  getEl('fsDownloadBtn').addEventListener('click', () => handleExport('active'));

  // Topbar & Secondary Actions
  getEl('sampleBtn').addEventListener('click', fillSampleData);
  getEl('resetBtn').addEventListener('click', resetForm);
  getEl('saveDraftBtn').addEventListener('click', saveCurrentDraft);
  getEl('printBtn').addEventListener('click', handlePrint);
  getEl('themeToggleBtn').addEventListener('click', () => {
    const next = document.documentElement.dataset.studioTheme === 'dark' ? 'light' : 'dark';
    setStudioTheme(next);
  });

  // Drafts Drawer
  getEl('openDraftsBtn').addEventListener('click', openDraftsDrawer);
  getEl('closeDraftsBtn').addEventListener('click', closeDraftsDrawer);
  getEl('draftsBackdrop').addEventListener('click', closeDraftsDrawer);
  getEl('draftSearchInput').addEventListener('input', renderDraftsList);

  getEl('draftsList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const itemEl = btn.closest('.draft-item');
    const id = itemEl?.dataset.draftId;
    const drafts = getDrafts();
    const target = drafts.find((d) => d.id === id);
    if (!target) return;

    if (btn.dataset.action === 'load') {
      applyFormData(target.data);
      scheduleWorkingSave();
      closeDraftsDrawer();
      showToast(`Loaded ${target.data.studentName || 'draft'}`, 'success');
    } else if (btn.dataset.action === 'delete') {
      setDrafts(drafts.filter((d) => d.id !== id));
      renderDraftsList();
      showToast('Draft deleted.', 'info');
    }
  });

  getEl('clearDraftsBtn').addEventListener('click', () => {
    if (getDrafts().length === 0) return;
    setDrafts([]);
    renderDraftsList();
    showToast('All drafts cleared.', 'info');
  });

  getEl('exportJsonBtn').addEventListener('click', () => {
    const drafts = getDrafts();
    if (drafts.length === 0) {
      showToast('No drafts to export.', 'info');
      return;
    }
    const blob = new Blob([JSON.stringify(drafts, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `melmaa_drafts_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Drafts exported as JSON.', 'success');
  });

  getEl('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('Expected JSON array.');
        const existing = getDrafts();
        const existingIds = new Set(existing.map((x) => x.id));
        const valid = parsed
          .filter((x) => x && typeof x === 'object' && x.data)
          .map((x, idx) => ({
            ...x,
            id: x.id && !existingIds.has(x.id) ? x.id : `draft_${Date.now()}_${idx}`,
            savedAt: x.savedAt || new Date().toISOString(),
          }));
        setDrafts([...valid, ...existing].slice(0, 50));
        renderDraftsList();
        showToast(`Imported ${valid.length} draft(s).`, 'success');
      } catch {
        showToast('Invalid drafts JSON file.', 'error');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleExport('active');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveCurrentDraft();
    } else if (e.key === 'Escape') {
      closeDraftsDrawer();
      closeTracksDrawer();
      closeFullscreen();
    }
  });
});
