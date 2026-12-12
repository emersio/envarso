import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $, calls, click, deferred, entry, flush, handlers, reset, start, type, view } from './setup.js';

vi.useFakeTimers();
const app = await start();
const library = await import('../../ui/js/features/library.js');

const alpha = view('p-a', 'alpha', [entry(1, 'A')]);

beforeEach(() => reset(app, [alpha]));
afterEach(() => vi.clearAllTimers());

describe('a busy dialog action', () => {
  it('runs once while it is in flight', async () => {
    const done = deferred();
    handlers.delete_project = () => done.promise;
    await click('[data-act="open-delete"]');
    library.actions['delete-confirm']();
    library.actions['delete-confirm']();
    await flush();
    expect(calls('delete_project')).toHaveLength(1);
    done.resolve();
    await flush();
  });

  it('unlocks its dialog when it fails, so Escape closes it', async () => {
    handlers.delete_project = () => Promise.reject('disk full');
    await click('[data-act="open-delete"]');
    await click('[data-act="delete-confirm"]');
    expect($('#toasts').textContent).toContain('disk full');
    expect($('[data-act="delete-confirm"]').disabled).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect($('#modal').innerHTML).toBe('');
  });
});

describe('a stale preview answer', () => {
  it('is dropped when a newer write preview was asked for', async () => {
    const answers = [];
    handlers.stage_write_target = () => ({ token: 't', path: '/app/.env.local', class: 'writable', exists: true, dir: '/app' });
    handlers.preview_write = () => {
      const d = deferred();
      answers.push(d);
      return d.promise;
    };
    const preview = (n) => ({ blocked: null, resultEntryCount: n, added: [], substituted: [], emptied: [], kept: [] });

    await click('[data-act="open-write"]');
    await click('[data-act="set"][data-field="mode"][data-value="overwrite"]');
    expect(answers).toHaveLength(2);
    answers[1].resolve(preview(2));
    await flush();
    expect($('#write-preview').textContent).toContain('2 entries');
    answers[0].resolve(preview(9));
    await flush();
    expect($('#write-preview').textContent).toContain('2 entries');
  });

  it('is not rendered into a capture dialog opened after it was asked for', async () => {
    const answer = deferred();
    handlers.preview_capture = () => answer.promise;
    await click('[data-act="open-capture"]');
    await type('#capture-text', 'A=1\n');
    await vi.advanceTimersByTimeAsync(200);
    expect(calls('preview_capture')).toHaveLength(1);

    await click('[data-act="close-modal"]');
    await click('[data-act="open-capture"]');
    answer.resolve({ entries: 7, comments: 0, bad: 0, dupKeys: [] });
    await flush();
    expect($('#capture-preview').textContent).toBe('Nothing to capture yet.');
  });
});
