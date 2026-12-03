import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.js';
import { buildSystemInstruction } from '../src/gemini.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

async function startTestServer(appOptions = {}) {
  const app = createApp(appOptions);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('GET / serves the CV HTML page and health endpoints return 200 without secrets', async () => {
  const srv = await startTestServer({
    apiKey: 'dummy-test-key-never-exposed',
    generateFn: async () => 'ok',
  });
  try {
    const homeRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.equal(html.includes('Arif Mert Şengel'), true);

    for (const route of ['/healthz', '/api/health']) {
      const res = await fetch(`${srv.baseUrl}${route}`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.ok, true);
      assert.equal(body.geminiConfigured, true);
      assert.equal(JSON.stringify(body).includes('dummy-test-key'), false);
    }
  } finally {
    await srv.close();
  }
});

test('GET /api/cv returns updated Double Major CV in reverse chronological order without excluded data', async () => {
  const srv = await startTestServer({ generateFn: async () => 'ok' });
  try {
    const res = await fetch(`${srv.baseUrl}/api/cv`);
    assert.equal(res.status, 200);
    const cv = await res.json();
    const serialized = JSON.stringify(cv);

    assert.equal(cv.profile.name, 'Arif Mert Şengel');
    assert.deepEqual(cv.profile.departments, [
      'International Trade',
      'Management Information Systems',
    ]);
    assert.equal(cv.profile.statusLine, 'Double Major Student | Operations Intern');
    assert.equal(cv.profile.university, 'Boğaziçi University');
    assert.equal(cv.profile.email, 'mertsengel125@gmail.com');
    assert.equal(cv.profile.location, 'Istanbul, Türkiye');
    assert.equal(
      cv.education[0].degree,
      'International Trade & Management Information Systems — Double Major Program'
    );

    assert.equal(cv.experience.length, 3);
    assert.equal(cv.experience[0].company, 'Navlungo – ParkPalet');
    assert.equal(cv.experience[1].company, 'Wanderia');
    assert.equal(cv.experience[2].company, 'İnceoğlu Gübre Ltd.');

    // Verify excluded experience and private PII are completely absent
    assert.equal(/güven\s*kuyumculuk/i.test(serialized), false);
    assert.equal(/\+90\s*\d{3}/.test(serialized), false);
    assert.equal(/sar[ıi]yer/i.test(serialized), false);

    // Verify system prompt shares the exact same boundary
    const prompt = buildSystemInstruction(cv);
    assert.equal(/güven\s*kuyumculuk/i.test(prompt), false);
    assert.equal(prompt.includes('Navlungo – ParkPalet'), true);
    assert.equal(prompt.includes('Management Information Systems'), true);
  } finally {
    await srv.close();
  }
});

test('POST /api/chat validates input and returns assistant reply', async () => {
  const srv = await startTestServer({
    minuteMax: 10,
    hourMax: 20,
    generateFn: async ({ message }) => `Mock reply for: ${message}`,
  });

  try {
    const badRes = await fetch(`${srv.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(badRes.status, 400);

    const longRes = await fetch(`${srv.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(801) }),
    });
    assert.equal(longRes.status, 400);

    const okRes = await fetch(`${srv.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Are you pursuing a double major?',
        history: [{ role: 'user', text: 'Previous question' }],
      }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.reply, 'Mock reply for: Are you pursuing a double major?');
  } finally {
    await srv.close();
  }
});

test('POST /api/chat enforces per-IP rate limiting', async () => {
  const srv = await startTestServer({
    minuteMax: 2,
    hourMax: 5,
    generateFn: async ({ message }) => `Mock reply for: ${message}`,
  });

  try {
    for (let i = 1; i <= 2; i += 1) {
      const okRes = await fetch(`${srv.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Question ${i}` }),
      });
      assert.equal(okRes.status, 200);
    }

    const limitedRes = await fetch(`${srv.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Question 3' }),
    });
    assert.equal(limitedRes.status, 429);
    assert.ok(limitedRes.headers.get('retry-after'));
  } finally {
    await srv.close();
  }
});

test('Frontend public files never contain API keys or excluded content', () => {
  const publicDir = path.join(ROOT_DIR, 'public');
  if (!fs.existsSync(publicDir)) return;

  const files = fs.readdirSync(publicDir);
  for (const file of files) {
    const fullPath = path.join(publicDir, file);
    if (!fs.statSync(fullPath).isFile()) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.equal(content.includes('GEMINI_API_KEY'), false);
    assert.equal(content.includes('REDNER_API_KEY'), false);
    assert.equal(content.includes('RENDER_API_KEY'), false);
    assert.equal(/güven\s*kuyumculuk/i.test(content), false);
    assert.equal(/\+90\s*\d{3}/.test(content), false);
  }
});
