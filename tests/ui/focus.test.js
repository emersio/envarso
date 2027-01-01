import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $, click, entry, flush, handlers, library, reset, start, view } from './setup.js';

vi.useFakeTimers();
const app = await start();

const reused = [{ projectId: 'p-b', name: 'beta', same: true }];
const alpha = view('p-a', 'alpha', [entry(1, 'A', { reuse: reused }), entry(2, 'B')]);
const beta = view('p-b', 'beta', [entry(1, 'A')]);
const focused = () => document.activeElement;

// Activate a control the way the keyboard does: focus it, then click.
async function press(sel) {
  $(sel).focus();
  await click(sel);
}

async function key(name, over = {}) {
  const e = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...over });
  focused().dispatchEvent(e);
  await flush();
  return e;
}

beforeEach(async () => {
  focused()?.blur();
  await reset(app, [alpha, beta]);
  handlers.reveal_value = () => ({ key: 'A', value: 'secret' });
});

afterEach(() => vi.clearAllTimers());

describe('a dialog', () => {
  it('takes the focus when it opens, and not on its destructive button', async () => {
    await press('[data-act="open-delete"]');
    expect(focused()).toBe($('.modal'));
  });

  it('wraps Tab from its last control to its first', async () => {
    await press('[data-act="open-delete"]');
    $('[data-act="delete-confirm"]').focus();
    await key('Tab');
    expect(focused()).toBe($('.modal .icon-btn'));
  });

  it('wraps Shift+Tab from its first control to its last', async () => {
    await press('[data-act="open-delete"]');
    $('.modal .icon-btn').focus();
    await key('Tab', { shiftKey: true });
    expect(focused()).toBe($('[data-act="delete-confirm"]'));
  });

  it('leaves Tab alone between its controls', async () => {
    await press('[data-act="open-delete"]');
    $('.modal .icon-btn').focus();
    expect((await key('Tab')).defaultPrevented).toBe(false);
  });

  it('gives the focus back to its opener on Escape', async () => {
    await press('[data-act="open-edit"]');
    expect(focused()).toBe($('#edit-name'));
    await key('Escape');
    expect(focused()).toBe($('[data-act="open-edit"]'));
  });

  it('gives the focus back to the redrawn opener after saving', async () => {
    handlers.update_project = () => {};
    await press('[data-act="open-edit"]');
    $('[data-form="edit-project"]').requestSubmit();
    await flush();
    expect($('.modal')).toBeNull();
    expect(focused()).toBe($('[data-act="open-edit"]'));
  });

  it('opened from another dialog gives the focus back to the first opener', async () => {
    await press('.icon-btn[data-act="open-settings"]');
    await press('[data-act="open-export-store"]');
    await key('Escape');
    expect(focused()).toBe($('.icon-btn[data-act="open-settings"]'));
  });

  it('keeps the focus on its action after the action fails', async () => {
    handlers.delete_project = () => Promise.reject('disk full');
    await press('[data-act="open-delete"]');
    await press('[data-act="delete-confirm"]');
    expect(focused()).toBe($('[data-act="delete-confirm"]'));
  });

  it('keeps the focus on a tab when the tab redraws it', async () => {
    await press('[data-act="open-capture"]');
    await press('[data-value="file"]');
    expect(focused()).toBe($('[data-value="file"]'));
  });
});

describe('the reuse popover', () => {
  it('takes the focus, and gives it back on Escape', async () => {
    await press('[data-act="reuse-badge"]');
    expect(focused()).toBe($('.popover-row'));
    await key('Escape');
    expect(focused()).toBe($('[data-act="reuse-badge"]'));
  });
});

describe('a redraw', () => {
  it('moves the focus from the passphrase to the sheet on unlock', async () => {
    await reset(app, [alpha], { state: 'locked', encrypted: true });
    expect(focused()).toBe($('#unlock-pass'));
    library([alpha]);
    handlers.unlock = () => {};
    $('[data-form="unlock"]').requestSubmit();
    await flush();
    expect(focused()).toBe($('#sheet'));
  });

  it('keeps the focus on the eye button through reveal and auto-hide', async () => {
    await press('[data-act="reveal"][data-idx="2"]');
    expect(focused()).toBe($('[data-act="hide"][data-idx="2"]'));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(focused()).toBe($('[data-act="reveal"][data-idx="2"]'));
  });

  it('keeps the focus on the chosen project', async () => {
    await press('[data-act="select-project"][data-id="p-b"]');
    expect(focused()).toBe($('[data-act="select-project"][data-id="p-b"]'));
  });

  it('moves the focus to the sheet when the focused control is gone', async () => {
    await click('[data-act="reveal"][data-idx="1"]');
    await press('[data-act="hide-all"]');
    expect(focused()).toBe($('#sheet'));
  });

  it('keeps the caret in the filter', async () => {
    const filter = $('#filter-projects');
    filter.focus();
    filter.value = app.S.filterProjects = 'alp';
    filter.setSelectionRange(2, 2);
    app.render();
    expect(focused()).toBe($('#filter-projects'));
    expect(focused().selectionStart).toBe(2);
  });

  it('leaves the focus alone when nothing in it had the focus', async () => {
    app.render();
    expect(focused()).toBe(document.body);
  });
});
