export const STORAGE_KEY = 'metaprompter.workspace.v1';

export function positiveInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

export function parseContextElements(text) {
  return text.split(/\r\n?|\n/).map(line => line.trim().replace(/,$/, '').trimEnd()).filter(Boolean);
}

export function makeDefinition(config) {
  return {
    task: config.task.trim(),
    stepCount: positiveInteger(config.stepCount),
    properties: config.properties.map(({ id, name, guidance }) => ({
      id,
      name: name.trim(),
      guidance: guidance.trim(),
    })),
  };
}

export function validateConfig(definition, slots) {
  if (!definition.task) return 'Wpisz opis zadania.';
  if (!definition.stepCount || !slots) return 'Podaj dodatnie, całkowite liczby kroków i slotów.';
  const names = definition.properties.map(({ name }) => name.toLocaleLowerCase('pl'));
  if (names.includes('')) return 'Uzupełnij nazwę każdej właściwości.';
  if (new Set(names).size !== names.length) return 'Każda właściwość musi mieć unikalną nazwę.';
  return '';
}

export function sessionCount(total, slots) {
  return slots ? Math.ceil(total / slots) : 0;
}

export function getSession(number, total, slots) {
  if (number < 1 || number > sessionCount(total, slots)) return null;
  const start = (number - 1) * slots + 1;
  const end = Math.min(number * slots, total);
  return { number, start, end, size: end - start + 1 };
}

export function sessionForStep(step, slots) {
  return Math.ceil(step / slots);
}

export function sameDefinition(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

export function planningBrief(definition, session, slots, previousStep) {
  const propertyRules = definition.properties.map(({ id, name, guidance }) => (
    `- "${id}" — ${name}${guidance ? ` (${guidance})` : ''}`
  ));
  const example = {
    steps: [{
      number: session.start,
      topic: 'Konkretny temat kroku',
      description: 'Krótki opis tego, co należy zrobić.',
      properties: Object.fromEntries(definition.properties.map(({ id, name }) => [id, `Wartość pola „${name}”`])),
    }],
  };
  return [
    'Przygotuj fragment szczegółowego planu realizacji zadania.',
    `Zadanie: ${definition.task}`,
    `Cały plan ma ${definition.stepCount} kroków. To sesja ${session.number} z ${sessionCount(definition.stepCount, slots)}.`,
    `Rozpisz dokładnie ${session.size} kolejnych kroków o numerach od ${session.start} do ${session.end}. Nie rozpisuj kroków z innych sesji.`,
    'Uwzględnij położenie sesji w całym planie. Dla każdego kroku zaproponuj osobny temat, krótki opis i konkretne wartości wymaganych właściwości.',
    previousStep ? `Ostatni zapisany krok przed tą sesją: ${previousStep.number}. ${previousStep.topic}. ${previousStep.description}` : '',
    propertyRules.length ? `Właściwości tekstowe wymagane w każdym kroku:\n${propertyRules.join('\n')}` : 'Jedyną dozwoloną wartością properties jest pusty obiekt.',
    `Zwróć sam JSON bez dodatkowego tekstu. Poniżej struktura jednego kroku. Wypełnij tablicę wszystkimi ${session.size} krokami z wyznaczonego zakresu.\n${JSON.stringify(example, null, 2)}`,
  ].filter(Boolean).join('\n\n');
}

function nonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseSession(text, definition, session) {
  let payload;
  try {
    const source = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
    payload = JSON.parse(source);
  } catch {
    throw new Error('Nie udało się odczytać JSON. Wklej poprawny obiekt z tablicą „steps”.');
  }

  if (!Array.isArray(payload?.steps) || payload.steps.length !== session.size) {
    throw new Error(`Sesja ${session.number} wymaga dokładnie ${session.size} kroków (${session.start}–${session.end}).`);
  }

  const seen = new Set();
  const steps = payload.steps.map((step) => {
    const number = step?.number;
    if (!Number.isSafeInteger(number) || number < session.start || number > session.end || seen.has(number)) {
      throw new Error(`Numery kroków muszą być unikalne i obejmować zakres ${session.start}–${session.end}.`);
    }
    seen.add(number);
    if (!nonEmptyText(step.topic) || !nonEmptyText(step.description)) {
      throw new Error(`Krok ${number} wymaga tematu i opisu.`);
    }
    if (!step.properties || typeof step.properties !== 'object' || Array.isArray(step.properties)) {
      throw new Error(`Krok ${number} wymaga obiektu „properties”.`);
    }
    const properties = Object.fromEntries(definition.properties.map(({ id, name }) => {
      const value = step.properties?.[id];
      if (!nonEmptyText(value)) throw new Error(`Krok ${number} wymaga wartości pola „${name}”.`);
      return [id, value.trim()];
    }));
    if (Object.keys(step.properties).length !== definition.properties.length) {
      throw new Error(`Krok ${number} zawiera właściwość spoza konfiguracji.`);
    }
    return { number, topic: step.topic.trim(), description: step.description.trim(), properties };
  });

  return steps.sort((first, second) => first.number - second.number);
}

export function mergeSteps(existing, incoming) {
  const steps = new Map(existing.map(step => [step.number, step]));
  incoming.forEach(step => steps.set(step.number, step));
  return [...steps.values()].sort((first, second) => first.number - second.number);
}

export function exportData(definition, slots, steps, session) {
  return {
    task: definition.task,
    stepCount: definition.stepCount,
    slotsPerSession: slots,
    propertyDefinitions: definition.properties,
    ...(session && { session }),
    steps,
  };
}

function executionResponseInstructions() {
  const responseShape = {
    summary: 'Krótkie podsumowanie wykonanej pracy',
    files: [
      { path: 'wynik.md', content: 'Pełna zawartość pliku' },
    ],
  };
  return [
    `Zwróć wyłącznie poprawny JSON bez bloków Markdown. Format odpowiedzi:\n${JSON.stringify(responseShape, null, 2)}`,
    'Ścieżki w polu files mają być względne, bez ../ i bez katalogu sesji. Możesz tworzyć wiele plików. Cała treść każdego pliku musi znaleźć się w content.',
  ];
}

export function elementExecutionPrompt(task, label, element) {
  return [
    'Jesteś agentem wykonawczym. Zrealizuj wskazany element zgodnie z promptem głównym i zapisz wynik w plikach.',
    `Prompt główny:\n${task}`,
    `${label.trim() || 'Element do wykonania'}:\n${element}`,
    ...executionResponseInstructions(),
  ].join('\n\n');
}

export function executionPrompt(definition, session, steps, previousSummaries = []) {
  const bundle = {
    task: definition.task,
    assignedSession: session,
    steps,
  };
  return [
    'Jesteś agentem wykonawczym. Zrealizuj przydzielony fragment większego zadania, a nie tylko opisz, jak można go wykonać.',
    'Masz wykonać wszystkie przekazane kroki. Ich właściwości są wymaganiami i kryteriami pracy.',
    'Przygotuj kompletne, użyteczne artefakty w postaci plików. Dobierz nazwy i rozszerzenia do zadania. Nie twórz plików pustych, pozornych ani zawierających wyłącznie listę dalszych czynności.',
    previousSummaries.length
      ? `Wyniki wcześniejszych sesji, które należy uwzględnić:\n${previousSummaries.map((summary, index) => `${index + 1}. ${summary}`).join('\n')}`
      : '',
    `Dane sesji:\n${JSON.stringify(bundle, null, 2)}`,
    ...executionResponseInstructions(),
  ].filter(Boolean).join('\n\n');
}
