import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, extname, relative, resolve, sep } from 'node:path';

const MAX_FILE_SIZE = 2_000_000;
const MAX_FILES_PER_RESULT = 30;

export function parseJsonResponse(text) {
  if (typeof text !== 'string') throw new Error('Agent nie zwrócił tekstu.');
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

function normalizeRelativePath(path) {
  if (typeof path !== 'string') throw new Error('Nazwa pliku musi być tekstem.');
  const normalized = path.trim().replaceAll('\\', '/').replace(/^\.\//, '');
  if (!normalized || normalized.startsWith('/') || normalized.includes('\0') ||
      normalized.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Niedozwolona ścieżka pliku: ${path || '(pusta)'}.`);
  }
  return normalized;
}

function within(root, path) {
  const absolute = resolve(root, path);
  if (absolute !== root && !absolute.startsWith(root + sep)) throw new Error('Plik wychodzi poza folder chat_output.');
  return absolute;
}

async function assertNoSymlink(root, absolute) {
  let current = dirname(absolute);
  while (current !== root && current.startsWith(root + sep)) {
    try {
      if ((await lstat(current)).isSymbolicLink()) throw new Error('Dowiązania symboliczne nie są obsługiwane.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    current = dirname(current);
  }
}

async function atomicWrite(root, path, content) {
  const relativePath = normalizeRelativePath(path);
  const absolute = within(root, relativePath);
  await assertNoSymlink(root, absolute);
  const data = String(content ?? '');
  if (Buffer.byteLength(data, 'utf8') > MAX_FILE_SIZE) throw new Error(`Plik ${relativePath} jest większy niż 2 MB.`);
  await mkdir(dirname(absolute), { recursive: true });
  const temporary = `${absolute}.${randomUUID()}.tmp`;
  await writeFile(temporary, data, { encoding: 'utf8', mode: 0o600 });
  await rename(temporary, absolute);
  return relativePath;
}

export function createOutputStore(root) {
  async function ensure() {
    await mkdir(root, { recursive: true, mode: 0o700 });
    return root;
  }

  async function listFiles() {
    await ensure();
    const files = [];
    async function visit(directory) {
      const entries = await readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
        const absolute = resolve(directory, entry.name);
        if (entry.isDirectory()) await visit(absolute);
        else if (entry.isFile()) files.push(relative(root, absolute).split(sep).join('/'));
      }
    }
    await visit(root);
    return files.sort((first, second) => first.localeCompare(second, 'pl'));
  }

  async function read(path) {
    await ensure();
    const normalized = normalizeRelativePath(path);
    const absolute = within(root, normalized);
    await assertNoSymlink(root, absolute);
    if ((await lstat(absolute)).isSymbolicLink()) throw new Error('Dowiązania symboliczne nie są obsługiwane.');
    return readFile(absolute, 'utf8');
  }

  async function write(path, content) {
    await ensure();
    return atomicWrite(root, path, content);
  }

  async function createPrompt(task) {
    await ensure();
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    let folder = `prompt-${stamp}`;
    let suffix = 2;
    while (true) {
      try {
        await lstat(within(root, folder));
        folder = `prompt-${stamp}-${suffix++}`;
      } catch (error) {
        if (error.code === 'ENOENT') break;
        throw error;
      }
    }
    await mkdir(within(root, folder), { recursive: false, mode: 0o700 });
    await atomicWrite(root, `${folder}/_prompt.md`, `# Prompt\n\n${String(task || '').trim()}\n`);
    return folder;
  }

  async function saveAgentResult(session, raw, context = {}) {
    await ensure();
    const number = Number(session?.number);
    if (!Number.isSafeInteger(number) || number < 1) throw new Error('Nieprawidłowy numer sesji.');
    const promptFolder = normalizeRelativePath(context.promptFolder || 'prompt-legacy');
    if (!/^prompt-[A-Za-z0-9-]+$/.test(promptFolder)) throw new Error('Nieprawidłowy folder prompta.');
    const folder = `${promptFolder}/session-${String(number).padStart(2, '0')}`;
    const trace = {
      planningInput: String(context.planningInput || ''),
      planningOutput: String(context.planningOutput || ''),
      executionInput: String(context.executionInput || ''),
      executionOutput: String(raw || ''),
    };
    await atomicWrite(root, `${folder}/_przebieg.json`, JSON.stringify(trace, null, 2));
    let payload;
    try {
      payload = parseJsonResponse(raw);
    } catch {
      const path = await atomicWrite(root, `${folder}/odpowiedz-agenta.md`, raw);
      return { parsed: false, summary: 'Zapisano surową odpowiedź agenta.', files: [path] };
    }
    if (!Array.isArray(payload?.files) || payload.files.length > MAX_FILES_PER_RESULT) {
      throw new Error(`Agent musi zwrócić tablicę files (maksymalnie ${MAX_FILES_PER_RESULT} plików).`);
    }
    const paths = [];
    for (const file of payload.files) {
      const requested = normalizeRelativePath(file?.path);
      const path = await atomicWrite(root, `${folder}/${requested}`, file?.content);
      paths.push(path);
    }
    const summary = typeof payload.summary === 'string' && payload.summary.trim()
      ? payload.summary.trim()
      : `Agent utworzył ${paths.length} plików.`;
    paths.push(await atomicWrite(root, `${folder}/_podsumowanie.md`, `# Podsumowanie sesji ${number}\n\n${summary}\n`));
    return { parsed: true, summary, files: paths };
  }

  return { root, ensure, listFiles, read, write, createPrompt, saveAgentResult };
}

export function languageForPath(path) {
  return ({ '.js': 'javascript', '.jsx': 'javascript', '.ts': 'typescript', '.tsx': 'typescript', '.json': 'json', '.md': 'markdown' })[extname(path)] ?? 'text';
}
