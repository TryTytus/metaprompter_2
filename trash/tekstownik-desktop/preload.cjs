const { contextBridge, ipcRenderer } = require('electron');

async function invoke(channel, ...args) {
  const { data, error } = await ipcRenderer.invoke('tekstownik:' + channel, ...args);
  if (error) throw new Error(error);
  return data;
}

contextBridge.exposeInMainWorld('tekstownik', {
  status: () => invoke('status'),
  login: newAccount => invoke('login', newAccount),
  models: () => invoke('models'),
  send: (text, model) => invoke('send', text, model),
  logout: () => invoke('logout'),
  usage: () => invoke('usage'),
});
