import React, { useEffect, useRef, useState } from 'react';
import {
  Accordion, AccordionItem, Alert, Button, Card, CardBody, Chip, Divider, Input, Modal,
  ModalBody, ModalContent, ModalFooter, ModalHeader, Progress, Radio, RadioGroup,
  Select, SelectItem, Snippet, Spinner, Switch, Tab, Tabs, Textarea, Tooltip,
} from '@heroui/react';
import {
  ArrowLeft, ArrowUpRight, Check, ChevronRight, CircleStop, File, FilePlus2,
  FolderOpen, Layers3, LogOut, Play, Plus, RotateCcw, Save, Trash2,
  UserRound, Workflow,
} from 'lucide-react';
import {
  elementExecutionPrompt, executionPrompt, getSession, makeDefinition, mergeSteps, parseContextElements,
  parseSession, planningBrief, positiveInteger, sessionCount, validateConfig,
} from './planner.js';

const client = window.metaprompter;
const CONFIG_KEY = 'metaprompter.config.v3';
const defaultConfig = {
  task: '', stepCount: '20', slots: '5', mode: 'sequential', concurrency: '3', model: '',
  limitContext: false, contextLabel: '', contextElements: '',
  properties: [
    { id: 'rezultat', name: 'Rezultat', guidance: 'Jaki konkretny rezultat ma powstać?' },
    { id: 'kryterium', name: 'Kryterium odbioru', guidance: 'Po czym poznać, że krok jest ukończony?' },
  ],
};

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY));
    return saved ? { ...defaultConfig, ...saved } : defaultConfig;
  } catch { return defaultConfig; }
}

function statusLabel(job) {
  if (job.status === 'running') return job.stage === 'planning' ? 'Tworzy plan' : 'Wykonuje';
  if (job.status === 'done') return 'Gotowe';
  if (job.status === 'failed') return 'Błąd';
  if (job.status === 'cancelled') return 'Pominięte';
  if (job.status === 'planned') return 'Plan gotowy';
  return job.stage === 'execution' ? 'Czeka na wykonanie' : 'Czeka na plan';
}

function Brand() {
  return <div className="brand"><span className="brand-mark"><Workflow size={17} /></span><span>MetaPrompter</span></div>;
}

function Account({ session, signingIn, busy, onLogin, onLogout }) {
  if (!client) return <Chip color="warning" variant="flat">Uruchom aplikację desktopową</Chip>;
  if (!session) return <span className="account-muted"><Spinner size="sm" /> Sprawdzanie konta</span>;
  if (!session.enabled) return <Button variant="bordered" isLoading={signingIn} isDisabled={busy} onPress={() => onLogin(false)}>Połącz ChatGPT</Button>;
  return <div className="account-pill"><UserRound size={15} /><span>{session.displayName || 'ChatGPT'}</span><Tooltip content="Wyloguj"><Button isIconOnly size="sm" variant="light" isDisabled={busy} onPress={onLogout}><LogOut size={14} /></Button></Tooltip></div>;
}

function ContextFields({ config, change, elements }) {
  return <section className="properties-list" aria-label="Ograniczony kontekst">
    <Input size="sm" label="Nazwa pola w inpucie agenta" placeholder="Element do wykonania"
      value={config.contextLabel} onValueChange={value => change('contextLabel', value)} />
    <Textarea size="sm" minRows={4} maxRows={8} label="Elementy do wykonania" value={config.contextElements}
      description="Wpisz każdy element w osobnym wierszu. Przecinek na końcu wiersza jest opcjonalny."
      onValueChange={value => change('contextElements', value)} />
    <h2 id="context-preview">Podgląd podziału ({elements.length})</h2>
    <div className="context-preview" role="region" aria-labelledby="context-preview" tabIndex={0}>
      <table aria-labelledby="context-preview">
        <thead><tr><th scope="col">Agent</th><th scope="col">Element</th></tr></thead>
        <tbody>
          {elements.map((element, index) => (
            <tr key={index}><th scope="row">{index + 1}</th><td>{element}</td></tr>
          ))}
          {!elements.length && <tr><td colSpan={2}>Dodaj elementy, aby zobaczyć podział.</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}

function SetupView({ config, change, session, models, signingIn, loadingModels, error, onLogin, onLogout, onStart }) {
  const elements = config.limitContext ? parseContextElements(config.contextElements) : [];
  const total = config.limitContext ? elements.length : positiveInteger(config.stepCount);
  const slots = positiveInteger(config.slots);
  const agents = config.limitContext ? elements.length : sessionCount(total, slots);
  const addProperty = () => change('properties', [...config.properties, { id: `pole_${Date.now().toString(36)}`, name: '', guidance: '' }]);
  const changeProperty = (id, field, value) => change('properties', config.properties.map(item => item.id === id ? { ...item, [field]: value } : item));

  return <div className="setup-page">
    <header className="app-header"><Brand /><Account session={session} signingIn={signingIn} onLogin={onLogin} onLogout={onLogout} /></header>
    <main className="setup-main">
      <h1>Nowy prompt</h1>
      {error && <Alert color="danger" title={error} />}
      <form className="setup-form" onSubmit={event => {
        event.preventDefault();
        if (session?.enabled && !loadingModels) onStart();
      }}>
        <Textarea size="sm" minRows={5} maxRows={12} label="Prompt główny" value={config.task}
          onValueChange={value => change('task', value)} />
        <Switch size="sm" isSelected={config.limitContext} onValueChange={value => change('limitContext', value)}>
          Ogranicz kontekst
        </Switch>
        {config.limitContext && <ContextFields config={config} change={change} elements={elements} />}
        <div className={config.limitContext ? undefined : 'settings-grid'}>
          {!config.limitContext && <>
            <Input size="sm" type="number" label="Liczba kroków" value={config.stepCount} min={1}
              onValueChange={value => change('stepCount', value)} />
            <Input size="sm" type="number" label="Kroków na agenta" value={config.slots} min={1}
              onValueChange={value => change('slots', value)} />
          </>}
          <Select size="sm" label="Model" selectedKeys={models.some(item => item.id === config.model) ? [config.model] : []}
            isDisabled={!session?.enabled || loadingModels} isLoading={loadingModels}
            onSelectionChange={keys => change('model', [...keys][0] || '')}>
            {models.map(item => <SelectItem key={item.id}>{item.name}</SelectItem>)}
          </Select>
        </div>
        <div className="run-options">
          <RadioGroup size="sm" label="Tryb pracy" value={config.mode} orientation="horizontal"
            onValueChange={value => change('mode', value)}>
            <Radio value="sequential">Sekwencyjnie</Radio>
            <Radio value="parallel">Współbieżnie</Radio>
          </RadioGroup>
          {config.mode === 'parallel' && <Input size="sm" type="number" label="Maks. naraz"
            value={config.concurrency} min={1} onValueChange={value => change('concurrency', value)} />}
        </div>
        {!config.limitContext && <>
          <Divider />
          <section className="properties-list" aria-labelledby="plan-fields">
            <div className="card-title-row">
              <h2 id="plan-fields">Pola planu</h2>
              <Button type="button" size="sm" variant="flat" startContent={<Plus size={15} />} onPress={addProperty}>Dodaj pole</Button>
            </div>
            {config.properties.map(property => (
              <div className="property-row" key={property.id}>
                <Input size="sm" label="Nazwa" value={property.name}
                  onValueChange={value => changeProperty(property.id, 'name', value)} />
                <Input size="sm" label="Wskazówka dla AI" value={property.guidance}
                  onValueChange={value => changeProperty(property.id, 'guidance', value)} />
                <Tooltip content="Usuń pole">
                  <Button type="button" isIconOnly size="sm" variant="light" aria-label={`Usuń pole ${property.name}`}
                    onPress={() => change('properties', config.properties.filter(item => item.id !== property.id))}>
                    <Trash2 size={16} />
                  </Button>
                </Tooltip>
              </div>
            ))}
            {!config.properties.length && <p className="empty-properties">Brak dodatkowych pól.</p>}
          </section>
        </>}
        <Divider />
        <div className="launch-bar">
          <span>{config.limitContext ? 'Elementy' : 'Kroki'}: {total} · Agenci: {agents}</span>
          <Button type="submit" color="primary" size="sm" startContent={<Play size={15} />}
            isDisabled={!session?.enabled || loadingModels}>{config.limitContext ? 'Uruchom' : 'Rozpisz i uruchom'}</Button>
        </div>
      </form>
    </main>
  </div>;
}

function StatusMark({ status }) {
  if (status === 'running') return <Spinner size="sm" color="primary" />;
  if (status === 'done' || status === 'planned') return <span className="status-mark done"><Check size={13} /></span>;
  if (status === 'failed') return <span className="status-mark failed">!</span>;
  return <span className="status-mark queued" />;
}

function JobRow({ job, selected, onSelect, onRetry, busy }) {
  return <div className={`job-row ${selected ? 'selected' : ''}`} role="button" tabIndex={0} onClick={onSelect} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onSelect(); }}><StatusMark status={job.status} /><span className="job-main"><strong>Agent {String(job.number).padStart(2, '0')}</strong><small title={job.element}>{job.element ?? `Kroki ${job.start}–${job.end}`}</small></span><Chip size="sm" variant="flat" color={job.status === 'failed' ? 'danger' : job.status === 'done' ? 'success' : job.status === 'running' ? 'primary' : 'default'}>{statusLabel(job)}</Chip>{job.status === 'failed' && onRetry && <Button isIconOnly size="sm" variant="light" color="danger" aria-label="Ponów zadanie" isDisabled={busy} onPress={onRetry}><RotateCcw size={14} /></Button>}<ChevronRight className="job-chevron" size={16} /></div>;
}

function FileEditor({ files, selected, content, dirty, loading, onSelect, onChange, onSave, onCreate, onOpenFolder }) {
  return <section className="files-pane"><div className="pane-heading"><div><span className="pane-kicker">ARTEFAKTY</span><strong>Pliki bieżącego prompta</strong></div><div className="icon-actions"><Tooltip content="Nowy plik"><Button isIconOnly size="sm" variant="light" onPress={onCreate}><FilePlus2 size={17} /></Button></Tooltip><Tooltip content="Otwórz folder"><Button isIconOnly size="sm" variant="light" onPress={onOpenFolder}><FolderOpen size={17} /></Button></Tooltip></div></div><div className="file-workspace"><nav className="file-list" aria-label="Pliki wyjściowe">{files.map(path => <button key={path} type="button" className={selected === path ? 'selected' : ''} onClick={() => onSelect(path)}><File size={14} /><span title={path}>{path}</span></button>)}{!files.length && <p>Pliki pojawią się po zakończeniu pierwszego agenta.</p>}</nav><div className="editor-area">{selected ? <><div className="editor-toolbar"><span title={selected}>{selected}</span><Button size="sm" variant="light" color="primary" startContent={<Save size={14} />} isDisabled={!dirty || loading} onPress={onSave}>Zapisz</Button></div><textarea aria-label={`Treść pliku ${selected}`} spellCheck="false" value={content} disabled={loading} onChange={event => onChange(event.target.value)} /></> : <div className="editor-empty"><File size={24} /><span>Wybierz plik, aby podejrzeć treść</span></div>}</div></div></section>;
}

function AgentTrace({ job }) {
  if (!job) return null;
  const planning = [
    ['planningInput', 'Input planowania'],
    ['planningOutput', 'Output planu'],
  ];
  const sections = [
    ...(job.element === undefined ? planning : []),
    ['executionInput', 'Input wykonania'],
    ['executionOutput', 'Output wykonania'],
  ];
  return (
    <div className="trace-view">
      {job.error && <Alert color="danger" title={job.error} />}
      <Accordion selectionMode="multiple" isCompact>
        {sections.map(([key, title]) => (
          <AccordionItem key={key} title={title}>
            {job[key] ? (
              <>
                <Snippet hideSymbol size="sm" codeString={job[key]}>Kopiuj</Snippet>
                <pre tabIndex={0} aria-label={title}>{job[key]}</pre>
              </>
            ) : <p className="trace-empty">Brak danych.</p>}
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

function PlanDetails({ job, steps }) {
  if (!job) return null;
  if (job.element !== undefined) {
    return <div className="plan-details">
      <div className="details-heading"><h2>Przydzielony element</h2></div>
      <p className="assigned-element">{job.element}</p>
      {job.summary && <Card className="agent-summary" shadow="none"><CardBody><span>WYNIK AGENTA</span><p>{job.summary}</p></CardBody></Card>}
    </div>;
  }
  const assigned = steps.filter(step => step.number >= job.start && step.number <= job.end);
  return <div className="plan-details"><div className="details-heading"><div><span>PLAN AGENTA {String(job.number).padStart(2, '0')}</span><h2>{assigned.length ? `${assigned.length} zaplanowanych kroków` : 'Plan jest przygotowywany'}</h2></div></div>{job.error && <div className="error-banner">{job.error}</div>}{assigned.length > 0 && <Accordion variant="splitted" selectionMode="multiple">{assigned.map(step => <AccordionItem key={step.number} aria-label={`Krok ${step.number}`} title={<div className="step-title"><span>{String(step.number).padStart(2, '0')}</span><strong>{step.topic}</strong></div>}><p>{step.description}</p>{Object.values(step.properties).map((value, index) => <small key={index}>{value}</small>)}</AccordionItem>)}</Accordion>}{!assigned.length && !job.error && <div className="trace-empty">Plan tej paczki jest właśnie przygotowywany.</div>}{job.summary && <Card className="agent-summary" shadow="none"><CardBody><span>WYNIK AGENTA</span><p>{job.summary}</p></CardBody></Card>}</div>;
}

function Dashboard({ jobs, steps, running, stopping, promptFolder, onStop, onReset, onRetry, files, selectedFile, fileContent, dirty, fileLoading, onSelectFile, onContentChange, onSaveFile, onCreateFile, onOpenFolder }) {
  const [selectedJob, setSelectedJob] = useState(1);
  const [tab, setTab] = useState('trace');
  const completed = jobs.filter(job => job.status === 'done').length;
  const active = jobs.filter(job => job.status === 'running').length;
  const failed = jobs.filter(job => job.status === 'failed').length;
  const progress = jobs.length ? completed / jobs.length * 100 : 0;
  const selected = jobs.find(job => job.number === selectedJob) ?? jobs[0];
  const promptFiles = promptFolder ? files.filter(path => path.startsWith(`${promptFolder}/`)) : [];
  return <div className="dashboard-page"><header className="app-header dashboard-header"><Brand /><div className="dashboard-actions">{running ? <Button variant="light" startContent={<CircleStop size={16} />} isDisabled={stopping} onPress={onStop}>{stopping ? 'Zatrzymywanie…' : 'Zatrzymaj'}</Button> : <Button variant="light" startContent={<ArrowLeft size={16} />} onPress={onReset}>Nowy prompt</Button>}<Button variant="bordered" endContent={<ArrowUpRight size={15} />} onPress={onOpenFolder}>Folder wyników</Button></div></header><main className="dashboard-main"><section className="run-overview"><div><span className="run-state">{running ? (stopping ? 'KOŃCZENIE AKTYWNYCH' : 'AGENTY PRACUJĄ') : failed ? 'ZAKOŃCZONO Z BŁĘDAMI' : 'PRACA ZAKOŃCZONA'}</span><h1>{running ? 'Realizacja prompta' : 'Wyniki są gotowe'}</h1><p>{promptFolder || 'Tworzenie folderu prompta…'}</p></div><div className="run-metrics"><span><strong>{active}</strong> pracuje</span><span><strong>{completed}</strong> gotowe</span><span><strong>{Math.max(0, jobs.length - active - completed - failed)}</strong> czeka</span></div><Progress aria-label="Postęp" value={progress} color="primary" /></section><div className="dashboard-grid"><section className="queue-pane"><div className="pane-heading"><div><span className="pane-kicker">KOLEJKA</span><strong>{jobs.length} agentów</strong></div><Layers3 size={18} /></div><div className="job-list">{jobs.map(job => <JobRow key={job.number} job={job} selected={selected?.number === job.number} busy={running} onSelect={() => setSelectedJob(job.number)} onRetry={() => onRetry(job)} />)}</div></section><section className="result-pane"><Tabs aria-label="Wynik agenta" selectedKey={tab} onSelectionChange={setTab} classNames={{ base: 'result-tabs', tabList: 'result-tab-list', panel: 'result-tab-panel' }}><Tab key="trace" title="Input / output"><AgentTrace job={selected} /></Tab><Tab key="plan" title={selected?.element === undefined ? 'Plan agenta' : 'Przydział'}><PlanDetails job={selected} steps={steps} /></Tab><Tab key="files" title={<span>Pliki <b>{promptFiles.length}</b></span>}><FileEditor files={promptFiles} selected={selectedFile} content={fileContent} dirty={dirty} loading={fileLoading} onSelect={onSelectFile} onChange={onContentChange} onSave={onSaveFile} onCreate={onCreateFile} onOpenFolder={onOpenFolder} /></Tab></Tabs></section></div></main></div>;
}

async function runPool(items, limit, worker, shouldStop) {
  let next = 0;
  async function runner() { while (!shouldStop()) { const index = next; next += 1; if (index >= items.length) return; await worker(items[index], index); } }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
}

export default function App() {
  const [config, setConfig] = useState(loadConfig);
  const [session, setSession] = useState(null);
  const [models, setModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [view, setView] = useState('setup');
  const [jobs, setJobs] = useState([]);
  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [files, setFiles] = useState([]);
  const [promptFolder, setPromptFolder] = useState('');
  const [selectedFile, setSelectedFile] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const stopRef = useRef(false);
  const planRef = useRef(new Map());
  const runConfigRef = useRef(null);
  const selectedFileRef = useRef('');
  const dirty = fileContent !== savedContent;

  useEffect(() => { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch { /* optional */ } }, [config]);
  useEffect(() => { if (!client) { setError('Ta wersja działa jako aplikacja Electron. Uruchom ją poleceniem npm start.'); return; } client.status().then(setSession).catch(problem => setError(problem.message)); refreshFiles(); }, []);
  useEffect(() => { if (!session?.enabled) { setModels([]); return; } let active = true; setLoadingModels(true); client.models().then(items => { if (!active) return; setModels(items); setConfig(current => ({ ...current, model: items.some(item => item.id === current.model) ? current.model : (items[0]?.id ?? '') })); }).catch(problem => setError(problem.message)).finally(() => { if (active) setLoadingModels(false); }); return () => { active = false; }; }, [session?.enabled]);

  const change = (field, value) => setConfig(current => ({ ...current, [field]: value }));
  async function login(newAccount) { setSigningIn(true); setError(''); try { setSession(await client.login(newAccount)); } catch (problem) { setError(problem.message); } finally { setSigningIn(false); } }
  async function logout() { try { await client.logout(); } catch (problem) { setToast(problem.message); } setSession(current => ({ ...current, connected: false, enabled: false, displayName: undefined })); }
  const patchJob = (number, patch) => setJobs(current => current.map(job => job.number === number ? { ...job, ...patch } : job));

  async function refreshFiles(preferred) { if (!client) return; try { const next = await client.listFiles(); setFiles(next); if (preferred && !selectedFileRef.current && next.includes(preferred)) await selectFile(preferred); } catch (problem) { setToast(problem.message); } }
  async function selectFile(path) { if (!client || (dirty && !window.confirm('Odrzucić niezapisane zmiany w bieżącym pliku?'))) return; selectedFileRef.current = path; setSelectedFile(path); setFileLoading(true); try { const content = await client.readFile(path); setFileContent(content); setSavedContent(content); } catch (problem) { setToast(problem.message); } finally { setFileLoading(false); } }
  async function saveFile() { try { await client.writeFile(selectedFile, fileContent); setSavedContent(fileContent); setToast('Plik zapisany.'); } catch (problem) { setToast(problem.message); } }
  async function createFile() { try { const relative = newFileName.trim().replace(/^\/+/, ''); const path = await client.writeFile(`${promptFolder}/${relative}`, ''); setNewFileOpen(false); setNewFileName(''); await refreshFiles(path); await selectFile(path); } catch (problem) { setToast(problem.message); } }

  async function planAgent(item, run, previousStep) {
    const input = planningBrief(run.definition, item, run.slots, previousStep);
    patchJob(item.number, { status: 'running', stage: 'planning', error: '', planningInput: input });
    const output = await client.send(input, run.model);
    patchJob(item.number, { planningOutput: output });
    const planned = parseSession(output, run.definition, item);
    const plan = { steps: planned, planningInput: input, planningOutput: output };
    planRef.current.set(item.number, plan);
    setSteps(current => mergeSteps(current, planned));
    patchJob(item.number, { status: 'planned' });
    return plan;
  }

  async function executeAgent(item, run, plan, previousSummaries) {
    const input = item.element === undefined
      ? executionPrompt(run.definition, item, plan.steps, previousSummaries)
      : elementExecutionPrompt(run.task, run.contextLabel, item.element);
    patchJob(item.number, { status: 'running', stage: 'execution', error: '', executionInput: input });
    const raw = await client.send(input, run.model);
    patchJob(item.number, { executionOutput: raw });
    const result = await client.saveAgentResult({ number: item.number }, raw, {
      promptFolder: run.promptFolder,
      planningInput: plan?.planningInput,
      planningOutput: plan?.planningOutput,
      executionInput: input,
    });
    patchJob(item.number, { status: 'done', summary: result.summary, files: result.files });
    await refreshFiles(result.files[0]);
    return result.summary;
  }

  async function start() {
    const definition = makeDefinition(config);
    const slots = positiveInteger(config.slots);
    const elements = config.limitContext ? parseContextElements(config.contextElements) : [];
    const concurrency = config.mode === 'parallel' ? Math.min(8, positiveInteger(config.concurrency)) : 1;
    let validation = '';
    if (!config.limitContext) validation = validateConfig(definition, slots);
    else if (!definition.task) validation = 'Wpisz opis zadania.';
    else if (!elements.length) validation = 'Wpisz co najmniej jeden element do wykonania.';
    if (validation) { setError(validation); return; }
    if (!config.model) { setError('Wybierz model.'); return; }
    if (!concurrency) { setError('Podaj poprawny limit współbieżnych agentów.'); return; }

    setError('');
    setView('dashboard');
    setRunning(true);
    setStopping(false);
    stopRef.current = false;
    planRef.current = new Map();
    selectedFileRef.current = '';
    setSelectedFile('');
    setSteps([]);

    let folder;
    try {
      folder = await client.createPrompt(definition.task);
      setPromptFolder(folder);
      await refreshFiles();
    } catch (problem) {
      setError(problem.message);
      setRunning(false);
      setView('setup');
      return;
    }

    const run = { definition, task: definition.task, contextLabel: config.contextLabel, slots, model: config.model, promptFolder: folder };
    runConfigRef.current = run;
    const sessions = config.limitContext
      ? elements.map((element, index) => ({ number: index + 1, element }))
      : Array.from({ length: sessionCount(definition.stepCount, slots) }, (_, index) => getSession(index + 1, definition.stepCount, slots));
    const stage = config.limitContext ? 'execution' : 'planning';
    setJobs(sessions.map(item => ({ ...item, status: 'queued', stage })));

    if (!config.limitContext) {
      await runPool(sessions, concurrency, async item => {
        try {
          await planAgent(item, run, planRef.current.get(item.number - 1)?.steps.at(-1));
        } catch (problem) {
          patchJob(item.number, { status: 'failed', error: problem.message });
        }
      }, () => stopRef.current);
    }

    if (!stopRef.current) {
      const executable = config.limitContext ? sessions : sessions.filter(item => planRef.current.has(item.number));
      executable.forEach(item => patchJob(item.number, { status: 'queued', stage: 'execution' }));
      const summaries = [];
      await runPool(executable, concurrency, async item => {
        try {
          const previous = !config.limitContext && config.mode === 'sequential' ? summaries.slice() : [];
          const summary = await executeAgent(item, run, planRef.current.get(item.number), previous);
          summaries.push(summary);
        } catch (problem) {
          patchJob(item.number, { status: 'failed', error: problem.message });
        }
      }, () => stopRef.current);
    }

    if (stopRef.current) {
      setJobs(current => current.map(job => ['queued', 'planned'].includes(job.status) ? { ...job, status: 'cancelled' } : job));
    }
    setRunning(false);
    setStopping(false);
  }

  const stop = () => { stopRef.current = true; setStopping(true); };

  async function retry(job) {
    const run = runConfigRef.current;
    if (!run || running) return;
    setRunning(true);
    setError('');
    try {
      const item = job.element === undefined
        ? getSession(job.number, run.definition.stepCount, run.slots)
        : { number: job.number, element: job.element };
      let plan = planRef.current.get(job.number);
      if (item.element === undefined && !plan) plan = await planAgent(item, run);
      await executeAgent(item, run, plan);
    } catch (problem) {
      patchJob(job.number, { status: 'failed', error: problem.message });
    } finally {
      setRunning(false);
    }
  }

  function reset() {
    setView('setup');
    setJobs([]);
    setSteps([]);
    setPromptFolder('');
    planRef.current = new Map();
  }

  return <>{view === 'setup' ? <SetupView config={config} change={change} session={session} models={models} signingIn={signingIn} loadingModels={loadingModels} error={error} onLogin={login} onLogout={logout} onStart={start} /> : <Dashboard jobs={jobs} steps={steps} running={running} stopping={stopping} promptFolder={promptFolder} onStop={stop} onReset={reset} onRetry={retry} files={files} selectedFile={selectedFile} fileContent={fileContent} dirty={dirty} fileLoading={fileLoading} onSelectFile={selectFile} onContentChange={setFileContent} onSaveFile={saveFile} onCreateFile={() => setNewFileOpen(true)} onOpenFolder={() => client.openOutput().catch(problem => setToast(problem.message))} />}<Modal isOpen={newFileOpen} onOpenChange={setNewFileOpen}><ModalContent>{onClose => <><ModalHeader>Nowy plik</ModalHeader><ModalBody><p className="modal-path">{promptFolder}/</p><Input autoFocus label="Ścieżka pliku" placeholder="notatki/pomysly.md" value={newFileName} onValueChange={setNewFileName} /></ModalBody><ModalFooter><Button variant="light" onPress={onClose}>Anuluj</Button><Button color="primary" isDisabled={!newFileName.trim()} onPress={createFile}>Utwórz</Button></ModalFooter></>}</ModalContent></Modal>{toast && <button className="toast" type="button" onClick={() => setToast('')}>{toast}</button>}</>;
}
