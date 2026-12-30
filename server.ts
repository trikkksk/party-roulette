import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Initialize server-side Gemini client only when key is present
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Simple per-IP in-memory rate limiter for AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, limit = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

const VALID_CATEGORIES = new Set([
  'classic', 'never', 'likely', 'truth_or_dare', 'spicy',
  'crazy', 'rather', 'knows_me', 'quick_fire', 'secret',
  'rules', 'minigames', 'nye',
]);

const VALID_INTENSITIES = new Set(['chill', 'party', 'wild', 'spicy', 'chaos']);

const UNSAFE_WORDS = /\b(chug|shotgun|down it|finish your bottle|forced drink|blackout|vypi cel[uú] f[lľ]a[sš]u|do dna povinne)\b/i;

function sanitizeText(input: unknown, maxLen = 300): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiAvailable: !!getGeminiClient() });
  });

  // Server-side Gemini AI custom card generator
  app.post('/api/cards/generate', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip, 12, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const theme = sanitizeText(req.body?.theme, 120) || 'house party with friends';
    const category = VALID_CATEGORIES.has(req.body?.category) ? String(req.body.category) : 'classic';
    const intensity = VALID_INTENSITIES.has(req.body?.intensity) ? String(req.body.intensity) : 'party';
    const count = Math.min(6, Math.max(1, Number(req.body?.count) || 3));

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          category === 'spicy' || intensity === 'spicy'
            ? 'You write extremely spicy, bold, cheeky, unapologetically flirty 18+ adult party game cards in BOTH natural Slovak (sk) and natural English (en) — think steamy confessions, risky hookup/kissing questions, body-language tension dares, and guilty-pleasure secrets. Keep everything strictly consensual, playful, and safe (no forced drinking, chugging, hate speech, or non-consensual acts). Always add "if both agree / ak obaja súhlasíte" for physical dares. Use PLAYER_1, PLAYER_2, RANDOM_PLAYER, or ALL_PLAYERS placeholders.'
            : 'You write witty, playful, respectful party game cards in BOTH natural Slovak (sk) and natural English (en). ' +
              'Never include forced drinking, chugging, rapid drinking, mandatory shots, hate speech, or non-consensual content. ' +
              'Optional symbolic sips, toasts, and water breaks are fine. Use placeholders PLAYER_1, PLAYER_2, RANDOM_PLAYER, or ALL_PLAYERS when referencing players.',
        input: `Generate ${count} unique party game cards for theme "${theme}", category "${category}", intensity "${intensity}". Return strictly JSON array.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sk: { type: 'string', description: 'Card prompt in natural Slovak (max 240 chars).' },
                en: { type: 'string', description: 'Card prompt in natural English (max 240 chars).' },
              },
              required: ['sk', 'en'],
            },
          },
        },
      });

      const raw = interaction.output_text?.trim() || '[]';
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        res.status(502).json({ error: 'Unexpected AI response format.' });
        return;
      }

      const cards = parsed
        .map((item: { sk?: unknown; en?: unknown }) => ({
          sk: sanitizeText(item?.sk, 300),
          en: sanitizeText(item?.en, 300),
          category,
          intensity,
        }))
        .filter((c) => c.sk.length >= 6 && c.en.length >= 6 && !UNSAFE_WORDS.test(c.sk) && !UNSAFE_WORDS.test(c.en));

      res.json({ cards });
    } catch (err) {
      console.error('Gemini card generation error:', err);
      res.status(502).json({ error: 'AI generation failed. Please try again.' });
    }
  });

  // Server-side Gemini AI card translator (SK <-> EN)
  app.post('/api/cards/translate', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip, 20, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const text = sanitizeText(req.body?.text, 340);
    const targetLang = req.body?.targetLang === 'sk' ? 'sk' : 'en';
    if (text.length < 3) {
      res.status(400).json({ error: 'Enter at least 3 characters to translate.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You translate party game cards accurately and playfully. Keep placeholders like PLAYER_1, PLAYER_2, RANDOM_PLAYER, ALL_PLAYERS intact. Return only the translated sentence without quotes.',
        input: `Translate this party game card into natural ${targetLang === 'sk' ? 'Slovak' : 'English'}:\n${text}`,
      });

      const translated = sanitizeText(interaction.output_text, 340);
      if (!translated) {
        res.status(502).json({ error: 'Empty translation returned.' });
        return;
      }
      res.json({ translated });
    } catch (err) {
      console.error('Gemini translation error:', err);
      res.status(502).json({ error: 'Translation failed. Please try again.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PARTY ROULETTE server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
