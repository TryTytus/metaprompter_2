import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { listenForCallback } from './callback.mjs';

const issuer = 'https://auth.openai.com';
const api = 'https://api.openai.com/v1';
const tokenEndpoint = `${issuer}/api/accounts/oauth/token`;
const jwks = createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer));
const planScopes = ['resource.invoke', 'chatgpt.tokens.use.direct'];
const scope = ['openid', 'profile', 'email', 'offline_access', ...planScopes].join(' ');
const initialClient = 'dynamic_agent_client';
const random = () => randomBytes(32).toString('base64url');

export async function createChatGPT(dataDir, openBrowser, openCallback = listenForCallback) {
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  const hostFile = join(dataDir, 'host-id');
  await writeFile(hostFile, `urn:uuid:${randomUUID()}`, { flag: 'wx', mode: 0o600 })
    .catch(error => { if (error.code !== 'EEXIST') throw error; });
  const hostId = (await readFile(hostFile, 'utf8')).trim();
  const registrationFile = join(dataDir, 'registration.json');
  let registration;
  try {
    registration = JSON.parse(await readFile(registrationFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  let session;
  let signingIn = false;
  let activeGenerations = 0;
  let refreshing;
  let signingOut = false;

  function status() {
    return {
      remembered: Boolean(registration),
      connected: Boolean(session),
      enabled: session?.enabled ?? false,
      displayName: session?.displayName,
    };
  }

  async function login(newAccount = false) {
    if (signingIn || signingOut || activeGenerations) throw new Error('Zaczekaj na zakończenie bieżących agentów.');
    signingIn = true;
    let callback;
    try {
      const expected = newAccount ? undefined : registration;
      const clientId = expected?.clientId ?? initialClient;
      const state = random();
      const nonce = random();
      const verifier = random();
      callback = await openCallback(state);
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callback.uri,
        response_type: 'code',
        scope,
        resource: api,
        state,
        nonce,
        ext_agent_host_id: hostId,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      });
      if (!expected) params.set('agent_name_hint', 'MetaPrompter');
      await openBrowser(`${issuer}/api/accounts/authorize?${params}`);
      const result = await callback.result;
      if (!result) throw new Error('Upłynął czas na logowanie. Spróbuj ponownie.');
      if (result.error === 'access_denied') throw new Error('Anulowano logowanie lub zgodę na użycie planu.');
      const issued = expected?.clientId ?? result.clientId;
      if (result.error || !result.code || !/^oaiapp_[A-Za-z0-9_-]+$/.test(issued ?? '') ||
          (expected && result.clientId && result.clientId !== issued)) {
        throw new Error('ChatGPT nie potwierdził rejestracji aplikacji.');
      }
      const response = await tokenRequest({
        client_id: issued,
        grant_type: 'authorization_code',
        code: result.code,
        code_verifier: verifier,
        redirect_uri: callback.uri,
        resource: api,
      });
      if (!response.ok) throw new Error('ChatGPT odrzucił logowanie. Spróbuj ponownie.');
      const data = await response.json();
      const { payload } = await jwtVerify(data.id_token, jwks, {
        issuer,
        audience: issued,
        requiredClaims: ['exp', 'sub', 'nonce'],
      }).catch(() => { throw new Error('Nie udało się potwierdzić tożsamości konta ChatGPT.'); });
      if (payload.nonce !== nonce || typeof payload.sub !== 'string' ||
          (expected && expected.subject !== payload.sub)) {
        throw new Error('ChatGPT zwrócił inne konto. Wybierz wcześniej używane konto lub dodaj nowe.');
      }

      const nextRegistration = { clientId: issued, subject: payload.sub };
      const temporary = join(dataDir, `${randomUUID()}.tmp`);
      await writeFile(temporary, JSON.stringify(nextRegistration), { flag: 'wx', mode: 0o600 });
      await rename(temporary, registrationFile);
      registration = nextRegistration;
      session = {
        ...readCredentials(data),
        clientId: issued,
        displayName: payload.name || (payload.email_verified === true && payload.email) || 'Konto ChatGPT',
      };
      return status();
    } finally {
      callback?.cancel();
      signingIn = false;
    }
  }

  async function accessToken() {
    if (!session?.enabled) throw new Error('Połącz konto i zezwól na korzystanie z planu ChatGPT.');
    const current = session;
    if (current.expires > Date.now() + 30_000) return current.access;
    refreshing ??= (async () => {
      if (!current.refresh) {
        current.enabled = false;
        return;
      }
      const response = await tokenRequest({
        client_id: current.clientId,
        grant_type: 'refresh_token',
        refresh_token: current.refresh,
        resource: api,
      });
      if (!response.ok) {
        if ([400, 401, 403].includes(response.status)) current.enabled = false;
        else throw new Error('Chwilowo nie można odnowić sesji ChatGPT.');
        return;
      }
      const renewed = readCredentials(await response.json(), current.granted);
      Object.assign(current, renewed, { refresh: renewed.refresh ?? current.refresh });
    })().finally(() => { refreshing = undefined; });
    await refreshing;
    if (!current.enabled || current !== session) throw new Error('Zaloguj się ponownie, aby użyć swojego planu ChatGPT.');
    return current.access;
  }

  async function openAI(path, options = {}) {
    const current = session;
    const token = await accessToken();
    const response = await fetch(api + path, {
      ...options,
      redirect: 'error',
      headers: { ...options.headers, Authorization: `Bearer ${token}` },
    });
    if (response.ok) return response;
    if (response.status === 401) {
      current.enabled = false;
      throw new Error('Sesja ChatGPT wygasła. Zaloguj się ponownie.');
    }
    if (response.status === 403) throw new Error('To konto nie ma dostępu do tej operacji w ramach planu ChatGPT.');
    if (response.status === 429) throw new Error('Osiągnięto limit użycia. Sprawdź ustawienia użycia w ChatGPT.');
    throw new Error('Usługa OpenAI jest chwilowo niedostępna.');
  }

  async function models() {
    const current = session;
    if (current?.models?.until > Date.now() && current.enabled) return current.models.items;
    const response = await openAI('/models', { signal: AbortSignal.timeout(10_000) });
    const data = await response.json();
    const items = (data.models ?? data.data ?? [])
      .filter(model => (model.visibility === undefined || model.visibility === 'list') &&
        typeof (model.slug ?? model.id) === 'string')
      .map(model => ({ id: model.slug ?? model.id, name: model.display_name || model.slug || model.id }));
    current.models = { items, until: Date.now() + 60_000 };
    return items;
  }

  async function send(text, model) {
    if (signingIn || signingOut) throw new Error('Zaczekaj na zakończenie logowania.');
    if (typeof text !== 'string' || !text.trim() || text.length > 50_000 || typeof model !== 'string') {
      throw new Error('Wybierz model i przygotuj prompt do 50 000 znaków.');
    }
    activeGenerations += 1;
    try {
      if (!(await models()).some(item => item.id === model)) {
        throw new Error('Wybrany model jest niedostępny dla tego konta.');
      }
      const response = await openAI('/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          input: [{ role: 'user', content: text.trim() }],
          store: false,
          stream: true,
        }),
        signal: AbortSignal.timeout(600_000),
      });
      return await readAnswer(response);
    } finally {
      activeGenerations -= 1;
    }
  }

  async function logout() {
    if (activeGenerations || signingIn || signingOut) throw new Error('Zaczekaj na zakończenie bieżących agentów.');
    signingOut = true;
    const current = session;
    session = undefined;
    try {
      await refreshing;
      if (!current?.refresh) return;
      const discovery = await fetch(`${issuer}/.well-known/openid-configuration`, {
        redirect: 'error', signal: AbortSignal.timeout(5_000),
      });
      const { revocation_endpoint: endpoint } = await discovery.json();
      if (new URL(endpoint).origin !== issuer) throw new Error('Unexpected revocation endpoint');
      const revoked = await tokenRequest({
        client_id: current.clientId,
        token: current.refresh,
        token_type_hint: 'refresh_token',
      }, endpoint);
      if (!revoked.ok) throw new Error('Revocation failed');
    } catch {
      throw new Error('Wylogowano z aplikacji. Dostęp możesz cofnąć w ustawieniach ChatGPT.');
    } finally {
      signingOut = false;
    }
  }

  return { status, login, models, send, logout };
}

function readCredentials(data, previousScopes = '') {
  const granted = typeof data.scope === 'string' ? data.scope : previousScopes;
  return {
    access: data.access_token,
    refresh: data.refresh_token,
    expires: Date.now() + Number(data.expires_in) * 1000,
    granted,
    enabled: typeof data.access_token === 'string' &&
      planScopes.every(item => granted.split(/\s+/).includes(item)),
  };
}

function tokenRequest(values, endpoint = tokenEndpoint) {
  return fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    body: new URLSearchParams(values),
    signal: AbortSignal.timeout(10_000),
  });
}

async function readAnswer(response) {
  let buffer = '';
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    let separator;
    while ((separator = /\r?\n\r?\n/.exec(buffer))) {
      const frame = buffer.slice(0, separator.index);
      buffer = buffer.slice(separator.index + separator[0].length);
      const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart()).join('\n');
      if (!data || data === '[DONE]') continue;
      const event = JSON.parse(data);
      if (event.type === 'response.completed') {
        return (event.response.output ?? []).filter(item => item.type === 'message')
          .flatMap(item => item.content ?? [])
          .map(item => item.type === 'output_text' ? item.text : item.refusal)
          .filter(Boolean).join('\n');
      }
      if (['error', 'response.failed', 'response.incomplete'].includes(event.type)) {
        throw new Error('Nie udało się dokończyć odpowiedzi. Spróbuj ponownie.');
      }
    }
  }
  throw new Error('Połączenie zakończyło się przed otrzymaniem odpowiedzi.');
}
