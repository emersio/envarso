import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $, click, deferred, entry, flush, handlers, reset, start, view } from './setup.js';

vi.useFakeTimers();
const app = await start();

const alpha = view('p-a', 'alpha', [entry(1, 'A')]);
const beta = view('p-b', 'beta', [entry(1, 'B')]);
const shown = () => $('#entry-rows .value-text')?.textContent ?? null;

beforeEach(async () => {
  await reset(app, [alpha, beta]);
  handlers.reveal_value = ({ projectId }) => ({ key: 'K', value: `secret-${projectId}` });
});

afterEach(() => vi.clearAllTimers());

describe('revealed values', () => {
  it('re-mask 30 seconds after the reveal', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    expect(shown()).toBe('secret-p-a');
    await vi.advanceTimersByTimeAsync(29_900);
    expect(shown()).toBe('secret-p-a');
    await vi.advanceTimersByTimeAsync(100);
    expect(shown()).toBeNull();
  });

  it('get a full 30 seconds again after a hide and a new reveal', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    await vi.advanceTimersByTimeAsync(10_000);
    await click('[data-act="hide"][data-idx="1"]');
    expect(shown()).toBeNull();
    await vi.advanceTimersByTimeAsync(10_000);
    await click('[data-act="reveal"][data-idx="1"]');
    await vi.advanceTimersByTimeAsync(29_900);
    expect(shown()).toBe('secret-p-a');
    await vi.advanceTimersByTimeAsync(100);
    expect(shown()).toBeNull();
  });

  it('are dropped when the answer lands after the user moved to another project', async () => {
    const answer = deferred();
    handlers.reveal_value = () => answer.promise;
    await click('[data-act="reveal"][data-idx="1"]');
    await click('[data-act="select-project"][data-id="p-b"]');
    expect($('.sheet-title').textContent).toBe('beta');
    answer.resolve({ key: 'A', value: 'secret-p-a' });
    await flush();
    expect(shown()).toBeNull();
  });

  it('clear when another project is selected, and no old timer reaches the new view', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    await vi.advanceTimersByTimeAsync(5_000);
    await click('[data-act="select-project"][data-id="p-b"]');
    expect(shown()).toBeNull();
    expect(app.S.revealed.size).toBe(0);

    await vi.advanceTimersByTimeAsync(5_000);
    await click('[data-act="reveal"][data-idx="1"]');
    await vi.advanceTimersByTimeAsync(29_900);
    expect(shown()).toBe('secret-p-b');
  });

  it('all mask when the window loses focus', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    window.dispatchEvent(new Event('blur'));
    await flush();
    expect(shown()).toBeNull();
  });

  it('all mask on Hide revealed', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    await click('[data-act="hide-all"]');
    expect(shown()).toBeNull();
  });
});
