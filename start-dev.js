const path = require('path');
const { spawn } = require('child_process');

const nodeBin = process.execPath;
const rootDir = __dirname;
const frontendDir = path.join(rootDir, 'frontend');
const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js');

const backend = spawn(nodeBin, [path.join(rootDir, 'backend', 'server.js')], {
  cwd: rootDir,
  stdio: 'inherit'
});

const frontend = spawn(nodeBin, [viteBin, '--port', '5173'], {
  cwd: frontendDir,
  stdio: 'inherit'
});

function shutdown() {
  if (!backend.killed) backend.kill();
  if (!frontend.killed) frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (code && code !== 0) {
    if (!frontend.killed) frontend.kill();
    process.exit(code);
  }
});
