import { createServer } from 'node:http';

const path = '/auth/callback';

export async function listenForCallback(state) {
  let finish;
  let timer;
  const result = new Promise(resolve => { finish = resolve; });
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + server.address()?.port ||
        !req.url?.startsWith(path + '?')) {
      res.writeHead(404).end();
      return;
    }
    const params = new URLSearchParams(req.url.slice(path.length + 1));
    if (params.get('state') !== state) {
      res.writeHead(400).end('Nieprawidłowa próba logowania.');
      return;
    }
    res.end('Wróć do Tekstownika, aby zobaczyć wynik logowania.');
    stop({ code: params.get('code'), clientId: params.get('client_id'), error: params.get('error') });
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 10_000;

  function stop(value) {
    if (!finish) return;
    clearTimeout(timer);
    server.close();
    finish(value);
    finish = undefined;
  }

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  timer = setTimeout(() => stop(null), 300_000);
  return { uri: origin + path, result, cancel: () => stop(null) };
}
