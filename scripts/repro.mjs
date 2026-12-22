import { spawn } from 'node:child_process';

const port = 5199;
const base = `http://localhost:${port}`;
const paths = ['/maintenance', '/api/maintenance', '/api/maintenance-c-json'];

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'dev', '--port', String(port), '--strictPort'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);

try {
  await waitForServer();
  const rows = [];
  for (const path of paths) {
    const res = await fetch(base + path);
    rows.push({
      path,
      status: res.status,
      'retry-after': res.headers.get('retry-after'),
      ok: res.status === 503 && res.headers.get('retry-after') === '120',
    });
  }
  console.table(rows);
  process.exitCode = rows.every((row) => row.ok) ? 0 : 1;
} finally {
  server.kill();
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base + paths[0]);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error(`vite dev did not start on ${base}`);
}
