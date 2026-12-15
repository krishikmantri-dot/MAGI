import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getHealthPayload,
  handleEvaluateNode,
  handleSynthesize,
} from './api/_lib/magiCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const result = getHealthPayload();
    res.status(result.status).json(result.body);
  });

  app.post('/api/magi/evaluate-node', async (req, res) => {
    const result = await handleEvaluateNode(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/magi/synthesize', async (req, res) => {
    const result = await handleSynthesize(req.body);
    res.status(result.status).json(result.body);
  });

  // Explicit JSON 404 for unknown /api/* routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unknown MAGI API endpoint.' });
  });

  // Mount Vite in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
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
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAGI Supercomputer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MAGI server:', err);
  process.exit(1);
});
