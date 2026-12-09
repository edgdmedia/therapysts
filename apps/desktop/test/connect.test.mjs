import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect, DESK_URL } from '../loader/connect.mjs';

const flush = () => new Promise((r) => setImmediate(r));

function harness(results) {
  const states = [];
  const opened = [];
  const timers = [];
  let online = null;
  const fetch = async () => {
    const next = results.shift();
    if (next instanceof Error) throw next;
    return { type: 'opaque' };
  };
  const c = connect({
    fetch,
    open: (u) => opened.push(u),
    show: (s) => states.push(s),
    onOnline: (fn) => (online = fn),
    setTimer: (fn) => (timers.push(fn), timers.length),
    clearTimer: () => {},
  });
  return { c, states, opened, timers, goOnline: () => online() };
}

test('opens the Desk when it can be reached', async () => {
  const h = harness([200]);
  await flush();
  assert.deepEqual(h.opened, [DESK_URL]);
  assert.deepEqual(h.states, ['connecting']);
});

test('offline: says so, retries on a timer, and opens once back', async () => {
  const h = harness([new Error('offline'), new Error('timed out'), 200]);
  await flush();
  assert.deepEqual(h.states, ['connecting', 'offline']);
  assert.equal(h.opened.length, 0);
  h.timers[0]();
  await flush();
  assert.equal(h.opened.length, 0, 'still unreachable');
  h.goOnline();
  await flush();
  assert.deepEqual(h.opened, [DESK_URL]);
});

test('Try again while a check is running does not start a second one', async () => {
  let calls = 0;
  const c = connect({
    fetch: () => (calls++, new Promise(() => {})),
    open: () => {},
    show: () => {},
    onOnline: () => {},
    setTimer: () => 0,
    clearTimer: () => {},
  });
  c.retry();
  c.retry();
  await flush();
  assert.equal(calls, 1);
});
