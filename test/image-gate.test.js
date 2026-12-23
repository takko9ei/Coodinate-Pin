const test = require("node:test");
const assert = require("node:assert/strict");
const { createImageGate } = require("../script.js");

test("gate starts unloaded so pre-image clicks are ignored", () => {
  const gate = createImageGate();
  assert.equal(gate.isLoaded(), false);
});

test("gate opens after load and closes again on new selection or error", () => {
  const gate = createImageGate();
  gate.markLoaded();
  assert.equal(gate.isLoaded(), true);
  // Selecting another file (or a failed load) closes it until load fires.
  gate.markUnloaded();
  assert.equal(gate.isLoaded(), false);
  gate.markLoaded();
  assert.equal(gate.isLoaded(), true);
});

test("gates are independent", () => {
  const a = createImageGate();
  const b = createImageGate();
  a.markLoaded();
  assert.equal(a.isLoaded(), true);
  assert.equal(b.isLoaded(), false);
});
