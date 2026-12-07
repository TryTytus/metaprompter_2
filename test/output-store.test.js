import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createOutputStore, parseJsonResponse } from '../output-store.mjs';

test('saves an agent bundle inside its session and exposes editable files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'metaprompter-output-'));
  try {
    const store = createOutputStore(root);
    const prompt = await store.createPrompt('Zbuduj plan wdrożenia.');
    const result = await store.saveAgentResult({ number: 2 }, JSON.stringify({
      summary: 'Gotowe.',
      files: [{ path: 'docs/plan.md', content: '# Plan' }],
    }), { promptFolder: prompt, planningInput: 'wejście', planningOutput: 'plan', executionInput: 'wykonaj' });
    assert.equal(result.parsed, true);
    assert.deepEqual(await store.listFiles(), [
      `${prompt}/_prompt.md`,
      `${prompt}/session-02/_podsumowanie.md`,
      `${prompt}/session-02/_przebieg.json`,
      `${prompt}/session-02/docs/plan.md`,
    ]);
    assert.equal(await store.read(`${prompt}/session-02/docs/plan.md`), '# Plan');
    const trace = JSON.parse(await store.read(`${prompt}/session-02/_przebieg.json`));
    assert.equal(trace.planningInput, 'wejście');
    assert.match(trace.executionOutput, /Gotowe/);
    await store.write(`${prompt}/session-02/docs/plan.md`, '# Zmieniony plan');
    assert.equal(await readFile(join(root, prompt, 'session-02/docs/plan.md'), 'utf8'), '# Zmieniony plan');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('rejects paths outside chat_output and preserves a non-JSON answer', async () => {
  const root = await mkdtemp(join(tmpdir(), 'metaprompter-output-'));
  try {
    const store = createOutputStore(root);
    await assert.rejects(() => store.write('../secret.txt', 'x'), /Niedozwolona/);
    const prompt = await store.createPrompt('Test');
    const result = await store.saveAgentResult({ number: 1 }, 'zwykła odpowiedź', { promptFolder: prompt });
    assert.equal(result.parsed, false);
    assert.equal(await store.read(result.files[0]), 'zwykła odpowiedź');
    assert.deepEqual(parseJsonResponse('```json\n{"files":[]}\n```'), { files: [] });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
