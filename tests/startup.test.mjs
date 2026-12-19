import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const asset = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8');
const html = asset('index.html');

test('the initial styles do not block reading on a remote font stylesheet', () => {
  assert.doesNotMatch(html, /<link[^>]*fonts\.googleapis\.com/i);
  for (const name of ['styles.css', 'enrichment.css']) {
    assert.doesNotMatch(asset(name), /@import\s+(?:url\()?['"]?https?:/i);
  }
});

function start() {
  const nodes = { 'boot-help': { hidden: true }, 'boot-status': {},
    'boot-retry': { addEventListener: (name, handler) => { events[name] = handler; } } };
  const events = {};
  const script = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script && script.index < html.indexOf('<script type="module"'));
  runInNewContext(script[1], {
    document: { getElementById: id => nodes[id] },
    window: { addEventListener: (name, handler) => { events[name] = handler; } },
    location: { reload: () => { events.reloads = (events.reloads || 0) + 1; } },
    setTimeout: (fn, delay) => { events.timeout = fn; events.delay = delay; },
  });
  return { nodes, events };
}

test('startup failures allow a manual retry without looping or reacting to unrelated assets', () => {
  const { nodes, events } = start();
  events.error({ target: { tagName: 'IMG' } });
  assert.equal(nodes['boot-help'].hidden, true);
  events.error({ target: { tagName: 'SCRIPT' } });
  assert.equal(nodes['boot-help'].hidden, false);
  events.timeout();
  assert.equal(events.reloads, undefined);
  events.click();
  assert.equal(events.reloads, 1);
});

test('a slow start offers help but a late timer leaves the mounted app alone', () => {
  const { nodes, events } = start();
  assert.equal(events.delay, 12000);
  events.timeout();
  assert.equal(nodes['boot-help'].hidden, false);
  delete nodes['boot-help'];
  delete nodes['boot-status'];
  assert.doesNotThrow(() => events.timeout());
  assert.equal(events.reloads, undefined);
});
