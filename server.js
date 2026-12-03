import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCvData } from './src/cvLoader.js';
import {
  createGeminiResponder,
  InputValidationError,
  validateChatInput,
} from './src/gemini.js';
import { createRateLimiter } from './src/rateLimit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

/**
 * Builds and configures the Express application.
 * @param {object} [options] - Optional dependency overrides for testing.
 * @returns {import('express').Express}
 */
export function createApp(options = {}) {
  const app = express();
  const cvData = options.cvData || loadCvData();
  const generateReply =
    options.generateReply ||
    createGeminiResponder({
      cvData,
      apiKey: options.apiKey ?? process.env.GEMINI_API_KEY,
      model: options.model ?? process.env.GEMINI_MODEL,
      generateFn: options.generateFn,
    });
  const chatRateLimiter =
    options.rateLimiter ||
    createRateLimiter({
      minuteMax: options.minuteMax ?? 15,
      hourMax: options.hourMax ?? 60,
    });

  // Trust the first proxy hop (e.g., Render) so req.ip reflects the real client IP.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '16kb' }));
  app.use(express.static(PUBLIC_DIR));

  const healthPayload = (_req, res) => {
    res.json({
      ok: true,
      status: 'healthy',
      geminiConfigured: Boolean(options.apiKey ?? process.env.GEMINI_API_KEY),
    });
  };

  app.get('/healthz', healthPayload);
  app.get('/api/health', healthPayload);

  app.get('/api/cv', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(cvData);
  });

  app.post('/api/chat', chatRateLimiter, async (req, res) => {
    let validated;
    try {
      validated = validateChatInput(req.body);
    } catch (err) {
      if (err instanceof InputValidationError) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(400).json({ error: 'Invalid chat request.' });
    }

    try {
      const reply = await generateReply(validated);
      return res.json({ reply });
    } catch (err) {
      const status = err?.statusCode === 503 ? 503 : 502;
      console.error('Chat handler error:', err?.message || 'Unknown error');
      return res.status(status).json({
        error:
          status === 503
            ? 'The AI Career Assistant is temporarily unconfigured.'
            : 'The AI Career Assistant is temporarily unavailable. Please try again shortly.',
      });
    }
  });

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request payload is too large.' });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const port = Number(process.env.PORT) || 3000;
  const host = '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`Server listening on http://${host}:${port}`);
  });
}
