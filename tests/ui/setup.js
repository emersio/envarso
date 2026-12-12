import { readFileSync } from 'node:fs';
import { vi } from 'vitest';

const page = readFileSync('ui/index.html', 'utf8');
document.body.innerHTML = page.match(/<body>([\s\S]*)<\/body>/)[1];

export const handlers = {};

export const invoke = vi.fn((cmd, args) => {
  const handler = handlers[cmd];
  if (!handler) return Promise.reject(`no handler for ${cmd}`);
  return Promise.resolve().then(() => handler(args));
});

window.__TAURI__ = {
  core: { invoke },
  event: { listen: () => Promise.resolve(() => {}) },
};

export const status = (over = {}) => ({
  state: 'unlocked',
  projectCount: 0,
  encrypted: false,
  storePath: '/data/envarso.store',
  appVersion: '2.2.1',
  channel: 'direct',
  customLocation: false,
  envOverride: false,
  backupExists: false,
  autoUpdateCheck: false,
  updateAvailable: null,
  ...over,
});

export const meta = (id, name, over = {}) => ({
  id,
  name,
  pathHint: null,
  snapshotCount: 1,
  entryCount: 1,
  sharedKeys: 0,
  latestCapturedAt: '2026-12-01T10:00:00Z',
  ...over,
});

export const entry = (idx, key, over = {}) => ({
  t: 'entry', idx, key, exported: false, overridden: false, reuse: [], ...over,
});

export const view = (id, name, lines, over = {}) => ({
  id,
  name,
  pathHint: null,
  snapshotId: `${id}-s1`,
  isLatest: true,
  capturedAt: '2026-12-01T10:00:00Z',
  via: 'paste',
  entryCount: lines.length,
  snapshots: [{ id: `${id}-s1`, capturedAt: '2026-12-01T10:00:00Z', entryCount: lines.length, via: 'paste' }],
  lines,
  ...over,
});

// A library of `views`, served by store_status, list_projects and get_project.
export function library(views, statusOver = {}) {
  Object.keys(handlers).forEach((k) => delete handlers[k]);
  Object.assign(handlers, {
    ui_log: () => {},
    store_status: () => status({ projectCount: views.length, ...statusOver }),
    list_projects: () => views.map((v) => meta(v.id, v.name, { pathHint: v.pathHint })),
    get_project: ({ projectId }) => views.find((v) => v.id === projectId),
  });
}

library([]);

// A promise the test settles by hand.
export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

export const $ = (sel) => document.querySelector(sel);

export async function click(sel) {
  const el = $(sel);
  if (!el) throw new Error(`nothing matches ${sel}`);
  el.click();
  await flush();
}

export async function type(sel, value) {
  const el = $(sel);
  if (!el) throw new Error(`nothing matches ${sel}`);
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}

// Boot the real app once per test file; returns app.js for its state.
export async function start() {
  await import('../../ui/js/main.js');
  await flush();
  return import('../../ui/js/app.js');
}

// A fresh session over `views`: state cleared, calls forgotten, booted.
export async function reset(app, views, statusOver = {}) {
  library(views, statusOver);
  Object.assign(app.S, { filterProjects: '', filterKeys: '', toasts: [], selId: null });
  localStorage.clear();
  await app.boot();
  await flush();
  invoke.mockClear();
}

export const calls =(cmd) => invoke.mock.calls.filter(([c]) => c === cmd).map(([, args]) => args);
