import test from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../src/example.js';
import {
  elementExecutionPrompt, executionPrompt, exportData, getSession, makeDefinition, mergeSteps,
  parseContextElements, parseSession, planningBrief, positiveInteger, sessionCount, validateConfig,
} from '../src/planner.js';

const { config, plan } = createExample();
const definition = makeDefinition(config);

test('partitions 100 steps into sessions of 10 and limits a short last session', () => {
  assert.equal(sessionCount(100, 10), 10);
  assert.deepEqual(getSession(10, 100, 10), { number: 10, start: 91, end: 100, size: 10 });
  assert.equal(sessionCount(23, 10), 3);
  assert.deepEqual(getSession(3, 23, 10), { number: 3, start: 21, end: 23, size: 3 });
  assert.equal(getSession(4, 23, 10), null);
  assert.equal(getSession(1, 23, 0), null);
});

test('rejects invalid counts and duplicate field names', () => {
  for (const value of ['', -1, 1.5, 'Infinity', '9007199254740992']) assert.equal(positiveInteger(value), 0);
  assert.equal(positiveInteger('10'), 10);
  const duplicate = { ...definition, properties: [...definition.properties, { id: 'duplicate', name: 'rezultat' }] };
  assert.match(validateConfig(duplicate, 10), /unikalną/);
});

test('asks for only the selected steps and includes each configured field', () => {
  const session = getSession(3, 23, 10);
  const shortDefinition = { ...definition, stepCount: 23 };
  const brief = planningBrief(shortDefinition, session, 10, plan.steps[19]);
  assert.match(brief, /dokładnie 3 kolejnych kroków o numerach od 21 do 23/);
  assert.match(brief, /Ostatni zapisany krok przed tą sesją: 20/);
  for (const { id, name, guidance } of shortDefinition.properties) {
    assert.ok(brief.includes(id) && brief.includes(name) && brief.includes(guidance));
  }
});

test('imports AI JSON and replaces only the steps in the selected session', () => {
  const session = getSession(2, 100, 10);
  const incoming = plan.steps.slice(10, 20).reverse().map(step => ({ ...step, topic: 'Nowy temat' }));
  const parsed = parseSession('```json\n' + JSON.stringify({ steps: incoming }) + '\n```', definition, session);
  const combined = mergeSteps(plan.steps, parsed);
  assert.equal(combined.length, 100);
  assert.equal(combined[10].topic, 'Nowy temat');
  assert.equal(combined[19].topic, 'Nowy temat');
  assert.equal(combined[20], plan.steps[20]);
  assert.equal(combined[9], plan.steps[9]);
  assert.equal(exportData(definition, 10, parsed, session).steps.length, 10);
});

test('rejects oversized replies, steps from another session and missing or extra properties', () => {
  const session = getSession(3, 23, 10);
  const steps = plan.steps.slice(20, 23);
  const read = input => parseSession(JSON.stringify({ steps: input }), definition, session);
  assert.throws(() => read(plan.steps.slice(20, 24)), /dokładnie 3/);
  assert.throws(() => read([steps[0], steps[0], steps[2]]), /unikalne/);
  assert.throws(() => read([steps[0], steps[1], plan.steps[23]]), /zakres/);
  assert.throws(() => read([{ ...steps[0], properties: {} }, ...steps.slice(1)]), /Rezultat/);
  assert.throws(() => read([{ ...steps[0], properties: { ...steps[0].properties, extra: 'x' } }, ...steps.slice(1)]), /spoza/);
});

test('supports steps with zero additional properties', () => {
  const session = getSession(1, 1, 10);
  const definitionWithoutProperties = { ...definition, stepCount: 1, properties: [] };
  const step = { ...plan.steps[0], properties: {} };
  assert.deepEqual(parseSession(JSON.stringify({ steps: [step] }), definitionWithoutProperties, session), [step]);
});

test('builds an execution prompt with assigned steps and prior context', () => {
  const session = getSession(1, 100, 10);
  const prompt = executionPrompt(definition, session, plan.steps.slice(0, 10), ['Pierwszy plik jest gotowy.']);
  assert.match(prompt, /agentem wykonawczym/);
  assert.match(prompt, /Pierwszy plik jest gotowy/);
  assert.match(prompt, /"files"/);
  assert.match(prompt, /"number": 10/);
});

test('parses context elements with both line separators and preserves commas within a line', () => {
  assert.deepEqual(parseContextElements('  Pierwszy, opis szczegółowy,  \r\n\r\n Drugi\n,\n Trzeci\rCzwarty  '),
    ['Pierwszy, opis szczegółowy', 'Drugi', 'Trzeci', 'Czwarty']);
  assert.deepEqual(parseContextElements('  ,\n\n '), []);
});

test('builds each restricted prompt from shared instructions and its assigned element', () => {
  const task = 'Przygotuj instrukcję dla początkujących.';
  const elements = parseContextElements('PIERWSZY_ELEMENT,\nDRUGI_ELEMENT');
  const prompts = elements.map(element => elementExecutionPrompt(task, '  Temat  ', element));
  for (const [index, prompt] of prompts.entries()) {
    assert.ok(prompt.includes(task));
    assert.ok(prompt.includes(`Temat:\n${elements[index]}`));
    assert.ok(!prompt.includes(elements[1 - index]));
    assert.match(prompt, /"files"/);
  }
  assert.match(elementExecutionPrompt(task, ' ', elements[0]), /Element do wykonania:\nPIERWSZY_ELEMENT/);
});
