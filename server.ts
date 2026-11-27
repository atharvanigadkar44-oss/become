import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/coach', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI coaching service is not configured in this environment. Statistical insights remain available below.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const { summary } = req.body as {
      summary?: {
        periodLabel?: string;
        score?: number;
        totalCompleted?: number;
        totalScheduled?: number;
        currentStreak?: number;
        longestStreak?: number;
        bestHabit?: { name: string; rate: number } | null;
        weakestHabit?: { name: string; rate: number } | null;
        bestWeekday?: { label: string; rate: number } | null;
        weekdayRate?: number | null;
        weekendRate?: number | null;
        deltaVsPrevious?: number | null;
      };
    };

    if (!summary || typeof summary.score !== 'number') {
      res.status(400).json({
        error: 'Invalid aggregated coaching payload.',
        code: 'INVALID_PAYLOAD',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Write a calm, concise, adult personal consistency reflection based ONLY on these aggregated statistics. Never invent extra numbers. Keep it under 180 words with 2 short paragraphs and 2 concrete next-step adjustments.',
        JSON.stringify(summary),
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a calm, thoughtful personal consistency analyst for Becoming. Tone: grounded, respectful, warm, zero exclamation marks, zero hype, strictly factual to the provided numbers.',
        },
      });

      const narrative = (response.text ?? '').trim();
      if (!narrative) {
        res.status(502).json({
          error: 'Empty response returned from AI service.',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      res.json({
        narrative,
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach AI coaching service.';
      res.status(502).json({
        error: message,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Becoming server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
