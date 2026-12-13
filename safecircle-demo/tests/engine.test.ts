import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  active,
  trigger,
  advance,
  resolve,
  respond,
  ping,
  battery,
} from "../lib/engine";
const t = 1800000000000;
test("Sample history, single active alert and three deterministic escalation levels", () => {
  for (const timeout of [30, 60, 120]) {
    const m = seed(t);
    m.timeout = timeout;
    assert.equal(m.alerts.length, 3);
    assert.equal(active(m), undefined);
    const a = trigger(m, "Medical", t)!;
    assert.equal(trigger(m, "Fire", t), undefined);
    assert.deepEqual(Object.keys(a.responses), ["c0", "c1"]);
    advance(m, t + timeout * 1000 - 1);
    assert.equal(a.level, 1);
    advance(m, t + timeout * 1000);
    assert.equal(a.level, 2);
    assert.equal(a.responses.c2.status, "Sent");
    advance(m, t + timeout * 2000);
    assert.equal(a.level, 3);
    assert.ok(a.responses.c3);
    advance(m, t + timeout * 4000);
    assert.equal(a.log.filter((l) => l.text.startsWith("Level")).length, 3);
    resolve(m, t + timeout * 5000);
    assert.equal(active(m), undefined);
  }
});
test("acknowledgement stops escalation, pass does not", () => {
  const m = seed(t),
    a = trigger(m, "Fire", t)!;
  respond(m, "c0", "Passed", t + 20);
  advance(m, t + 60000);
  assert.equal(a.level, 2);
  respond(m, "c2", "Seen", t + 61000);
  respond(m, "c2", "Acknowledged", t + 64000);
  respond(m, "c2", "On my way", t + 70000);
  advance(m, t + 240000);
  assert.equal(a.level, 2);
  assert.equal(a.by, "Friend");
  assert.equal(a.ack, t + 64000);
});
test("offline queue waits until reconnect and does not deliver a cancelled alert", () => {
  const m = seed(t);
  m.offline = true;
  const a = trigger(m, "Other", t)!;
  advance(m, t + 999999);
  assert.equal(a.sent, 0);
  assert.deepEqual(a.responses, {});
  m.offline = false;
  advance(m, t + 1000000);
  assert.equal(a.level, 1);
  assert.ok(a.sent);
  resolve(m, t + 1000200);
  const b = trigger(m, "Police", t + 1000300, true, true)!;
  resolve(m, t + 1000400);
  advance(m, t + 1000500);
  assert.equal(b.sent, 0);
});
test("countdown, missed check-in and motion deadlines fire once", () => {
  for (const k of ["countdown", "walk", "fall"] as const) {
    const m = seed(t);
    m[k] = t + 15000;
    advance(m, t + 14999);
    assert.equal(active(m), undefined);
    advance(m, t + 15000);
    advance(m, t + 16000);
    assert.equal(m.alerts.length, 4);
    assert.equal(m[k], 0);
  }
});
test("telemetry interval, low battery trigger and consent filters", () => {
  const m = seed(t);
  battery(m, 5, t);
  const a = active(m)!;
  assert.equal(a.type, "Low battery");
  advance(m, t + 2999);
  assert.equal(a.updated, t);
  advance(m, t + 3000);
  assert.equal(a.updated, t + 3000);
  m.permissions.battery = false;
  m.contacts[0].location = false;
  ping(m, "c0", t + 3100);
  assert.equal(m.messages.at(-1)?.text, "No permissions granted");
  m.permissions.location = false;
  advance(m, t + 6000);
  assert.equal(a.point, null);
  assert.equal(a.battery, null);
});
