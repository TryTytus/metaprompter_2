import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const client = window.tekstownik;
const maxLength = 12000;

function App() {
  const [session, setSession] = useState(null);
  const [models, setModels] = useState([]);
  const [model, setModel] = useState('');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    client.status().then(setSession).catch(err => setError(err.message));
  }, []);

  useEffect(() => {
    let active = true;
    setModels([]);
    setModel('');
    if (session?.enabled) {
      client.models().then(items => {
        if (!active) return;
        setModels(items);
        setModel(items[0]?.id ?? '');
        if (!items.length) setError('Brak dostępnych modeli na tym koncie ChatGPT.');
      }).catch(async err => {
        if (!active) return;
        setError(err.message);
        const current = await client.status().catch(() => null);
        if (active && current && !current.enabled) setSession(current);
      });
    }
    return () => { active = false; };
  }, [session]);

  async function login(newAccount = false) {
    setError('');
    setSigningIn(true);
    try {
      setSession(await client.login(newAccount));
      setAnswer(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSigningIn(false);
    }
  }

  async function send(event) {
    event.preventDefault();
    if (busy || !session?.enabled || !model || !prompt.trim()) return;
    setError('');
    setAnswer(null);
    setBusy(true);
    try {
      setAnswer(await client.send(prompt, model));
    } catch (err) {
      setError(err.message);
      const current = await client.status().catch(() => null);
      if (current && !current.enabled) setSession(current);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await client.logout();
    } catch (err) {
      setError(err.message);
    } finally {
      setSession(current => ({ ...current, connected: false, enabled: false, displayName: undefined }));
      setPrompt('');
      setAnswer(null);
      setBusy(false);
    }
  }

  return (
    <main>
      <header className="masthead">
        <span className="brand"><span className="mark" aria-hidden="true">T</span> Tekstownik</span>
        <button type="button" className="link" onClick={() => client.usage().catch(err => setError(err.message))}>Zarządzaj użyciem ↗</button>
      </header>
      <section className="intro" aria-labelledby="title">
        <h1 id="title">Twój tekst.<br /><em>Twój plan ChatGPT.</em></h1>
        
      </section>

      <section className="card account" aria-label="Konto ChatGPT">
        <div>
          <strong>{session?.displayName ?? 'Konto ChatGPT'}</strong>
          <span className="account-status">
            {signingIn ? 'Dokończ logowanie w przeglądarce.' : session?.enabled ? 'Korzystasz z planu ChatGPT' :
              session?.connected ? 'Brak aktywnego dostępu do planu' : 'Połącz konto Plus lub Pro i zezwól na użycie planu.'}
          </span>
        </div>
        {session && (
          <div className="account-actions">
            {!session.enabled && <button className="button login" type="button" disabled={signingIn || busy} onClick={() => login()} data-oai-siwc-button>Continue with ChatGPT</button>}
            {session.connected && <button className="quiet" type="button" disabled={busy || signingIn} onClick={logout}>Wyloguj</button>}
            {session.remembered && !session.enabled && <button type="button" className="link other" disabled={signingIn || busy} onClick={() => login(true)}>Użyj innego konta</button>}
          </div>
        )}
      </section>

      <form className="card composer" onSubmit={send} aria-busy={busy}>
        <label htmlFor="prompt">Tekst lub polecenie</label>
        <textarea id="prompt" value={prompt} maxLength={maxLength}
          placeholder="Np. Wyjaśnij krótko, dlaczego niebo jest niebieskie."
          onChange={event => setPrompt(event.target.value)} />
        <div className="composer-footer">
          <div className="model">
            <label htmlFor="model">Model</label>
            <select id="model" value={model} disabled={busy || !models.length}
              onChange={event => setModel(event.target.value)}>
              {!models.length && <option value="">{session?.enabled ? 'Brak wyboru' : 'Po zalogowaniu'}</option>}
              {models.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <div className="send">
            <span className="count">{prompt.length.toLocaleString('pl-PL')} / 12 000</span>
            <button type="submit" className="button" disabled={!session?.enabled || !model || !prompt.trim() || busy}>
              {busy ? 'Proszę czekać…' : 'Wyślij'}
            </button>
          </div>
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <div aria-live="polite">
        {answer !== null && <section className="card result">
          <h2>Odpowiedź</h2>
          <p>{answer || 'Model nie zwrócił tekstu.'}</p>
        </section>}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
