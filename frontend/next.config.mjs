import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

// Where the backend API runs. Change it in .env.local (or your hosting settings).
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // This folder is the project root (silences the "multiple lockfiles" warning).
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),

  // The browser calls /api/... on port 3000, and Next.js forwards (proxies) it to the backend on port 5000.
  // Because the browser only ever talks to port 3000, the login cookie just works and no CORS is needed.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};

// "npm run dev" and "npm run build" save their files in different folders, so their bundles never get mixed
// (see TROUBLESHOOTING.md, section 5).
export default function config(phase) {
  return { ...nextConfig, distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next' };
}
