// Shared app state and the helpers every feature uses: rendering,
// dialogs, toasts, handler wrappers and data loading. Features import
// from here; this module imports no feature. The views a render draws
// are handed in by main.js through mountViews once the features load.
import { api } from './api.js';
import { errText } from './util.js';
import { toastsView } from './kit.js';

export const S = {
  status: null,
  projects: [],
  selId: null,
  view: null,
  revealed: new Map(), // idx -> { value, timer }
  filterProjects: '',
  filterKeys: '',
  modal: null,
  popover: null,
  toasts: [],
};

export const $ = (sel) => document.querySelector(sel);

// ------------------------------------------------------------- rendering

// kind -> { view(S, m), changed?(m, field) }, merged from the features.
// changed runs after `set` or `field` stores a new value, for the
// dialog's own follow-up work.
export const MODALS = {};

// The page's fixed regions, drawn by feature views.
const views = { gate: () => '', rail: () => '', sheet: () => '', popover: () => '' };

// main.js calls this once, after every feature module has loaded.
export function mountViews(regions, modals) {
  Object.assign(views, regions);
  Object.assign(MODALS, modals);
}

let focusAfterRender = null;

// Focus (and select) this element after the next modal render.
export function focusNext(sel) {
  focusAfterRender = sel;
}

// A redraw replaces the focused control, so focus is kept by key: a
// selector for the control, its place among the matches, and the caret.
const KEY_ATTRS = ['data-act', 'data-input', 'data-field', 'data-value', 'data-idx', 'data-id', 'name', 'type'];

function focusKey() {
  const el = document.activeElement;
  const sel = el.id
    ? `#${el.id}`
    : KEY_ATTRS.filter((a) => el.hasAttribute(a)).map((a) => `[${a}=${JSON.stringify(el.getAttribute(a))}]`).join('');
  if (!sel) return null;
  return { sel, nth: [...document.querySelectorAll(sel)].indexOf(el), start: el.selectionStart, end: el.selectionEnd };
}

// Focus the control `key` names. When it is gone or disabled, focus the
// dialog drawn in `box`, or else the sheet.
function restoreFocus(key, box, options) {
  const matches = key ? document.querySelectorAll(key.sel) : [];
  const el = matches[key?.nth] ?? matches[0];
  el?.focus(options);
  if (el && el === document.activeElement) {
    if (key.start != null) el.setSelectionRange(key.start, key.end);
    return;
  }
  (box.querySelector('[role="dialog"]') ?? $('#sheet')).focus(options);
}

// Replace a region's contents without losing the focus inside it.
export function redraw(box, html, options) {
  const key = box.contains(document.activeElement) ? focusKey() : undefined;
  box.innerHTML = html;
  if (key !== undefined) restoreFocus(key, box, options);
}

// region -> focus key of the control that opened what it shows
const openers = new Map();

// Draw a dialog or popover region: `first` takes the focus when it
// opens, and its opener gets the focus back when it closes.
function redrawLayer(box, html, first) {
  const active = document.activeElement;
  const inside = box.contains(active);
  if (html && !inside && active !== document.body) openers.set(box, focusKey());
  redraw(box, html);
  if (html) {
    if (!box.contains(document.activeElement)) box.querySelector(first)?.focus();
  } else if (openers.has(box)) {
    if (inside || active === document.body) restoreFocus(openers.get(box), box);
    openers.delete(box);
  }
}

export function render() {
  const unlocked = S.status?.state === 'unlocked';
  $('#app').classList.toggle('gated', !unlocked);
  redraw($('#overlay'), views.gate(S));
  redraw($('#rail'), unlocked ? views.rail(S) : '');
  redraw($('#sheet'), unlocked ? views.sheet(S) : '');
  renderModal();
  renderPopover();
  $('#overlay [autofocus]')?.focus();
}

export function renderModal() {
  const modal = S.modal && MODALS[S.modal.kind];
  const html = modal
    ? `<div class="modal-scrim" data-act="close-modal"></div>${modal.view(S, S.modal)}`
    : '';
  redrawLayer($('#modal'), html, '.modal');
  if (focusAfterRender) {
    const el = $(focusAfterRender);
    el?.focus();
    el?.select?.();
    focusAfterRender = null;
  }
}

export function renderPopover() {
  redrawLayer($('#popover'), views.popover(S), '.popover-row');
}

export function openModal(m, focusSel = null) {
  S.modal = m;
  focusAfterRender = focusSel;
  renderModal();
}

export function closeModal() {
  S.modal = null;
  renderModal();
}

function renderToasts() {
  $('#toasts').innerHTML = toastsView(S.toasts);
}

export function toast(msg, kind = 'success', detail = null) {
  const t = { msg, kind, detail };
  S.toasts.push(t);
  renderToasts();
  setTimeout(() => {
    S.toasts = S.toasts.filter((x) => x !== t);
    renderToasts();
  }, kind === 'error' ? 6000 : 3200);
}

export function formError(form, msg) {
  const el = form.querySelector('.form-error');
  if (el) el.textContent = msg || '';
}

// A handler whose failure becomes an error toast.
export function run(fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      toast(errText(err), 'error');
    }
  };
}

// A dialog action that locks its dialog while it runs. A busy dialog
// refuses Close, Escape and the scrim, so the lock always comes off.
export function busy(kind, fn) {
  return run(async (...args) => {
    const m = S.modal;
    if (m?.kind !== kind || m.busy) return;
    const key = focusKey();
    m.busy = true;
    renderModal();
    try {
      await fn(m, ...args);
    } finally {
      if (S.modal === m) {
        m.busy = false;
        const moved = focusAfterRender;
        renderModal();
        if (!moved) restoreFocus(key, $('#modal'));
      }
    }
  });
}

// ------------------------------------------------------------- data flow

// Forget every revealed value and its auto-hide timer.
export function clearRevealed() {
  for (const r of S.revealed.values()) clearTimeout(r.timer);
  S.revealed.clear();
}

export async function loadProjects() {
  S.projects = await api.listProjects();
  if (S.selId && !S.projects.some((p) => p.id === S.selId)) S.selId = null;
  if (!S.selId && S.projects.length) {
    const saved = localStorage.getItem('envarso.sel');
    S.selId = S.projects.some((p) => p.id === saved) ? saved : S.projects[0].id;
  }
}

export async function loadView(snapshotId = null) {
  clearRevealed();
  S.filterKeys = '';
  S.view = S.selId ? await api.getProject(S.selId, snapshotId) : null;
}

export async function boot() {
  S.status = await api.status();
  S.modal = null;
  S.popover = null;
  clearRevealed();
  if (S.status.state === 'unlocked') {
    await loadProjects();
    await loadView();
  } else {
    S.projects = [];
    S.view = null;
    S.selId = null;
  }
  render();
}

// Reload the list and the selected project's latest snapshot.
export async function refreshAfterMutation() {
  await loadProjects();
  await loadView();
  render();
}

export async function refreshStatus() {
  S.status = await api.status();
  render();
}

export async function selectProject(id) {
  S.selId = id;
  localStorage.setItem('envarso.sel', id);
  await loadView();
  render();
}
