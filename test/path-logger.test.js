const test = require("node:test");
const assert = require("node:assert/strict");
const { createPathLogger } = require("../script.js");

test("idle clicks and End emit nothing", () => {
  const logger = createPathLogger(() => "#000000");

  assert.equal(logger.isRecording(), false);
  assert.equal(logger.addPoint(1, 2), "");
  assert.equal(logger.end(), "");
});

test("Start, two points, and End emit the path in order", () => {
  const logger = createPathLogger(() => "#000000");

  const start = logger.start();
  assert.equal(logger.isRecording(), true);
  const path = [
    start,
    logger.addPoint(12, 34),
    logger.addPoint(56, 78),
    logger.end(),
  ].join("");

  assert.equal(path, [
    'graphics.fillStyle = "#000000";',
    "graphics.beginPath();",
    "graphics.moveTo(12, 34);",
    "graphics.lineTo(56, 78);",
    "graphics.closePath();",
    "graphics.fill();",
    "graphics.stroke();",
    "",
  ].join("\n"));
  assert.equal(logger.isRecording(), false);
});

test("End ignores clicks and repeated End until the next Start", () => {
  const logger = createPathLogger(() => "#000000");

  logger.start();
  logger.addPoint(1, 2);
  logger.end();

  assert.equal(logger.addPoint(3, 4), "");
  assert.equal(logger.end(), "");
  logger.start();
  assert.equal(logger.addPoint(5, 6), "graphics.moveTo(5, 6);\n");
});

test("ending without points closes the path and allows a fresh Start", () => {
  const logger = createPathLogger(() => "#000000");
  const startText = 'graphics.fillStyle = "#000000";\ngraphics.beginPath();\n';

  assert.equal(logger.start(), startText);
  assert.equal(logger.end(), "graphics.closePath();\ngraphics.fill();\ngraphics.stroke();\n");
  assert.equal(logger.isRecording(), false);
  assert.equal(logger.start(), startText);
  assert.equal(logger.addPoint(3, 4), "graphics.moveTo(3, 4);\n");
});

test("repeated Start is ignored before and after the first point", () => {
  const logger = createPathLogger(() => "#000000");

  logger.start();
  assert.equal(logger.start(), "");
  assert.equal(logger.addPoint(1, 2), "graphics.moveTo(1, 2);\n");
  assert.equal(logger.start(), "");
  assert.equal(logger.addPoint(3, 4), "graphics.lineTo(3, 4);\n");
});

test("each Start uses the current color", () => {
  let color = "#123456";
  const logger = createPathLogger(() => color);

  assert.equal(logger.start(), 'graphics.fillStyle = "#123456";\ngraphics.beginPath();\n');
  color = "#abcdef";
  logger.end();
  assert.equal(logger.start(), 'graphics.fillStyle = "#abcdef";\ngraphics.beginPath();\n');
});
