const { contextBridge, ipcRenderer } = require('electron');

async function invoke(channel, ...args) {
  const { data, error } = await ipcRenderer.invoke(`metaprompter:${channel}`, ...args);
  if (error) throw new Error(error);
  return data;
}

contextBridge.exposeInMainWorld('metaprompter', {
  status: () => invoke('status'),
  login: newAccount => invoke('login', newAccount),
  models: () => invoke('models'),
  send: (text, model) => invoke('send', text, model),
  logout: () => invoke('logout'),
  outputInfo: () => invoke('output-info'),
  listFiles: () => invoke('list-files'),
  readFile: path => invoke('read-file', path),
  writeFile: (path, content) => invoke('write-file', path, content),
  createPrompt: task => invoke('create-prompt', task),
  saveAgentResult: (session, response, context) => invoke('save-agent-result', session, response, context),
  openOutput: () => invoke('open-output'),
});
