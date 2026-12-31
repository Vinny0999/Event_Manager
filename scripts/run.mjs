/** Runs the API and the web app together. "demo" uses a temporary database with sample data. */
import { spawn } from 'node:child_process';

const mode = process.argv[2] === 'demo' ? 'demo' : 'dev';
const root = new URL('..', import.meta.url);
const commands = [['backend', mode], ['frontend', 'start']];

// A PORT set in the terminal would reach both and make them fight over it. Each has its own default instead.
const { PORT, ...env } = process.env;

const children = commands.map(([folder, script]) =>
  spawn('npm', ['run', script], { cwd: new URL(`${folder}/`, root), env, stdio: 'inherit', shell: process.platform === 'win32' })
);

const stop = () => children.forEach((child) => child.kill('SIGTERM'));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// One without the other is no use, so when either ends, both do.
children.forEach((child) => child.on('exit', (code) => {
  process.exitCode ||= code ?? 0;
  stop();
}));
