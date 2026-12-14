import { Router, type IRouter, type Request, type Response } from 'express';
import { logger } from '../lib/logger';

const router: IRouter = Router();
const rateBuckets = new Map<string, { count: number; expiresAt: number }>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 24;
const DEFAULT_OPENAI_MODEL = 'gpt-6.1-sol';
const MAX_IMAGE_BASE64_LENGTH = 7_000_000;

interface ResponsesPayload {
  output_text?: string;
  output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  error?: { message?: string };
}

function rateLimit(req: Request, res: Response, next: () => void) {
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  if (rateBuckets.size > 4000) {
    for (const [address, entry] of rateBuckets) {
      if (entry.expiresAt <= now) rateBuckets.delete(address);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.expiresAt <= now) {
    rateBuckets.set(key, { count: 1, expiresAt: now + WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    res.status(429).json({ error: 'Too many requests. Try again in a minute.' });
    return;
  }
  bucket.count += 1;
  next();
}

function textField(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw Object.assign(new Error(`${label} is required and must be at most ${maxLength} characters.`), { status: 400 });
  }
  return value.trim();
}

function extractText(payload: ResponsesPayload): string {
  if (payload.output_text?.trim()) return payload.output_text.trim();
  const text = payload.output?.flatMap((entry) => entry.content ?? [])
    .filter((entry) => entry.type === 'output_text' && entry.text)
    .map((entry) => entry.text)
    .join('\n');
  if (!text?.trim()) throw new Error('The AI provider returned no text.');
  return text.trim();
}

async function askOpenAI(
  input: string | Array<{ type: string; text?: string; image_url?: string }>,
): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw Object.assign(new Error('OpenAI is not configured on the server.'), { status: 503 });
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
      input: [{ role: 'user', content: input }],
      store: false,
    }),
  });
  const payload = await response.json() as ResponsesPayload;
  if (!response.ok) {
    logger.warn({ status: response.status }, 'OpenAI companion request failed');
    throw Object.assign(new Error('OpenAI could not complete this request. Check server configuration and try again.'), {
      status: response.status === 401 || response.status === 403 ? 503 : 502,
    });
  }
  return extractText(payload);
}

router.get('/companion/status', (_req, res) => {
  res.json({
    status: 'ok',
    providers: {
      openai: Boolean(process.env.OPENAI_API_KEY),
      elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID),
      postgres: Boolean(process.env.DATABASE_URL),
      roadGuardian: false,
    },
  });
});

router.post('/companion/assistant/chat', rateLimit, async (req, res) => {
  try {
    const message = textField(req.body?.message, 'Message', 4000);
    const text = await askOpenAI(message);
    res.json({ text });
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 502;
    res.status(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500)
      .json({ error: error instanceof Error ? error.message : 'Request failed.' });
  }
});

router.post('/companion/assistant/translate', rateLimit, async (req, res) => {
  try {
    const source = textField(req.body?.text, 'Text', 4000);
    const targetLanguage = textField(req.body?.targetLanguage, 'Target language', 80);
    const text = await askOpenAI(
      `Translate the following text into ${targetLanguage}. Return only the translation:\n\n${source}`,
    );
    res.json({ text });
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 502;
    res.status(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500)
      .json({ error: error instanceof Error ? error.message : 'Request failed.' });
  }
});

router.post('/companion/assistant/analyze-photo', rateLimit, async (req, res) => {
  try {
    const imageBase64 = textField(req.body?.imageBase64, 'Photo', MAX_IMAGE_BASE64_LENGTH);
    const mediaType = req.body?.mediaType;
    if (typeof mediaType !== 'string' || !['image/jpeg', 'image/png', 'image/webp'].includes(mediaType)) {
      res.status(400).json({ error: 'Use a JPEG, PNG, or WebP photo.' });
      return;
    }
    const text = await askOpenAI([
      { type: 'input_text', text: 'Describe the user-selected photo clearly and briefly. Do not identify people.' },
      { type: 'input_image', image_url: `data:${mediaType};base64,${imageBase64}` },
    ]);
    res.json({ text });
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 502;
    res.status(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500)
      .json({ error: error instanceof Error ? error.message : 'Request failed.' });
  }
});

router.post('/companion/voice/synthesize', rateLimit, async (req, res) => {
  try {
    const text = textField(req.body?.text, 'Text', 3000);
    const key = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID;
    if (!key || !voiceId) {
      res.status(503).json({ error: 'ElevenLabs is not configured on the server.' });
      return;
    }
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': key,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      }),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, 'ElevenLabs companion request failed');
      res.status(response.status === 401 || response.status === 403 ? 503 : 502)
        .json({ error: 'ElevenLabs could not synthesize this text. Check server configuration and try again.' });
      return;
    }
    const audio = Buffer.from(await response.arrayBuffer());
    res.json({ audioBase64: audio.toString('base64'), mediaType: 'audio/mpeg' });
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 502;
    res.status(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502)
      .json({ error: error instanceof Error ? error.message : 'Voice synthesis could not be completed.' });
  }
});

export default router;
