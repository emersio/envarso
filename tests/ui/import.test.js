import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $, calls, click, entry, handlers, reset, start, type, view } from './setup.js';

vi.useFakeTimers();
const app = await start();

const incoming = (name, conflictsWith = null) => ({
  name, snapshotCount: 1, entryCount: 1, latestCapturedAt: '2026-12-01T10:00:00Z', conflictsWith,
});

// Open the import dialog over a library named `mine` and an incoming store of `rows`.
async function openImport(mine, rows) {
  await reset(app, mine.map((name, i) => view(`p${i}`, name, [entry(1, 'A')])));
  handlers.pick_import_store = () => 'tok';
  handlers.inspect_import = () => ({ token: 'tok', path: '/in/copy.store', encrypted: false, unlocked: true, projects: rows });
  await click('[data-act="open-settings"]');
  await click('[data-act="open-import-store"]');
}

const rename = (i) => $(`#import-rename-${i}`);
const hint = (i) => $(`#import-row-hint-${i}`);
const applyDisabled = () => $('#import-apply-btn').disabled;

async function choose(i, action) {
  const select = $(`[data-input="import-action"][data-idx="${i}"]`);
  select.value = action;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  await Promise.resolve();
}

beforeEach(() => vi.clearAllTimers());
afterEach(() => vi.clearAllTimers());

describe('import planning', () => {
  it('starts each conflict as a rename that dodges the library and the other rows', async () => {
    await openImport(
      ['alpha', 'beta', 'beta (imported)'],
      [incoming('alpha (imported)'), incoming('alpha', 'alpha'), incoming('beta', 'beta')],
    );
    expect(rename(1).value).toBe('alpha (imported 2)');
    expect(rename(2).value).toBe('beta (imported 2)');
    expect(applyDisabled()).toBe(false);
  });

  it('flags a rename onto a name another row adds, on the rename row', async () => {
    await openImport(['alpha'], [incoming('alpha', 'alpha'), incoming('gamma')]);
    await type('#import-rename-0', ' GAMMA ');
    expect(hint(0).textContent).toContain('already taken');
    expect(hint(0).classList.contains('warn')).toBe(true);
    expect(applyDisabled()).toBe(true);
  });

  it('lets a replace take over the name it replaces, and flags a rename onto it', async () => {
    await openImport(['alpha', 'beta'], [incoming('alpha', 'alpha'), incoming('beta', 'beta')]);
    await choose(0, 'replace');
    expect(hint(0).classList.contains('warn')).toBe(false);
    expect(applyDisabled()).toBe(false);

    await type('#import-rename-1', 'alpha');
    expect(hint(0).classList.contains('warn')).toBe(false);
    expect(hint(1).textContent).toContain('already taken');
    expect(applyDisabled()).toBe(true);
  });

  it('asks for a name when a rename is blank, and refuses an import that skips everything', async () => {
    await openImport(['alpha'], [incoming('alpha', 'alpha')]);
    await type('#import-rename-0', '   ');
    expect(hint(0).textContent).toBe('Give it a name.');
    expect(applyDisabled()).toBe(true);

    await choose(0, 'skip');
    expect($('#import-summary').textContent).toBe('Everything is set to skip — nothing to import.');
    expect(applyDisabled()).toBe(true);
  });

  it('sends each decision, trimming renames, then reports the counts', async () => {
    await openImport(['alpha'], [incoming('alpha', 'alpha'), incoming('beta')]);
    await type('#import-rename-0', '  alpha two  ');
    handlers.apply_import = () => ({ added: 1, renamed: 1, replaced: 0, skipped: 0 });
    await click('#import-apply-btn');

    expect(calls('apply_import')).toEqual([{
      token: 'tok',
      passphrase: null,
      decisions: [
        { name: 'alpha', action: 'rename', newName: 'alpha two' },
        { name: 'beta', action: 'add', newName: null },
      ],
    }]);
    expect($('#modal').innerHTML).toBe('');
    expect($('#toasts .toast-msg').textContent).toBe('Imported 2 projects into the library');
    expect($('#toasts .toast-detail').textContent).toBe('1 added · 1 renamed');
  });
});
