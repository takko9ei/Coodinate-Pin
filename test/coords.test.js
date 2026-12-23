const test = require("node:test");
const assert = require("node:assert/strict");
const { toOriginalCoords, rgbaToHex } = require("../script.js");

test("unscaled clicks map to themselves", () => {
  assert.deepEqual(toOriginalCoords(12, 34, 100, 80, 100, 80), { x: 12, y: 34 });
});

test("CSS-scaled clicks map to original-image coordinates", () => {
  // Canvas displayed at half size: display (25, 10) is image (50, 20).
  assert.deepEqual(toOriginalCoords(25, 10, 50, 40, 100, 80), { x: 50, y: 20 });
  // Fractional results floor, matching the previous behaviour.
  assert.deepEqual(toOriginalCoords(25.9, 10.9, 50, 40, 100, 80), { x: 51, y: 21 });
});

test("right/bottom edge clicks clamp inside the image", () => {
  assert.deepEqual(toOriginalCoords(100, 80, 100, 80, 100, 80), { x: 99, y: 79 });
  assert.deepEqual(toOriginalCoords(50, 40, 50, 40, 100, 80), { x: 99, y: 79 });
});

test("clicks outside the canvas clamp to the nearest edge", () => {
  assert.deepEqual(toOriginalCoords(-5, -1, 100, 80, 100, 80), { x: 0, y: 0 });
  assert.deepEqual(toOriginalCoords(500, 500, 100, 80, 100, 80), { x: 99, y: 79 });
});

test("rgbaToHex pads single-digit channels", () => {
  assert.equal(rgbaToHex(0, 0, 0), "#000000");
  assert.equal(rgbaToHex(255, 16, 5), "#ff1005");
  assert.equal(rgbaToHex(171, 205, 239), "#abcdef");
});
