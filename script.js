/* ============================================================
   NEXUSBOOK — Contact Intelligence System
   script.js — Fetch API, Async/Await, CRUD, Validation, DOM
   ============================================================ */

// ── API Configuration ──────────────────────────────────────
const API_BASE = 'https://jsonplaceholder.typicode.com/users';
// JSONPlaceholder gives us 10 seed contacts + simulated POST/PUT/DELETE

// ── State ──────────────────────────────────────────────────
let allContacts  = [];
let filteredList = [];
let editingId    = null;
let deleteTarget = null;

// ── DOM References ─────────────────────────────────────────
const contactsGrid  = document.getElementById('contacts-grid');
const loader        = document.getElementById('loader');
const errorState    = document.getElementById('error-state');
const emptyState    = document.getElementById('empty-state');
const errorMsg      = document.getElementById('error-msg');
const totalCount    = document.getElementById('total-count');
const searchInput   = document.getElementById('search-input');
const searchClear   = document.getElementById('search-clear');
const btnSubmit     = document.getElementById('btn-submit');
const btnLabel      = document.getElementById('btn-label');
const btnCancel     = document.getElementById('btn-cancel');
const inpName       = document.getElementById('inp-name');
const inpPhone      = document.getElementById('inp-phone');
const inpEmail      = document.getElementById('inp-email');
const editIdField   = document.getElementById('edit-id');
const apiFeed       = document.getElementById('api-feed');
const modal         = document.getElementById('modal');
const modalConfirm  = document.getElementById('modal-confirm');
const modalCancel   = document.getElementById('modal-cancel');
const toast         = document.getElementById('toast');
const btnRetry      = document.getElementById('btn-retry');

// ── Canvas Background ───────────────────────────────────────
(function initCanvas() {
  const canvas = document.getElementById('bg-canvas');
  const ctx    = canvas.getContext('2d');
  let W, H, nodes = [], animFrame;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function spawnNodes(n) {
    nodes = [];
    for (let i = 0; i < n; i++) {
      nodes.push({
        x:  Math.random() * W,
        y:  Math.random() * H,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r:  1 + Math.random() * 1.5,
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // Update positions
    nodes.forEach(n => {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    });

    // Draw edges
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx   = nodes[i].x - nodes[j].x;
        const dy   = nodes[i].y - nodes[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 160) {
          const alpha = (1 - dist / 160) * 0.25;
          ctx.strokeStyle = `rgba(0, 245, 196, ${alpha})`;
          ctx.lineWidth   = 0.5;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }

    // Draw nodes
    nodes.forEach(n => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 245, 196, 0.5)';
      ctx.fill();
    });

    animFrame = requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => { resize(); spawnNodes(60); });
  resize();
  spawnNodes(60);
  draw();
})();

// ── Feed Logger ─────────────────────────────────────────────
function feedLog(msg, type = '') {
  const line = document.createElement('div');
  line.className = `feed-line ${type}`;
  const time = new Date().toLocaleTimeString('en-US', { hour12: false });
  line.textContent = `[${time}] » ${msg}`;
  apiFeed.insertBefore(line, apiFeed.firstChild);
  // Keep only last 6 lines
  while (apiFeed.children.length > 6) apiFeed.removeChild(apiFeed.lastChild);
}

// ── Toast Notification ──────────────────────────────────────
let toastTimer;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3000);
}

// ── UI State Helpers ────────────────────────────────────────
function showLoader()  { loader.style.display = 'flex';  errorState.style.display = 'none'; emptyState.style.display = 'none'; contactsGrid.style.display = 'none'; }
function showError(m)  { loader.style.display = 'none';  errorState.style.display = 'flex'; emptyState.style.display = 'none'; contactsGrid.style.display = 'none'; errorMsg.textContent = m; }
function showEmpty()   { loader.style.display = 'none';  errorState.style.display = 'none'; emptyState.style.display = 'flex'; contactsGrid.style.display = 'none'; }
function showGrid()    { loader.style.display = 'none';  errorState.style.display = 'none'; emptyState.style.display = 'none'; contactsGrid.style.display = 'grid'; }

// ── Avatar Initials ─────────────────────────────────────────
function getInitials(name) {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].substring(0, 2).toUpperCase();
}

// ── Render Cards ────────────────────────────────────────────
function renderContacts(list) {
  contactsGrid.innerHTML = '';
  totalCount.textContent = allContacts.length;

  if (!list.length) { showEmpty(); return; }
  showGrid();

  list.forEach((c, i) => {
    const card = document.createElement('div');
    card.className = 'contact-card';
    card.style.animationDelay = `${i * 0.05}s`;
    card.dataset.id = c.id;

    card.innerHTML = `
      <div class="card-header">
        <div class="card-avatar">${getInitials(c.name)}</div>
        <div class="card-meta">
          <div class="card-name">${escHtml(c.name)}</div>
          <div class="card-id">NODE #${String(c.id).padStart(4,'0')}</div>
        </div>
      </div>
      <div class="card-details">
        <div class="card-detail">
          <span class="detail-dot phone"></span>
          ${escHtml(c.phone)}
        </div>
        <div class="card-detail">
          <span class="detail-dot email"></span>
          ${escHtml(c.email)}
        </div>
      </div>
      <div class="card-actions">
        <button class="card-btn edit"  data-id="${c.id}">✎ EDIT</button>
        <button class="card-btn delete" data-id="${c.id}">⊗ REMOVE</button>
      </div>
    `;

    card.querySelector('.card-btn.edit').addEventListener('click', () => openEdit(c));
    card.querySelector('.card-btn.delete').addEventListener('click', () => openDeleteModal(c.id));
    contactsGrid.appendChild(card);
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Fetch All Contacts ──────────────────────────────────────
async function fetchContacts() {
  showLoader();
  feedLog('Connecting to API endpoint…', 'info');
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const data = await res.json();

    // Normalise JSONPlaceholder shape
    allContacts = data.map(u => ({
      id:    u.id,
      name:  u.name,
      phone: u.phone,
      email: u.email,
    }));

    filteredList = [...allContacts];
    renderContacts(filteredList);
    feedLog(`Loaded ${allContacts.length} nodes successfully`, 'success');
    showToast(`${allContacts.length} contacts loaded`, 'success');
  } catch (err) {
    showError(err.message || 'Network error — cannot reach API');
    feedLog(`Error: ${err.message}`, 'error');
    showToast('Failed to load contacts', 'error');
  }
}

// ── Add Contact ─────────────────────────────────────────────
async function addContact(payload) {
  feedLog('POST /users — creating contact…', 'info');
  const res = await fetch(API_BASE, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`POST failed: HTTP ${res.status}`);
  const created = await res.json();
  feedLog(`Contact created — ID ${created.id || 'new'}`, 'success');
  return created;
}

// ── Update Contact ──────────────────────────────────────────
async function updateContact(id, payload) {
  feedLog(`PUT /users/${id} — updating contact…`, 'info');
  const res = await fetch(`${API_BASE}/${id}`, {
    method:  'PUT',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PUT failed: HTTP ${res.status}`);
  feedLog(`Contact #${id} updated successfully`, 'success');
  return await res.json();
}

// ── Delete Contact ──────────────────────────────────────────
async function deleteContact(id) {
  feedLog(`DELETE /users/${id} — removing contact…`, 'info');
  const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`DELETE failed: HTTP ${res.status}`);
  feedLog(`Contact #${id} removed from network`, 'success');
}

// ── Validation ──────────────────────────────────────────────
function clearErrors() {
  ['name','phone','email'].forEach(f => {
    document.getElementById(`err-${f}`).textContent = '';
    document.getElementById(`inp-${f}`).classList.remove('invalid');
  });
}

function setError(field, msg) {
  document.getElementById(`err-${field}`).textContent = msg;
  document.getElementById(`inp-${field}`).classList.add('invalid');
}

function validate(name, phone, email) {
  clearErrors();
  let valid = true;

  if (!name.trim()) {
    setError('name', '⚠ Identity field cannot be empty'); valid = false;
  } else if (name.trim().length < 2) {
    setError('name', '⚠ Name must be at least 2 characters'); valid = false;
  }

  const phoneClean = phone.replace(/[\s\-().+]/g, '');
  if (!phone.trim()) {
    setError('phone', '⚠ Signal line required'); valid = false;
  } else if (!/^\d{7,15}$/.test(phoneClean)) {
    setError('phone', '⚠ Enter a valid phone number (7–15 digits)'); valid = false;
  }

  if (!email.trim()) {
    setError('email', '⚠ Data channel required'); valid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    setError('email', '⚠ Invalid email format'); valid = false;
  }

  return valid;
}

// ── Submit Handler ──────────────────────────────────────────
btnSubmit.addEventListener('click', async () => {
  const name  = inpName.value.trim();
  const phone = inpPhone.value.trim();
  const email = inpEmail.value.trim();

  if (!validate(name, phone, email)) return;

  btnSubmit.disabled = true;
  btnLabel.textContent = editingId ? '⏳ UPDATING…' : '⏳ LINKING…';

  try {
    const payload = { name, phone, email };

    if (editingId) {
      // UPDATE
      await updateContact(editingId, payload);
      const idx = allContacts.findIndex(c => c.id == editingId);
      if (idx > -1) allContacts[idx] = { id: editingId, ...payload };
      showToast(`${name} updated successfully`, 'success');
      cancelEdit();
    } else {
      // ADD — JSONPlaceholder returns id:11, mirror locally with unique id
      const result = await addContact(payload);
      const newContact = {
        id:    result.id || Date.now(),
        ...payload,
      };
      allContacts.unshift(newContact);
      resetForm();
      showToast(`${name} added to network`, 'success');
    }

    applySearch(searchInput.value);
  } catch (err) {
    feedLog(`Error: ${err.message}`, 'error');
    showToast(err.message, 'error');
  } finally {
    btnSubmit.disabled = false;
    btnLabel.textContent = editingId ? '⚡ SAVE CHANGES' : '⚡ ESTABLISH LINK';
  }
});

// ── Edit ────────────────────────────────────────────────────
function openEdit(contact) {
  editingId = contact.id;
  inpName.value  = contact.name;
  inpPhone.value = contact.phone;
  inpEmail.value = contact.email;
  editIdField.value = contact.id;

  btnLabel.textContent = '⚡ SAVE CHANGES';
  btnCancel.style.display = 'block';
  clearErrors();
  inpName.focus();
  feedLog(`Editing contact: ${contact.name}`, 'info');

  // Scroll to form on mobile
  document.querySelector('.panel-form').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
  editingId = null;
  resetForm();
  btnLabel.textContent  = '⚡ ESTABLISH LINK';
  btnCancel.style.display = 'none';
}

function resetForm() {
  inpName.value = inpPhone.value = inpEmail.value = '';
  editIdField.value = '';
  clearErrors();
}

btnCancel.addEventListener('click', cancelEdit);

// ── Delete Modal ─────────────────────────────────────────────
function openDeleteModal(id) {
  deleteTarget = id;
  modal.style.display = 'flex';
}

modalCancel.addEventListener('click', () => {
  modal.style.display = 'none';
  deleteTarget = null;
});

modal.addEventListener('click', e => {
  if (e.target === modal) {
    modal.style.display = 'none';
    deleteTarget = null;
  }
});

modalConfirm.addEventListener('click', async () => {
  if (!deleteTarget) return;
  modal.style.display = 'none';
  modalConfirm.disabled = true;

  try {
    const id = deleteTarget;
    const card = contactsGrid.querySelector(`[data-id="${id}"]`);
    if (card) {
      card.classList.add('removing');
      await new Promise(r => setTimeout(r, 280));
    }

    await deleteContact(id);
    allContacts = allContacts.filter(c => c.id != id);
    applySearch(searchInput.value);
    showToast('Contact removed from network', 'success');
  } catch (err) {
    feedLog(`Delete error: ${err.message}`, 'error');
    showToast('Failed to remove contact', 'error');
  } finally {
    modalConfirm.disabled = false;
    deleteTarget = null;
  }
});

// ── Search ───────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  const q = searchInput.value;
  searchClear.style.display = q ? 'block' : 'none';
  applySearch(q);
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchClear.style.display = 'none';
  applySearch('');
});

function applySearch(query) {
  const q = query.trim().toLowerCase();
  filteredList = q
    ? allContacts.filter(c =>
        c.name.toLowerCase().includes(q)  ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      )
    : [...allContacts];
  renderContacts(filteredList);
}

// ── Retry ────────────────────────────────────────────────────
btnRetry.addEventListener('click', fetchContacts);

// ── Boot ─────────────────────────────────────────────────────
feedLog('NexusBook v2.4 — System boot', 'info');
fetchContacts();