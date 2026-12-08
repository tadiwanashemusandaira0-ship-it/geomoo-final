import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PYTHON_PORT = Number(process.env.GEOMOO_PYTHON_PORT || 8765);
const PYTHON_URL = `http://127.0.0.1:${PYTHON_PORT}`;

let pythonProcess: ChildProcess | null = null;
let isShuttingDown = false;

function startPythonEngine(): void {
  const scriptPath = path.resolve(__dirname, 'python', 'geomoo_engine.py');
  pythonProcess = spawn('python3', [scriptPath, '--port', String(PYTHON_PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  pythonProcess.stdout?.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) {
      console.log(`[python] ${line}`);
    }
  });

  pythonProcess.stderr?.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) {
      console.error(`[python] ${line}`);
    }
  });

  pythonProcess.on('exit', (code) => {
    pythonProcess = null;
    if (!isShuttingDown) {
      console.warn(`[python] engine exited (${code ?? 'unknown'}), restarting in 1s...`);
      setTimeout(startPythonEngine, 1000);
    }
  });
}

async function waitForPythonReady(timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${PYTHON_URL}/health`);
      if (res.ok) return;
    } catch {
      // Wait for Python HTTP server socket
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for Geomoo Python engine to start');
}

async function createServer(): Promise<void> {
  startPythonEngine();
  await waitForPythonReady();

  const app = express();
  app.use(express.json());

  // Proxy all /api/* routes directly to the Python telemetry & geofencing engine
  app.use('/api', async (req, res) => {
    const targetPath = req.url === '/' ? '/dashboard' : req.url;
    const targetUrl = `${PYTHON_URL}${targetPath}`;

    try {
      const headers: Record<string, string> = {};
      if (req.headers['content-type']) {
        headers['Content-Type'] = String(req.headers['content-type']);
      }
      const init: RequestInit = {
        method: req.method,
        headers,
      };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        init.body = JSON.stringify(req.body ?? {});
        headers['Content-Type'] = 'application/json';
      }

      const upstream = await fetch(targetUrl, init);
      const contentType = upstream.headers.get('content-type') || 'application/json';
      const disposition = upstream.headers.get('content-disposition');
      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      if (disposition) {
        res.setHeader('Content-Disposition', disposition);
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.send(buffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Python engine unreachable';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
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
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Geomoo server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    isShuttingDown = true;
    if (pythonProcess) {
      pythonProcess.kill('SIGTERM');
    }
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start Geomoo server:', err);
  process.exit(1);
});
