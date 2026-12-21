import { spawn } from 'node:child_process';
// Start de spelserver en Vite tegelijk; stopt ze ook samen.
const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
const kids = [run('node', ['--watch', 'server/index.js']), run('npx', ['vite', ...process.argv.slice(2)])];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(); };
kids.forEach((k) => k.on('exit', stop)); process.on('SIGINT', stop); process.on('SIGTERM', stop);
