import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import os from 'node:os';

/** Real LAN IPv4 addresses (Wi-Fi/Ethernet first; virtual adapters excluded). */
const lanIpHandler = (_req: unknown, res: { setHeader: (k: string, v: string) => void; statusCode: number; end: (b?: string) => void }) => {
  const skip = /virtualbox|vmware|wsl|hyper-v|vethernet|mcafee|vpn|docker|loopback|virtual/i;
  const list: Array<{ name: string; address: string }> = [];

  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (skip.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)) {
        list.push({ name, address: a.address });
      }
    }
  }

  const score = (e: { name: string }) =>
    /wi-?fi|wireless|wlan/i.test(e.name) ? 0 : /ethernet/i.test(e.name) ? 1 : 2;

  list.sort((a, b) => score(a) - score(b));
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ips: list, primary: list[0]?.address || '' }));
};

/**
 * Dev-only cross-device bridge for the Mobile QR BBO flow.
 */
const bboSyncPlugin = (): Plugin => {
  const queue: Array<Record<string, unknown>> = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handler = (req: any, res: any) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'POST') {
      let body = '';

      req.on('data', (chunk: Buffer) => {
        body += chunk.toString();
        if (body.length > 2_000_000) req.destroy();
      });

      req.on('end', () => {
        try {
          const item = JSON.parse(body || '{}');

          if (item && typeof item === 'object') {
            queue.push(item as Record<string, unknown>);
            if (queue.length > 100) queue.shift();
          }

          res.statusCode = 201;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, queued: queue.length }));
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false }));
        }
      });

      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ items: queue }));
  };

  return {
    name: 'sustain360-bbo-sync',

    configureServer(server) {
      server.middlewares.use('/api/bbo-sync', handler);
      server.middlewares.use('/api/lan-ip', lanIpHandler);
    },

    configurePreviewServer(server) {
      server.middlewares.use('/api/bbo-sync', handler);
      server.middlewares.use('/api/lan-ip', lanIpHandler);
    },
  };
};

/** Dev-only cross-device bridge for the mobile grievance QR flow. */
const grievanceSyncPlugin = (): Plugin => {
  const queue: Array<Record<string, unknown>> = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handler = (req: any, res: any) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'POST') {
      let body = '';

      req.on('data', (chunk: Buffer) => {
        body += chunk.toString();
        if (body.length > 2_000_000) req.destroy();
      });

      req.on('end', () => {
        try {
          const item = JSON.parse(body || '{}');

          if (item && typeof item === 'object') {
            queue.push(item as Record<string, unknown>);
            if (queue.length > 100) queue.shift();
          }

          res.statusCode = 201;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, queued: queue.length }));
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false }));
        }
      });

      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ items: queue }));
  };

  return {
    name: 'sustain360-grievance-sync',

    configureServer(server) {
      server.middlewares.use('/api/grievance-sync', handler);
    },

    configurePreviewServer(server) {
      server.middlewares.use('/api/grievance-sync', handler);
    },
  };
};

/** Desktop-to-mobile employee directory bridge for QR forms. */
const employeeDirectoryPlugin = (): Plugin => {
  let directory: Array<Record<string, unknown>> = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handler = (req: any, res: any) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'POST') {
      let body = '';

      req.on('data', (chunk: Buffer) => {
        body += chunk.toString();
        if (body.length > 2_000_000) req.destroy();
      });

      req.on('end', () => {
        try {
          const data = JSON.parse(body || '{}') as { items?: unknown };

          directory = Array.isArray(data.items)
            ? (data.items as Array<Record<string, unknown>>).slice(0, 1000)
            : [];

          res.statusCode = 201;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, count: directory.length }));
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false }));
        }
      });

      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ items: directory }));
  };

  return {
    name: 'sustain360-employee-directory',

    configureServer(server) {
      server.middlewares.use('/api/employee-directory', handler);
    },

    configurePreviewServer(server) {
      server.middlewares.use('/api/employee-directory', handler);
    },
  };
};

export default defineConfig({
  plugins: [
    react(),
    bboSyncPlugin(),
    grievanceSyncPlugin(),
    employeeDirectoryPlugin(),
  ],

  base: './',

  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,

    // Cloudflare Quick Tunnel hostname permission
    allowedHosts: [
      'explore-regard-babies-consultation.trycloudflare.com',
    ],

    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,

        bypass: (req) => {
          if (
            req.url?.startsWith('/api/bbo-sync') ||
            req.url?.startsWith('/api/grievance-sync') ||
            req.url?.startsWith('/api/employee-directory') ||
            req.url?.startsWith('/api/lan-ip')
          ) {
            return req.url;
          }

          return undefined;
        },
      },

      '/uploads': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },

      '/health': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
