const TOKEN_KEY = 'sc_jwt_token';
const USER_KEY = 'sc_user_info';

function getSessionToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function getSessionUser() {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

async function apiRequest(url, options = {}) {
  const token = getSessionToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/* =========================================================
 * Dashboard & Auth Page Logic (index.html)
 * ======================================================= */
function initDashboardPage() {
  const authSection = document.getElementById('authSection');
  if (!authSection) return;

  const dashboardSection = document.getElementById('dashboardSection');
  const topbarActions = document.getElementById('topbarActions');
  const navUserBadge = document.getElementById('navUserBadge');
  const notificationBox = document.getElementById('notificationBox');
  const notificationText = document.getElementById('notificationText');
  const closeNotificationBtn = document.getElementById('closeNotificationBtn');

  const showLoginTab = document.getElementById('showLoginTab');
  const showSignupTab = document.getElementById('showSignupTab');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');

  const logoutBtn = document.getElementById('logoutBtn');
  const refreshProfileBtn = document.getElementById('refreshProfileBtn');
  const testAdminBtn = document.getElementById('testAdminBtn');
  const adminResultBox = document.getElementById('adminResultBox');

  const noteForm = document.getElementById('noteForm');
  const noteFormHeading = document.getElementById('noteFormHeading');
  const editingNoteId = document.getElementById('editingNoteId');
  const noteTitle = document.getElementById('noteTitle');
  const noteContent = document.getElementById('noteContent');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const reloadNotesBtn = document.getElementById('reloadNotesBtn');
  const notesList = document.getElementById('notesList');

  function notify(message, type = 'info') {
    notificationText.textContent = message;
    notificationBox.className = `toast ${type}`;
  }

  closeNotificationBtn.addEventListener('click', () => {
    notificationBox.classList.add('hidden');
  });

  function switchAuthTab(mode) {
    if (mode === 'login') {
      showLoginTab.classList.add('active');
      showSignupTab.classList.remove('active');
      loginForm.classList.remove('hidden');
      signupForm.classList.add('hidden');
    } else {
      showSignupTab.classList.add('active');
      showLoginTab.classList.remove('active');
      signupForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
    }
  }

  showLoginTab.addEventListener('click', () => switchAuthTab('login'));
  showSignupTab.addEventListener('click', () => switchAuthTab('signup'));

  function renderProfile(user) {
    document.getElementById('profileUsername').textContent = user.username;
    document.getElementById('profileEmail').textContent = user.email;
    document.getElementById('profileRole').textContent = user.role;
    document.getElementById('profileId').textContent = user.id;

    navUserBadge.textContent = `${user.username} (${user.role})`;
    navUserBadge.className = `badge ${user.role === 'admin' ? 'badge-admin' : 'badge-user'}`;
  }

  function resetNoteForm() {
    editingNoteId.value = '';
    noteTitle.value = '';
    noteContent.value = '';
    noteFormHeading.textContent = 'Create Secure Note';
    cancelEditBtn.classList.add('hidden');
  }

  function renderNotes(notes) {
    if (!notes.length) {
      notesList.innerHTML = '<p class="helper-text">No notes yet. Create your first personal note on the left.</p>';
      return;
    }

    notesList.innerHTML = notes
      .map(
        (note) => `
      <article class="note-item" data-id="${escapeHtml(note.id)}">
        <div class="note-header">
          <div class="note-title">${escapeHtml(note.title)}</div>
        </div>
        <div class="note-content">${escapeHtml(note.content)}</div>
        <div class="note-meta">
          <span>Note ID: ${escapeHtml(note.id)}</span>
          <span>Owner ID: ${escapeHtml(note.ownerId)}</span>
          <span>Created: ${new Date(note.createdAt).toLocaleString()}</span>
          <span>Updated: ${new Date(note.updatedAt).toLocaleString()}</span>
        </div>
        <div class="note-actions">
          <button type="button" class="btn btn-secondary btn-sm edit-note-btn">Edit</button>
          <button type="button" class="btn btn-danger btn-sm delete-note-btn">Delete</button>
        </div>
      </article>
    `
      )
      .join('');

    notesList.querySelectorAll('.edit-note-btn').forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const target = notes[idx];
        editingNoteId.value = target.id;
        noteTitle.value = target.title;
        noteContent.value = target.content;
        noteFormHeading.textContent = 'Edit Note';
        cancelEditBtn.classList.remove('hidden');
        noteTitle.focus();
      });
    });

    notesList.querySelectorAll('.delete-note-btn').forEach((btn, idx) => {
      btn.addEventListener('click', async () => {
        const target = notes[idx];
        const res = await apiRequest(`/api/notes/${target.id}`, { method: 'DELETE' });
        if (res.ok) {
          notify('Note deleted successfully.', 'success');
          if (editingNoteId.value === target.id) {
            resetNoteForm();
          }
          await loadNotes();
        } else {
          notify(res.data.message || 'Failed to delete note.', 'error');
        }
      });
    });
  }

  async function loadNotes() {
    const res = await apiRequest('/api/notes');
    if (res.ok) {
      renderNotes(res.data.notes || []);
    } else if (res.status === 401) {
      handleSessionExpired();
    } else {
      notify(res.data.message || 'Could not load notes.', 'error');
    }
  }

  async function loadProfile() {
    const res = await apiRequest('/api/profile');
    if (res.ok && res.data.user) {
      saveSession(getSessionToken(), res.data.user);
      renderProfile(res.data.user);
      return true;
    }
    if (res.status === 401) {
      handleSessionExpired();
    }
    return false;
  }

  function handleSessionExpired() {
    clearSession();
    showAuthView();
    notify('Session expired or invalid. Please log in again.', 'error');
  }

  async function showDashboardView() {
    const user = getSessionUser();
    if (!user || !getSessionToken()) {
      showAuthView();
      return;
    }

    authSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    topbarActions.classList.remove('hidden');
    adminResultBox.classList.add('hidden');

    renderProfile(user);
    const valid = await loadProfile();
    if (valid) {
      await loadNotes();
    }
  }

  function showAuthView() {
    dashboardSection.classList.add('hidden');
    topbarActions.classList.add('hidden');
    authSection.classList.remove('hidden');
    adminResultBox.classList.add('hidden');
  }

  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('signupUsername').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;

    const res = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });

    if (res.ok) {
      notify(`Account created for ${res.data.user.username}! Please log in.`, 'success');
      signupForm.reset();
      document.getElementById('loginEmail').value = email;
      switchAuthTab('login');
    } else {
      notify(res.data.message || 'Signup failed.', 'error');
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (res.ok && res.data.token) {
      saveSession(res.data.token, res.data.user);
      loginForm.reset();
      notify(`Welcome back, ${res.data.user.username}!`, 'success');
      await showDashboardView();
    } else {
      notify(res.data.message || 'Login failed.', 'error');
    }
  });

  logoutBtn.addEventListener('click', () => {
    clearSession();
    resetNoteForm();
    showAuthView();
    notify('Logged out successfully.', 'info');
  });

  refreshProfileBtn.addEventListener('click', async () => {
    const ok = await loadProfile();
    if (ok) {
      notify('Protected /api/profile verified with valid JWT.', 'success');
    }
  });

  testAdminBtn.addEventListener('click', async () => {
    const res = await apiRequest('/api/admin');
    adminResultBox.classList.remove('hidden');
    adminResultBox.textContent = `HTTP ${res.status}\n${JSON.stringify(res.data, null, 2)}`;
    if (res.ok) {
      notify('Admin access granted (HTTP 200).', 'success');
    } else {
      notify(`Admin access denied (HTTP ${res.status}): ${res.data.message}`, 'error');
    }
  });

  noteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = editingNoteId.value;
    const payload = {
      title: noteTitle.value.trim(),
      content: noteContent.value.trim()
    };

    const res = id
      ? await apiRequest(`/api/notes/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiRequest('/api/notes', { method: 'POST', body: JSON.stringify(payload) });

    if (res.ok) {
      notify(id ? 'Note updated successfully.' : 'Note created successfully.', 'success');
      resetNoteForm();
      await loadNotes();
    } else {
      notify(res.data.message || 'Failed to save note.', 'error');
    }
  });

  cancelEditBtn.addEventListener('click', resetNoteForm);
  reloadNotesBtn.addEventListener('click', loadNotes);

  if (getSessionToken() && getSessionUser()) {
    showDashboardView();
  } else {
    showAuthView();
  }
}

/* =========================================================
 * Real-Time Chat Page Logic (chat.html)
 * ======================================================= */
function initChatPage() {
  const chatMainSection = document.getElementById('chatMainSection');
  if (!chatMainSection) return;

  const chatLoginSection = document.getElementById('chatLoginSection');
  const chatQuickLoginForm = document.getElementById('chatQuickLoginForm');
  const chatNotification = document.getElementById('chatNotification');
  const chatNotificationText = document.getElementById('chatNotificationText');
  const socketStatusBadge = document.getElementById('socketStatusBadge');
  const chatLogoutBtn = document.getElementById('chatLogoutBtn');

  const chatUsername = document.getElementById('chatUsername');
  const chatRole = document.getElementById('chatRole');
  const chatCurrentRoom = document.getElementById('chatCurrentRoom');
  const chatRoomTitle = document.getElementById('chatRoomTitle');
  const roomForm = document.getElementById('roomForm');
  const roomInput = document.getElementById('roomInput');
  const chatMessages = document.getElementById('chatMessages');
  const chatMessageForm = document.getElementById('chatMessageForm');
  const chatMessageInput = document.getElementById('chatMessageInput');

  let socket = null;
  let activeRoom = 'general';

  function notifyChat(message, type = 'info') {
    chatNotificationText.textContent = message;
    chatNotification.className = `toast ${type}`;
  }

  function appendSystemMessage(text, timestamp) {
    const div = document.createElement('div');
    div.className = 'msg system';
    const time = timestamp ? new Date(timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();
    div.textContent = `${text} (${time})`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendChatMessage(data) {
    const currentUser = getSessionUser();
    const isOwn = currentUser && data.userId === currentUser.id;
    const div = document.createElement('div');
    div.className = `msg ${isOwn ? 'own' : ''}`;
    const time = new Date(data.timestamp).toLocaleTimeString();

    div.innerHTML = `
      <div class="msg-meta">
        <span class="msg-sender">${escapeHtml(data.sender)} (${escapeHtml(data.role || 'user')})</span>
        <span>${escapeHtml(time)}</span>
      </div>
      <div>${escapeHtml(data.message)}</div>
    `;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function connectSocket() {
    const token = getSessionToken();
    const user = getSessionUser();

    if (!token || !user) {
      chatMainSection.classList.add('hidden');
      chatLoginSection.classList.remove('hidden');
      chatLogoutBtn.classList.add('hidden');
      return;
    }

    chatLoginSection.classList.add('hidden');
    chatMainSection.classList.remove('hidden');
    chatLogoutBtn.classList.remove('hidden');

    chatUsername.textContent = user.username;
    chatRole.textContent = user.role;

    if (socket) {
      socket.disconnect();
    }

    socket = io({
      auth: { token }
    });

    socket.on('connect', () => {
      socketStatusBadge.textContent = 'Connected';
      socketStatusBadge.className = 'badge badge-online';
      socket.emit('joinRoom', activeRoom);
    });

    socket.on('connect_error', (err) => {
      socketStatusBadge.textContent = 'Auth Failed';
      socketStatusBadge.className = 'badge badge-offline';
      notifyChat(err.message || 'Socket authentication failed.', 'error');
    });

    socket.on('disconnect', () => {
      socketStatusBadge.textContent = 'Disconnected';
      socketStatusBadge.className = 'badge badge-offline';
    });

    socket.on('systemMessage', (data) => {
      appendSystemMessage(data.message, data.timestamp);
    });

    socket.on('receiveMessage', (data) => {
      appendChatMessage(data);
    });
  }

  roomForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextRoom = roomInput.value.trim() || 'general';
    activeRoom = nextRoom;
    chatCurrentRoom.textContent = activeRoom;
    chatRoomTitle.textContent = `Room: #${activeRoom}`;
    chatMessages.innerHTML = '';
    if (socket && socket.connected) {
      socket.emit('joinRoom', activeRoom);
    }
  });

  chatMessageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = chatMessageInput.value.trim();
    if (!message || !socket || !socket.connected) return;

    socket.emit('chatMessage', { room: activeRoom, message });
    chatMessageInput.value = '';
    chatMessageInput.focus();
  });

  chatQuickLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('chatLoginEmail').value.trim();
    const password = document.getElementById('chatLoginPassword').value;

    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (res.ok && res.data.token) {
      saveSession(res.data.token, res.data.user);
      chatQuickLoginForm.reset();
      chatNotification.classList.add('hidden');
      connectSocket();
    } else {
      notifyChat(res.data.message || 'Login failed.', 'error');
    }
  });

  chatLogoutBtn.addEventListener('click', () => {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    clearSession();
    chatMessages.innerHTML = '';
    connectSocket();
    notifyChat('Logged out from chat.', 'info');
  });

  connectSocket();
}

document.addEventListener('DOMContentLoaded', () => {
  initDashboardPage();
  initChatPage();
});
