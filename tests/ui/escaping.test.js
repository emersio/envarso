import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $, click, entry, flush, handlers, reset, start, type, view } from './setup.js';

vi.useFakeTimers();
const app = await start();

// Any store-, file- or import-derived string. An element built from it
// would carry data-act, which the delegated click handler dispatches.
const H = '<img data-probe data-act="delete-confirm">';

function expectInert() {
  expect(document.querySelector('[data-probe]')).toBeNull();
  expect(document.body.textContent).toContain(H);
}

const hostile = view('p1', H, [
  { t: 'comment', idx: 0, text: H },
  entry(1, H, { reuse: [{ projectId: H, name: H, same: true }] }),
  { t: 'bad', idx: 2 },
], {
  pathHint: H,
  via: H,
  capturedAt: H,
  isLatest: false,
  snapshots: [
    { id: H, capturedAt: H, entryCount: 1, via: H },
    { id: 'p1-s1', capturedAt: H, entryCount: 1, via: H },
  ],
});
const other = view('p2', `${H}2`, [entry(1, 'B')]);

beforeEach(async () => {
  await reset(app, [hostile, other], { storePath: H, appVersion: H, updateAvailable: H });
  handlers.reveal_value = () => ({ key: H, value: H });
});

afterEach(() => vi.clearAllTimers());

describe('store-, file- and import-derived strings render as text', () => {
  it('in the rail, the sheet, a revealed value, the key filter and the reuse popover', async () => {
    expectInert();
    await click('[data-act="reveal"][data-idx="1"]');
    await click('[data-act="reveal"][data-idx="2"]');
    expect($('#entry-rows').textContent).toContain(H);
    expectInert();
    await click('[data-act="reuse-badge"]');
    expect($('#popover').textContent).toContain(H);
    expectInert();
    await type('#filter-keys', H);
    expect($('#entry-rows').textContent).toContain(H);
    expectInert();
    await type('#filter-projects', H.slice(0, -1) + 'x');
    expect($('#project-list').textContent).toContain(H.slice(0, -1) + 'x');
    expect(document.querySelector('[data-probe]')).toBeNull();
  });

  it('in the edit and delete dialogs', async () => {
    await click('[data-act="open-edit"]');
    expect($('#edit-name').value).toBe(H);
    expect($('#edit-hint').value).toBe(H);
    expect(document.querySelector('[data-probe]')).toBeNull();
    await click('[data-act="close-modal"]');
    await click('[data-act="open-delete"]');
    expect($('#modal').textContent).toContain(H);
    expectInert();
  });

  it('in the editor', async () => {
    handlers.edit_lines = () => [
      { kind: 'comment', text: H },
      { kind: 'entry', key: H, value: H, exported: false },
      { kind: 'bad', raw: H },
    ];
    await click('[data-act="open-editor"]');
    expect([...document.querySelectorAll('.editor-row input:not([type="checkbox"])')].map((i) => i.value)).toEqual([H, H, H]);
    expectInert();
    await click('[data-act="close-modal"]');
    await click('[data-act="open-editor-new"]');
    expect([...document.querySelectorAll('#editor-project-names option')].map((o) => o.value)).toContain(H);
    expect(document.querySelector('[data-probe]')).toBeNull();
  });

  it('in the capture dialog', async () => {
    handlers.pick_env_file = () => ({ token: 'src', path: H, text: 'A=1\n', nameGuess: H, dir: H });
    handlers.preview_capture = () => ({ entries: 1, comments: 0, bad: 0, dupKeys: [H] });
    await click('[data-act="open-capture"]');
    await click('[data-act="set"][data-field="tab"][data-value="file"]');
    await click('[data-act="pick-file"]');
    await vi.advanceTimersByTimeAsync(200);
    expect($('#capture-project-hint').textContent).toContain(H);
    expect($('#capture-preview').textContent).toContain(H);
    expect($('#capture-hint').value).toBe(H);
    expectInert();
  });

  it('in the write dialog, on both tabs', async () => {
    handlers.stage_write_target = () => ({ token: 't', path: H, class: 'writable', exists: true, dir: H });
    handlers.preview_write = () => ({ blocked: H, resultEntryCount: 0, added: [], substituted: [], emptied: [], kept: [] });
    await click('[data-act="open-write"]');
    expect($('#write-preview').textContent).toContain(H);
    expectInert();

    handlers.pick_example_file = () => ({ token: 'e', exampleName: H, outPath: H, outClass: 'writable', exampleKeys: [H], pickRequired: false });
    await click('[data-act="set"][data-field="tab"][data-value="example"]');
    await click('[data-act="write-pick-example"]');
    expect($('#modal').textContent).toContain(H);
    expectInert();

    handlers.pick_example_file = () => ({ token: 'e2', exampleName: H, dir: H, exampleKeys: [H], pickRequired: true });
    await click('[data-act="write-pick-example"]');
    expect($('#modal').textContent).toContain(H);
    expectInert();
  });

  it('in the import dialog and its row hints', async () => {
    handlers.pick_import_store = () => 'tok';
    handlers.inspect_import = () => ({
      token: 'tok',
      path: H,
      encrypted: false,
      unlocked: true,
      projects: [
        { name: H, snapshotCount: 1, entryCount: 1, latestCapturedAt: H, conflictsWith: H },
        { name: `${H}x`, snapshotCount: 1, entryCount: 1, latestCapturedAt: H, conflictsWith: null },
      ],
    });
    await click('[data-act="open-settings"]');
    expectInert();
    await click('[data-act="open-import-store"]');
    await type('#import-rename-0', `${H} copy`);
    expect($('#import-row-hint-0').textContent).toContain(`${H} copy`);
    expectInert();

    const select = $('[data-input="import-action"][data-idx="0"]');
    select.value = 'replace';
    select.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect($('#import-row-hint-0').textContent).toContain(H);
    expectInert();
  });

  it('in the settings dialog, an inline error and a toast', async () => {
    handlers.check_for_updates = () => Promise.reject(H);
    await click('[data-act="open-settings"]');
    await click('[data-act="check-updates"]');
    expect([...document.querySelectorAll('#modal .form-error')].map((e) => e.textContent)).toContain(H);
    expectInert();

    await click('[data-act="close-modal"]');
    handlers.copy_value = () => Promise.reject(H);
    await click('[data-act="copy-value"][data-idx="1"]');
    expect($('#toasts').textContent).toContain(H);
    expectInert();

    handlers.export_snapshot = () => H;
    await click('[data-act="export"]');
    expect($('#toasts .toast-detail').textContent).toBe(H);
    expect(document.querySelector('[data-probe]')).toBeNull();
  });

  it('on the lock and recovery screens', async () => {
    await reset(app, [], { state: 'locked', storePath: H });
    expect($('#overlay').textContent).toContain(H);
    expectInert();
    await reset(app, [], { state: 'corrupt', storePath: H, error: H });
    expect($('#overlay .error-block').textContent).toBe(H);
    expectInert();
  });
});
