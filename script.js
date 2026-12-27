// script.js

function createPathLogger(colorProvider) {
  let state = "idle";
  let hasPoint = false;

  function isRecording() {
    return state === "recording";
  }

  return {
    start() {
      if (isRecording()) return "";
      const color = colorProvider();
      state = "recording";
      hasPoint = false;
      return `graphics.fillStyle = "${color}";\ngraphics.beginPath();\n`;
    },

    end() {
      if (!isRecording()) return "";
      state = "idle";
      return "graphics.closePath();\ngraphics.fill();\ngraphics.stroke();\n";
    },

    addPoint(x, y) {
      if (!isRecording()) return "";
      const command = hasPoint ? "lineTo" : "moveTo";
      hasPoint = true;
      return `graphics.${command}(${x}, ${y});\n`;
    },

    isRecording,
  };
}

/**
 * Converts a click position relative to the displayed canvas into
 * original-image coordinates, compensating for CSS scaling. The result is
 * clamped to the image bounds: a click on the right/bottom edge would
 * otherwise yield x === width / y === height, which is outside the image
 * (and outside getImageData's valid pixel range).
 */
function toOriginalCoords(displayX, displayY, rectWidth, rectHeight, canvasWidth, canvasHeight) {
  const x = Math.floor(displayX * (canvasWidth / rectWidth));
  const y = Math.floor(displayY * (canvasHeight / rectHeight));
  return {
    x: Math.min(Math.max(x, 0), canvasWidth - 1),
    y: Math.min(Math.max(y, 0), canvasHeight - 1),
  };
}

/**
 * Converts R, G, B color values to a HEX string format.
 * @param {number} r - Red value (0-255)
 * @param {number} g - Green value (0-255)
 * @param {number} b - Blue value (0-255)
 * @returns {string} - The color in #RRGGBB format.
 */
function rgbaToHex(r, g, b) {
  // Helper function to convert a single number to a 2-digit hex string
  const toHex = (c) => c.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Tracks whether an image is currently loaded and drawable. Before the
 * first image loads (or after a load fails) the canvas still has its
 * default 300x150 size, so clicks would log coordinates against a phantom
 * image and right-click color picking would silently read transparent
 * black. Handlers consult this gate and ignore input until an image is
 * actually on the canvas.
 */
function createImageGate() {
  let loaded = false;
  return {
    markLoaded() {
      loaded = true;
    },
    markUnloaded() {
      loaded = false;
    },
    isLoaded() {
      return loaded;
    },
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { createPathLogger, toOriginalCoords, rgbaToHex, createImageGate };
}

// Wait for the DOM to be fully loaded before running the script
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", initializePage);
}

function initializePage() {
  // === 1. DOM Element Selection ===
  // Get references to all necessary HTML elements
  const selectImageBtn = document.getElementById("selectImageBtn");
  const imageInput = document.getElementById("imageInput");
  const imageCanvas = document.getElementById("imageCanvas");
  const clickLogArea = document.getElementById("clickLogArea");
  const colorLogArea = document.getElementById("colorLogArea");
  const startLogButton = document.getElementById("startLogButton");
  const endLogButton = document.getElementById("endLogButton");

  // Get the 2D rendering context for the canvas
  const ctx = imageCanvas.getContext("2d");

  // Store the loaded image object
  const img = new Image();

  let currentColor = "#000000";
  const pathLogger = createPathLogger(() => currentColor);
  const imageGate = createImageGate();

  // === 2. Event Listeners ===

  /**
   * This triggers the hidden file input element.
   */
  selectImageBtn.addEventListener("click", () => {
    imageInput.click();
  });

  startLogButton.addEventListener("click", () => {
    appendPathLog(pathLogger.start());
  });

  endLogButton.addEventListener("click", () => {
    appendPathLog(pathLogger.end());
  });

  /**
   * This is triggered when the user chooses a file.
   */
  imageInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    // Clear the input so choosing the same file again still fires
    // 'change' (browsers suppress it when the value is unchanged),
    // e.g. retrying after a failed load.
    e.target.value = "";
    if (file) {
      // Until the new image loads, the canvas no longer matches the
      // incoming image; ignore clicks in the meantime.
      imageGate.markUnloaded();
      // Create a URL for the selected file
      const objectURL = URL.createObjectURL(file);
      // Set the image source. This will trigger the 'load' event (see below)
      img.src = objectURL;
    }
  });

  /**
   * This runs after img.src is set and the image data is loaded.
   * We draw the image onto the canvas here.
   */
  img.addEventListener("load", () => {
    // Set the canvas's *internal* dimensions
    // to match the *original* image's dimensions.
    imageCanvas.width = img.naturalWidth;
    imageCanvas.height = img.naturalHeight;

    // Draw the image onto the canvas, filling it
    ctx.drawImage(img, 0, 0);
    imageGate.markLoaded();

    // (Optional) Revoke the object URL to free up memory
    URL.revokeObjectURL(img.src);
  });

  /**
   * This runs when the selected file cannot be decoded as an image.
   * Without it the failure was silent and the stale canvas kept
   * accepting clicks as if the new image had loaded.
   */
  img.addEventListener("error", () => {
    imageGate.markUnloaded();
    URL.revokeObjectURL(img.src);
    alert("Failed to load the selected file as an image.");
  });

  /**
   * This calculates and logs the original image coordinates.
   */
  imageCanvas.addEventListener("click", (e) => {
    if (!imageGate.isLoaded()) return;
    // Get the (x, y) coordinates based on the original image size
    const { x, y } = getOriginalCoords(e);
    appendPathLog(pathLogger.addPoint(x, y));
  });

  /**
   * This prevents the default menu, gets the pixel color, and displays it.
   */
  imageCanvas.addEventListener("contextmenu", (e) => {
    // Prevent the default right-click context menu from appearing
    e.preventDefault();

    if (!imageGate.isLoaded()) return;

    // Get the (x, y) coordinates
    const { x, y } = getOriginalCoords(e);

    // Get the pixel data (RGBA) at the specified coordinate
    // getImageData(x, y, width, height)
    const pixelData = ctx.getImageData(x, y, 1, 1).data;

    // Convert the RGBA values to a HEX string
    const hexColor = rgbaToHex(pixelData[0], pixelData[1], pixelData[2]);
    currentColor = hexColor.toLowerCase();

    // Display the hex color in the colorLogArea
    colorLogArea.value = hexColor.toUpperCase();
  });

  // === 3. Helper Functions ===

  function appendPathLog(text) {
    if (!text) return;
    clickLogArea.value += text;
    clickLogArea.scrollTop = clickLogArea.scrollHeight;
  }

  /**
   * Calculates the original (x, y) coordinates on the image,
   * compensating for CSS scaling.
   * @param {MouseEvent} e - The mouse event.
   * @returns {{x: number, y: number}} - The original image coordinates.
   */
  function getOriginalCoords(e) {
    // Get the canvas's current size and position on the page
    const rect = imageCanvas.getBoundingClientRect();

    return toOriginalCoords(
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width,
      rect.height,
      imageCanvas.width,
      imageCanvas.height
    );
  }
}
