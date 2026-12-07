const { spawn } = require('node:child_process');

const environment = { ...process.env };
delete environment.ELECTRON_RUN_AS_NODE;

const child = spawn(require('electron'), ['.'], {
  cwd: __dirname,
  env: environment,
  stdio: 'inherit',
  windowsHide: false,
});

for (const signal of ['SIGINT', 'SIGTERM', 'SIGUSR2']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', error => {
  console.error(error.message);
  process.exitCode = 1;
});

child.on('close', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
