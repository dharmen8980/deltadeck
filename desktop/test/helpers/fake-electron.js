// A stand-in for the `electron` module so main-process code runs under plain Node (npm test).
// installFakeElectron() must run before the first require of ../dist/*: every later
// require("electron") gets the returned object. Each test file runs in its own process.
const Module = require("node:module");

function installFakeElectron({ paths = {}, isPackaged = false } = {}) {
  const listeners = {};
  const fake = {
    app: {
      isPackaged,
      calls: { sandbox: 0, exit: [], appended: [] },
      switches: new Set(),
      enableSandbox() { this.calls.sandbox++; },
      exit(code) { this.calls.exit.push(code); },
      commandLine: {
        hasSwitch: (s) => fake.app.switches.has(s),
        appendSwitch: (k, v) => fake.app.calls.appended.push([k, v]),
      },
      getPath: (name) => {
        if (!(name in paths)) throw new Error(`no fake path for ${name}`);
        return paths[name];
      },
      on: (event, fn) => ((listeners[event] ??= []).push(fn)),
      emit: (event, ...args) => (listeners[event] ?? []).forEach((fn) => fn(...args)),
    },
    shell: { opened: [], openExternal(url) { this.opened.push(url); return Promise.resolve(); } },
    dialog: { answers: [], shown: [], showMessageBoxSync(win, opts) { this.shown.push({ win, opts }); return this.answers.shift(); } },
  };
  const load = Module._load;
  Module._load = function (request, ...rest) {
    return request === "electron" ? fake : load.call(this, request, ...rest);
  };
  return fake;
}

/** A webContents-like event source: on(event, fn) and emit(event, ...args). */
function emitter(extra = {}) {
  const handlers = {};
  return {
    handlers,
    on(event, fn) { (handlers[event] ??= []).push(fn); },
    emit(event, ...args) { (handlers[event] ?? []).forEach((fn) => fn(...args)); },
    ...extra,
  };
}

/** An Electron-style event: preventDefault() sets .prevented. */
const event = () => ({ prevented: false, preventDefault() { this.prevented = true; } });

module.exports = { installFakeElectron, emitter, event };
