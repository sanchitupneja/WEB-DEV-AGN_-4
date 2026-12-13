require('dotenv').config();
const assert = require('assert');
const jwt = require('jsonwebtoken');

const BASE_URL = `http://127.0.0.1:${process.env.PORT || 5000}`;
const WS_URL = `ws://127.0.0.1:${process.env.PORT || 5000}/socket.io/?EIO=4&transport=websocket`;

const results = [];

async function runCase(name, fn) {
  const start = Date.now();
  try {
    const details = await fn();
    const durationMs = Date.now() - start;
    results.push({ name, status: 'PASS', durationMs, details: details || 'OK' });
    console.log(`[PASS] ${name} (${durationMs}ms)${details ? ' - ' + details : ''}`);
  } catch (error) {
    const durationMs = Date.now() - start;
    results.push({ name, status: 'FAIL', durationMs, details: error.message });
    console.error(`[FAIL] ${name} (${durationMs}ms) - ${error.message}`);
  }
}

async function api(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

/**
 * Minimal Engine.IO v4 + Socket.IO v4 WebSocket test client using Node's built-in WebSocket.
 */
function connectSocketIO(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const listeners = {};
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        ws.close();
        reject(new Error('Socket connection timed out'));
      }
    }, 5000);

    function emitPacket(eventName, payload) {
      const body = payload === undefined ? [eventName] : [eventName, payload];
      ws.send(`42${JSON.stringify(body)}`);
    }

    function on(eventName, handler) {
      listeners[eventName] = listeners[eventName] || [];
      listeners[eventName].push(handler);
    }

    function dispatch(eventName, payload) {
      const list = listeners[eventName] || [];
      for (const fn of list) fn(payload);
    }

    ws.onmessage = (evt) => {
      const msg = typeof evt.data === 'string' ? evt.data : String(evt.data);
      if (msg === '2') {
        ws.send('3');
        return;
      }
      if (msg.startsWith('0')) {
        // Engine.IO open -> send Socket.IO CONNECT packet with auth token
        const authPayload = token ? JSON.stringify({ token }) : '{}';
        ws.send(`40${authPayload}`);
        return;
      }
      if (msg.startsWith('40')) {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          resolve({ ws, emitPacket, on, close: () => ws.close() });
        }
        return;
      }
      if (msg.startsWith('44')) {
        // Socket.IO CONNECT_ERROR
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          const errJson = msg.slice(2);
          let parsed = { message: errJson };
          try {
            parsed = JSON.parse(errJson);
          } catch {}
          ws.close();
          reject(new Error(parsed.message || 'Socket authentication rejected'));
        }
        return;
      }
      if (msg.startsWith('42')) {
        try {
          const [eventName, payload] = JSON.parse(msg.slice(2));
          dispatch(eventName, payload);
        } catch {}
      }
    };

    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error('WebSocket transport error'));
      }
    };
  });
}

async function main() {
  const uniqueSuffix = Date.now();
  const user1 = {
    username: `UserOne_${uniqueSuffix}`,
    email: `user1_${uniqueSuffix}@test.local`,
    password: 'Password123!'
  };
  const user2 = {
    username: `UserTwo_${uniqueSuffix}`,
    email: `user2_${uniqueSuffix}@test.local`,
    password: 'Password123!'
  };
  const adminCreds = {
    email: process.env.ADMIN_EMAIL || 'admin@secureconnect.local',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456'
  };

  let user1Token = '';
  let user2Token = '';
  let adminToken = '';
  let createdNoteId = '';

  console.log('==============================================================');
  console.log(' Secure Connect & Communication Platform - Automated Test Suite');
  console.log(` Target Server: ${BASE_URL}`);
  console.log('==============================================================\n');

  await runCase('01. Health Check (GET /api/health)', async () => {
    const res = await api('/api/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, 'OK');
    assert.strictEqual(res.data.database, 'connected');
    return `HTTP 200, database=${res.data.database}`;
  });

  await runCase('02. Successful User Signup (POST /api/auth/signup)', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ ...user1, role: 'admin' }) // Verify role escalation is blocked
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.user.role, 'user');
    assert.strictEqual(res.data.user.password, undefined);
    return `HTTP 201, assigned role=${res.data.user.role}, password excluded`;
  });

  await runCase('03. Duplicate Email Registration Rejected (409)', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(user1)
    });
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.data.success, false);
    return `HTTP 409, message="${res.data.message}"`;
  });

  await runCase('04. Second User Signup for Isolation & Chat Tests', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(user2)
    });
    assert.strictEqual(res.status, 201);
    return `HTTP 201, username=${res.data.user.username}`;
  });

  await runCase('05. Successful Login & JWT Generation (POST /api/auth/login)', async () => {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: user1.email, password: user1.password })
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.token);
    assert.strictEqual(res.data.user.password, undefined);
    user1Token = res.data.token;

    const res2 = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: user2.email, password: user2.password })
    });
    assert.strictEqual(res2.status, 200);
    user2Token = res2.data.token;
    return `HTTP 200, JWT issued with expiresIn=${res.data.expiresIn}`;
  });

  await runCase('06. Incorrect Password Rejected (401)', async () => {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: user1.email, password: 'WrongPassword!' })
    });
    assert.strictEqual(res.status, 401);
    return `HTTP 401, message="${res.data.message}"`;
  });

  await runCase('07. Protected Route Without Token Rejected (401)', async () => {
    const res = await api('/api/profile');
    assert.strictEqual(res.status, 401);
    return `HTTP 401, message="${res.data.message}"`;
  });

  await runCase('08. Protected Route With Valid Token Allowed (200)', async () => {
    const res = await api('/api/profile', {
      headers: { Authorization: `Bearer ${user1Token}` }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.user.email, user1.email);
    assert.strictEqual(res.data.user.password, undefined);
    return `HTTP 200, user=${res.data.user.username}`;
  });

  await runCase('09. Invalid JWT Token Rejected (401)', async () => {
    const res = await api('/api/profile', {
      headers: { Authorization: 'Bearer invalid.jwt.token' }
    });
    assert.strictEqual(res.status, 401);
    return `HTTP 401, message="${res.data.message}"`;
  });

  await runCase('10. Expired JWT Token Rejected (401)', async () => {
    const expiredToken = jwt.sign(
      { userId: '000000000000000000000001', username: 'ExpiredUser', role: 'user' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const res = await api('/api/profile', {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    assert.strictEqual(res.status, 401);
    assert.ok(res.data.message.toLowerCase().includes('expired'));
    return `HTTP 401, message="${res.data.message}"`;
  });

  await runCase('11. Create Note (POST /api/notes)', async () => {
    const res = await api('/api/notes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        title: 'Lab 4 Security Note',
        content: 'Testing authenticated CRUD with ownership verification.'
      })
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.data.note.id);
    assert.ok(res.data.note.ownerId);
    assert.ok(res.data.note.createdAt);
    assert.ok(res.data.note.updatedAt);
    createdNoteId = res.data.note.id;
    return `HTTP 201, noteId=${createdNoteId}`;
  });

  await runCase('12. Read Personal Notes (GET /api/notes)', async () => {
    const res = await api('/api/notes', {
      headers: { Authorization: `Bearer ${user1Token}` }
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.data.notes.some((n) => n.id === createdNoteId));
    return `HTTP 200, count=${res.data.count}`;
  });

  await runCase('13. Update Own Note (PUT /api/notes/:id)', async () => {
    const res = await api(`/api/notes/${createdNoteId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${user1Token}` },
      body: JSON.stringify({
        title: 'Lab 4 Security Note (Updated)',
        content: 'Updated content verified.'
      })
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.note.title, 'Lab 4 Security Note (Updated)');
    return `HTTP 200, updatedTitle="${res.data.note.title}"`;
  });

  await runCase("14. Prevent Accessing/Modifying Another User's Note (403)", async () => {
    const listRes = await api('/api/notes', {
      headers: { Authorization: `Bearer ${user2Token}` }
    });
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.data.notes.some((n) => n.id === createdNoteId), false);

    const putRes = await api(`/api/notes/${createdNoteId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${user2Token}` },
      body: JSON.stringify({ title: 'Tampered', content: 'Tampered' })
    });
    assert.strictEqual(putRes.status, 403);

    const delRes = await api(`/api/notes/${createdNoteId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` }
    });
    assert.strictEqual(delRes.status, 403);
    return 'HTTP 403 on PUT & DELETE; User 2 list isolated';
  });

  await runCase('15. Delete Own Note (DELETE /api/notes/:id)', async () => {
    const res = await api(`/api/notes/${createdNoteId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user1Token}` }
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.deletedId, createdNoteId);
    return `HTTP 200, deletedId=${res.data.deletedId}`;
  });

  await runCase('16. Normal User Accessing Admin Route Denied (403)', async () => {
    const res = await api('/api/admin', {
      headers: { Authorization: `Bearer ${user1Token}` }
    });
    assert.strictEqual(res.status, 403);
    return `HTTP 403, message="${res.data.message}"`;
  });

  await runCase('17. Admin Successfully Accessing Admin Route (200)', async () => {
    const loginRes = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(adminCreds)
    });
    assert.strictEqual(loginRes.status, 200);
    adminToken = loginRes.data.token;

    const adminRes = await api('/api/admin', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(adminRes.status, 200);
    assert.ok(adminRes.data.stats.totalUsers >= 1);
    return `HTTP 200, totalUsers=${adminRes.data.stats.totalUsers}, totalNotes=${adminRes.data.stats.totalNotes}`;
  });

  await runCase('18. Unauthenticated Socket.IO Connection Rejected', async () => {
    let rejected = false;
    try {
      await connectSocketIO(null);
    } catch (err) {
      rejected = true;
      return `Rejected with error: "${err.message}"`;
    }
    assert.strictEqual(rejected, true, 'Expected unauthenticated socket to be rejected');
  });

  await runCase('19. Real-Time Chat Between Two Authenticated Users', async () => {
    const client1 = await connectSocketIO(user1Token);
    const client2 = await connectSocketIO(user2Token);

    const receivedByClient2 = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Client 2 did not receive chat message')), 4000);
      client2.on('receiveMessage', (data) => {
        if (data.sender === user1.username && data.message === 'Hello from User 1!') {
          clearTimeout(timer);
          resolve(data);
        }
      });
    });

    client1.emitPacket('joinRoom', 'lab4-room');
    client2.emitPacket('joinRoom', 'lab4-room');
    await new Promise((r) => setTimeout(r, 200));

    client1.emitPacket('chatMessage', { room: 'lab4-room', message: 'Hello from User 1!' });
    const msg = await receivedByClient2;

    client1.close();
    client2.close();
    return `Delivered in room="${msg.room}" from "${msg.sender}" at ${msg.timestamp}`;
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;

  console.log('\n==============================================================');
  console.log(` Test Summary: ${passed}/${results.length} Passed, ${failed} Failed`);
  console.log('==============================================================');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main();
