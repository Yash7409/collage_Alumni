/**
 * College Connect — Comprehensive Automated Integration Test Suite
 * Tests Auth, RBAC, Feed Cursor Pagination, Global Search, Avatar Upload, and Notifications.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = require('../server');
const { closeMongo } = require('../db/mongo');
const sqliteDb = require('../db/pool');

let testServer = null;
let BASE_URL = process.env.TEST_API_URL || '';
let UPLOADS_BASE = '';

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
    console.error(`     Error: ${err.message}`, err.cause || '');
    if (err.stack) {
      console.error(err.stack.split('\n').slice(1, 4).join('\n'));
    }
  }
}

async function run() {
  console.log('\n🚀 Starting College Connect Integration Test Suite\n');

  if (!BASE_URL) {
    await new Promise((resolve) => {
      testServer = app.listen(0, '127.0.0.1', () => {
        const port = testServer.address().port;
        BASE_URL = `http://127.0.0.1:${port}/api`;
        UPLOADS_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  }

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

  // 8. Career Hub (Genuine Jobs, Internships, Verified Courses)
  let firstOpportunityId = '';
  await test('GET /api/career/opportunities should return genuine opportunities', async () => {
    const res = await fetch(`${BASE_URL}/career/opportunities?limit=5`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.opportunities));
    assert.ok(data.opportunities.length > 0, 'Should return at least 1 opportunity');
    assert.ok(data.total >= data.opportunities.length);
    firstOpportunityId = data.opportunities[0].id;
    assert.ok(data.opportunities[0].title);
    assert.ok(data.opportunities[0].company);
    assert.ok(data.opportunities[0].apply_url);
    assert.ok(data.opportunities[0].source_name);
  });

  await test('GET /api/career/stats should return career metrics', async () => {
    const res = await fetch(`${BASE_URL}/career/stats`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(typeof data.total === 'number');
    assert.ok(typeof data.jobs === 'number');
    assert.ok(typeof data.internships === 'number');
    assert.ok(typeof data.courses === 'number');
  });

  await test('POST /api/career/opportunities/:id/bookmark should toggle bookmark', async () => {
    assert.ok(firstOpportunityId, 'Must have opportunity ID');
    const res = await fetch(`${BASE_URL}/career/opportunities/${firstOpportunityId}/bookmark`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(typeof data.bookmarked, 'boolean');
    if (!data.bookmarked) {
      const secondRes = await fetch(`${BASE_URL}/career/opportunities/${firstOpportunityId}/bookmark`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert.strictEqual(secondRes.status, 200);
      const secondData = await secondRes.json();
      assert.strictEqual(secondData.bookmarked, true);
    }
  });

  await test('GET /api/career/bookmarks should return bookmarked item', async () => {
    const res = await fetch(`${BASE_URL}/career/bookmarks`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.bookmarks));
    assert.ok(data.bookmarks.some(b => b.id === firstOpportunityId));
  });

  await test('POST /api/career/opportunities/:id/track should add to Application Tracker', async () => {
    const res = await fetch(`${BASE_URL}/career/opportunities/${firstOpportunityId}/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ notes: 'Tracked during automated test' })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.application_id);

    // Verify it appeared in /api/tracker
    const trackerRes = await fetch(`${BASE_URL}/tracker`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const trackerData = await trackerRes.json();
    assert.ok(Array.isArray(trackerData));
    assert.ok(trackerData.some(a => a.id === data.application_id));
  });

  await test('GET /api/career/recommendations should return scored personalized opportunities', async () => {
    const res = await fetch(`${BASE_URL}/career/recommendations`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.recommendations));
    if (data.recommendations.length > 0) {
      assert.ok(typeof data.recommendations[0].match_score === 'number');
    }
  });

  // Summary
  if (testServer) {
    await new Promise(resolve => testServer.close(resolve));
  }
  await closeMongo();
  sqliteDb.close();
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
