/**
 * College Connect — Comprehensive Automated Integration Test Suite
 * Tests Auth, RBAC, Feed Cursor Pagination, Global Search, Avatar Upload, and Notifications.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.TEST_API_URL || 'http://localhost:3000/api';
const UPLOADS_BASE = 'http://localhost:3000';

let studentToken = '';
let studentUser = null;
let adminToken = '';
let adminUser = null;

let totalTests = 0;
let passedTests = 0;

async function test(name, fn) {
  totalTests++;
  try {
    process.stdout.write(`  ⏳ ${name}... `);
    await fn();
    passedTests++;
    console.log('✅ PASS');
  } catch (err) {
    console.log('❌ FAIL');
    console.error(`     Error: ${err.message}`);
    if (err.stack) {
      console.error(err.stack.split('\n').slice(1, 4).join('\n'));
    }
  }
}

async function run() {
  console.log('\n🚀 Starting College Connect Integration Test Suite\n');

  // 1. Health & Server Check
  await test('GET /api/health should return ok and db info', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.strictEqual(data.status, 'ok');
    assert.strictEqual(data.db, 'sqlite');
  });

  // 2. Authentication & Validation
  await test('POST /api/auth/login with invalid password should return 401', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@college.edu', password: 'wrongpassword' })
    });
    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.match(data.error.toLowerCase(), /invalid/);
  });

  await test('POST /api/auth/login with student credentials should return token and profile', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@college.edu', password: 'test1234' })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.token, 'Token must be present');
    assert.strictEqual(data.user.email, 'test@college.edu');
    assert.strictEqual(data.user.role, 'final');
    studentToken = data.token;
    studentUser = data.user;
  });

  await test('POST /api/auth/login with admin credentials should return admin token', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@college.edu', password: 'adminpassword123' })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'admin');
    adminToken = data.token;
    adminUser = data.user;
  });

  // 3. RBAC (Role-Based Access Control)
  await test('GET /api/users/admin/pending with Student token should return 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}/users/admin/pending`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 403, 'Students must not access admin endpoints');
    const data = await res.json();
    assert.match(data.error.toLowerCase(), /admin/);
  });

  await test('GET /api/users/admin/pending with Admin token should return 200 OK', async () => {
    const res = await fetch(`${BASE_URL}/users/admin/pending`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data), 'Result must be an array');
  });

  // 4. Feed Cursor Pagination
  await test('GET /api/posts?limit=2 should return paginated posts with cursor', async () => {
    const res = await fetch(`${BASE_URL}/posts?limit=2`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.posts, 'posts array must exist');
    assert.ok(data.posts.length <= 2, 'posts length must respect limit');
    assert.ok('has_more' in data, 'has_more boolean must be returned');
    if (data.has_more) {
      assert.ok(data.next_cursor, 'next_cursor must be provided when has_more is true');

      // Test next cursor fetch
      const nextRes = await fetch(`${BASE_URL}/posts?limit=2&cursor=${encodeURIComponent(data.next_cursor)}`, {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert.strictEqual(nextRes.status, 200);
      const nextData = await nextRes.json();
      assert.ok(Array.isArray(nextData.posts));
    }
  });

  // 5. Global Search
  await test('GET /api/search?q=Yash should find Yash in users category', async () => {
    const res = await fetch(`${BASE_URL}/search?q=Yash`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.results, 'results object must exist');
    assert.ok(data.total >= 1, 'total results should be at least 1');
    const found = data.results.users.some(u => u.name.includes('Yash'));
    assert.ok(found, 'Should find user Yash');
  });

  await test('GET /api/search with query < 2 chars should return total: 0 gracefully', async () => {
    const res = await fetch(`${BASE_URL}/search?q=a`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.total, 0);
  });

  await test('GET /api/search?q=CSE&category=groups should return category-specific matches', async () => {
    const res = await fetch(`${BASE_URL}/search?q=CSE&category=groups`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.results.users.length, 0, 'Non-group categories should be empty');
    assert.ok(data.results.groups.length >= 1, 'Should find CSE group');
  });

  // 6. Profile Avatar Upload Validation (Multer)
  await test('POST /api/users/avatar without token should return 401', async () => {
    const res = await fetch(`${BASE_URL}/users/avatar`, { method: 'POST' });
    assert.strictEqual(res.status, 401);
  });

  await test('POST /api/users/avatar with invalid file type (.txt) should be rejected', async () => {
    const boundary = '----WebKitFormBoundaryTest123456';
    const body = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="avatar"; filename="malicious.txt"',
      'Content-Type: text/plain',
      '',
      'Hello malicious payload',
      `--${boundary}--`
    ].join('\r\n');

    const res = await fetch(`${BASE_URL}/users/avatar`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.match(data.error.toLowerCase(), /jpg|png|webp|gif|image/);
  });

  let uploadedAvatarUrl = '';
  await test('POST /api/users/avatar with valid 1x1 transparent PNG should succeed', async () => {
    // 1x1 transparent PNG bytes
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );
    const boundary = '----WebKitFormBoundaryPngTest123';
    const bodyHead = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="avatar"; filename="test_avatar.png"\r\nContent-Type: image/png\r\n\r\n`
    );
    const bodyTail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const fullBody = Buffer.concat([bodyHead, pngBuffer, bodyTail]);

    const res = await fetch(`${BASE_URL}/users/avatar`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: fullBody
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.avatar_url, 'avatar_url must be returned');
    assert.ok(data.avatar_url.startsWith('/uploads/avatars/'));
    uploadedAvatarUrl = data.avatar_url;
  });

  await test('Static server should serve uploaded avatar successfully', async () => {
    assert.ok(uploadedAvatarUrl, 'Avatar URL must exist from previous test');
    const res = await fetch(`${UPLOADS_BASE}${uploadedAvatarUrl}`);
    assert.strictEqual(res.status, 200, 'Uploaded avatar must be accessible via static route');
    const contentType = res.headers.get('content-type');
    assert.ok(contentType.includes('image/png') || contentType.includes('application/octet-stream'));
  });

  // 7. Notifications
  await test('GET /api/notifications should return notification list', async () => {
    const res = await fetch(`${BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
  });

  await test('GET /api/notifications/count should return numeric count', async () => {
    const res = await fetch(`${BASE_URL}/notifications/count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(typeof data.count, 'number');
  });

  // Summary
  console.log(`\n========================================`);
  console.log(`📊 Test Results: ${passedTests}/${totalTests} Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log(`========================================\n`);

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Fatal test runner failure:', err);
  process.exit(1);
});
