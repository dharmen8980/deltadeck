// App, session and webContents hardening (security/hardening.ts) under plain Node with a fake `electron`:
// the handlers Electron would call are called directly. Run: npm test.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { installFakeElectron, emitter, event } = require("../helpers/fake-electron");

const fake = installFakeElectron({ paths: { downloads: "/home/me/Downloads" } });
const { hardenAppEarly, hardenSession, hardenWebContents, markInternal } = require("../../dist/security/hardening");
const { setViewerOrigin } = require("../../dist/security/origin");

const VIEWER = "http://127.0.0.1:45678";
const warnings = [];
console.warn = (msg) => warnings.push(String(msg));

beforeEach(() => {
  setViewerOrigin(VIEWER);
  fake.app.isPackaged = false;
  fake.app.switches.clear();
  fake.app.calls = { sandbox: 0, exit: [], appended: [] };
  fake.shell.opened.length = 0;
  warnings.length = 0;
  delete process.env.DELTADECK_E2E;
});

test("FR-DESK-SEC-02: sandbox on; remote debugging refused unless a dev-tree e2e run", () => {
  const origError = console.error;
  console.error = () => undefined;
  try {
    hardenAppEarly();
    assert.equal(fake.app.calls.sandbox, 1);
    assert.deepEqual(fake.app.calls.exit, []);
    for (const sw of ["remote-debugging-port", "remote-debugging-pipe", "remote-debugging-address"]) {
      for (const [packaged, e2e, refused] of [[true, "", true], [true, "1", true], [false, "", true], [false, "1", false]]) {
        fake.app.switches.clear();
        fake.app.switches.add(sw);
        fake.app.isPackaged = packaged;
        fake.app.calls.exit = [];
        if (e2e) process.env.DELTADECK_E2E = e2e;
        else delete process.env.DELTADECK_E2E;
        hardenAppEarly();
        assert.deepEqual(fake.app.calls.exit, refused ? [1] : [], `${sw} packaged=${packaged} e2e=${e2e}`);
      }
    }
  } finally {
    console.error = origError;
  }
});

test("FR-DESK-SEC-03: only 127.0.0.1 resolves", () => {
  hardenAppEarly();
  assert.deepEqual(fake.app.calls.appended, [["host-resolver-rules", "MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"]]);
});

function fakeSession() {
  const s = emitter({
    setPermissionRequestHandler: (fn) => (s.request = fn),
    setPermissionCheckHandler: (fn) => (s.check = fn),
    setDevicePermissionHandler: (fn) => (s.device = fn),
    setUSBProtectedClassesHandler: (fn) => (s.usb = fn),
    webRequest: { onBeforeRequest: (filter, fn) => ((s.filter = filter), (s.before = fn)) },
  });
  s.blocked = (url) => {
    let answer;
    s.before({ url }, (r) => (answer = r));
    return answer.cancel;
  };
  s.ask = (perm, requestingUrl, pageUrl = VIEWER + "/") => {
    let answer;
    s.request({ getURL: () => pageUrl }, perm, (ok) => (answer = ok), { requestingUrl });
    return answer;
  };
  return s;
}

test("FR-DESK-SEC-04: every permission denied except clipboard writes from the viewer (main session)", () => {
  const main = fakeSession(), pdf = fakeSession();
  hardenSession(main, { pdf: false });
  hardenSession(pdf, { pdf: true });
  assert.equal(main.ask("clipboard-sanitized-write", VIEWER + "/?p=a.md"), true);
  assert.equal(main.check(null, "clipboard-sanitized-write", VIEWER + "/"), true);
  assert.equal(main.ask("clipboard-sanitized-write", "", VIEWER + "/x"), true); // falls back to the page URL
  assert.equal(main.ask("clipboard-sanitized-write", "https://evil.example/"), false);
  assert.equal(main.ask("clipboard-sanitized-write", "http://127.0.0.1:45679/"), false);
  for (const perm of ["media", "geolocation", "notifications", "clipboard-read", "openExternal", "fullscreen", "pointerLock"]) {
    assert.equal(main.ask(perm, VIEWER + "/"), false, perm);
    assert.equal(main.check(null, perm, VIEWER + "/"), false, perm);
  }
  assert.equal(pdf.ask("clipboard-sanitized-write", VIEWER + "/"), false);
  assert.equal(pdf.check(null, "clipboard-sanitized-write", VIEWER + "/"), false);
  for (const s of [main, pdf]) {
    assert.equal(s.device({ deviceType: "hid" }), false);
    assert.deepEqual(s.usb({ protectedClasses: ["audio", "video"] }), []);
  }
  setViewerOrigin("");
  assert.equal(main.ask("clipboard-sanitized-write", VIEWER + "/"), false); // no origin yet: nothing
});

test("FR-DESK-SEC-05: requests outside the viewer origin are cancelled and logged", () => {
  const main = fakeSession(), pdf = fakeSession();
  hardenSession(main, { pdf: false });
  hardenSession(pdf, { pdf: true });
  assert.deepEqual(main.filter, { urls: ["<all_urls>"] });
  for (const s of [main, pdf]) {
    for (const ok of [`${VIEWER}/`, `${VIEWER}/api/tree`, "ws://127.0.0.1:45678/x", "data:image/png;base64,AA", "blob:http://127.0.0.1:45678/id"]) {
      assert.equal(s.blocked(ok), false, ok);
    }
    for (const bad of ["https://example.com/a.png", "http://localhost:45678/", "http://127.0.0.1:45679/", "https://127.0.0.1:45678/",
      "file:///etc/passwd", "ftp://x/", "not a url"]) {
      assert.equal(s.blocked(bad), true, bad);
    }
  }
  assert.ok(warnings.some((w) => w.startsWith("blocked request to https://example.com/a.png")));
  assert.ok(warnings.some((w) => w.startsWith("blocked pdf request to")));
  // the PDF viewer and devtools schemes: main session only
  for (const url of ["chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html", "chrome://resources/x.js", "devtools://devtools/x"]) {
    assert.equal(main.blocked(url), false, url);
    assert.equal(pdf.blocked(url), true, url);
  }
  // before the server's port is known, everything on the network is blocked
  setViewerOrigin("");
  assert.equal(main.blocked(`${VIEWER}/`), true);
  // the PDF session can follow its own origin
  const own = fakeSession();
  hardenSession(own, { pdf: true, origin: () => "http://127.0.0.1:5000" });
  assert.equal(own.blocked("http://127.0.0.1:5000/print"), false);
});

test("FR-DESK-SEC-06: viewer downloads get a save dialog in Downloads; others are cancelled", () => {
  const main = fakeSession(), pdf = fakeSession();
  hardenSession(main, { pdf: false });
  hardenSession(pdf, { pdf: true });
  const download = (s, url) => {
    const e = event(), item = { dialog: null, getURL: () => url, getFilename: () => "notes.md",
      setSaveDialogOptions: (o) => (item.dialog = o) };
    s.emit("will-download", e, item);
    return { prevented: e.prevented, dialog: item.dialog };
  };
  assert.deepEqual(download(main, `${VIEWER}/api/raw?p=notes.md`), { prevented: false, dialog: { defaultPath: "/home/me/Downloads/notes.md" } });
  assert.equal(download(main, `blob:${VIEWER}/1234`).prevented, false);
  assert.deepEqual(download(main, "https://evil.example/notes.md"), { prevented: true, dialog: null });
  assert.deepEqual(download(pdf, `${VIEWER}/api/raw?p=notes.md`), { prevented: true, dialog: null });
});

hardenWebContents();
const created = () => {
  const wc = emitter({ setWindowOpenHandler: (fn) => (wc.open = fn) });
  fake.app.emit("web-contents-created", {}, wc);
  return wc;
};

test("FR-DESK-SEC-07: navigation stays on the viewer; http(s)/mailto open in the browser", () => {
  const wc = created();
  const nav = (url, kind = "will-navigate") => {
    const e = event();
    wc.emit(kind, e, url);
    return e.prevented;
  };
  assert.equal(nav(`${VIEWER}/?p=a.md`), false);
  assert.equal(fake.shell.opened.length, 0);
  for (const url of ["https://example.com/", "http://localhost:45678/", "mailto:a@b.c"]) assert.equal(nav(url), true, url);
  assert.deepEqual(fake.shell.opened, ["https://example.com/", "http://localhost:45678/", "mailto:a@b.c"]);
  for (const url of ["file:///etc/passwd", "javascript:alert(1)", "smb://host/share", "not a url"]) assert.equal(nav(url), true, url);
  assert.equal(fake.shell.opened.length, 3); // nothing else handed to the OS
  assert.equal(nav(`${VIEWER}/x`, "will-redirect"), false);
  assert.equal(nav("https://example.com/", "will-redirect"), true);
  assert.equal(fake.shell.opened.length, 3); // redirects are dropped, not opened
  const e = event();
  wc.emit("will-attach-webview", e, {}, {});
  assert.equal(e.prevented, true);
  // hidden PDF renderers never open anything outside
  const internal = created();
  markInternal(internal);
  const e2 = event();
  internal.emit("will-navigate", e2, "https://example.com/");
  assert.equal(e2.prevented, true);
  assert.equal(fake.shell.opened.length, 3);
});

test("FR-DESK-SEC-08 / -09 / FR-DESK-PDF-08: popups on the viewer are locked down; others denied", () => {
  const wc = created();
  const popup = wc.open({ url: `${VIEWER}/api/raw?p=a.pdf` });
  assert.equal(popup.action, "allow");
  const o = popup.overrideBrowserWindowOptions;
  assert.equal(o.width, 1000);
  assert.equal(o.height, 800);
  const p = o.webPreferences;
  assert.equal(p.sandbox, true);
  assert.equal(p.contextIsolation, true);
  assert.equal(p.nodeIntegration, false);
  assert.equal(p.webSecurity, true);
  assert.equal(p.webviewTag, false);
  assert.equal(p.plugins, true); // inline PDFs
  assert.equal(p.devTools, true); // unpackaged
  assert.equal(p.preload, undefined);
  fake.app.isPackaged = true;
  assert.equal(wc.open({ url: `${VIEWER}/` }).overrideBrowserWindowOptions.webPreferences.devTools, false);
  assert.deepEqual(wc.open({ url: "https://example.com/" }), { action: "deny" });
  assert.deepEqual(fake.shell.opened, ["https://example.com/"]);
  assert.deepEqual(wc.open({ url: "file:///etc/passwd" }), { action: "deny" });
  assert.equal(fake.shell.opened.length, 1);
  const internal = created();
  markInternal(internal);
  assert.deepEqual(internal.open({ url: `${VIEWER}/` }), { action: "deny" });
  assert.deepEqual(internal.open({ url: "https://example.com/" }), { action: "deny" });
  assert.equal(fake.shell.opened.length, 1);
});
