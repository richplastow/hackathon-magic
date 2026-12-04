// Throwaway: shows how long a press is being held, in milliseconds, at the
// top left while it is held, and the frame rate at the top right, to try
// long-press and judge the frame rate in the room, while Show Debug is on.
// Remove by deleting this file and its import, call and setShown() call in
// src/main.js.
const STYLE =
  "position:fixed;top:0;z-index:20;padding:0.1em 0.4em;" +
  "background:#0009;color:#fff;font:bold 1.5rem/1.2 ui-monospace,monospace;" +
  "pointer-events:none;user-select:none;";

export const connectPressProbe = () => {
  const press = document.createElement("div");
  press.style.cssText = `${STYLE}left:0;display:none;`;
  const rate = document.createElement("div");
  rate.style.cssText = `${STYLE}right:0;display:none;`;
  rate.textContent = "0";
  document.body.append(press, rate);

  let isShown = false;
  let startMs = null;
  let frames = 0;
  let windowStartMs = performance.now();
  const tick = (nowMs) => {
    if (startMs !== null) {
      press.textContent = String(Math.round(nowMs - startMs));
    }
    frames += 1;
    const elapsedMs = nowMs - windowStartMs;
    if (elapsedMs >= 500) {
      rate.textContent = String(Math.round((frames * 1000) / elapsedMs));
      frames = 0;
      windowStartMs = nowMs;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const start = () => {
    startMs = performance.now();
    press.textContent = "0";
    press.style.display = isShown ? "block" : "none";
  };
  const stop = () => {
    startMs = null;
    press.style.display = "none";
  };
  document.addEventListener("pointerdown", start, { passive: true });
  document.addEventListener("pointerup", stop, { passive: true });
  document.addEventListener("pointercancel", stop, { passive: true });

  return {
    setShown: (shown) => {
      isShown = shown;
      rate.style.display = shown ? "block" : "none";
      if (!shown) press.style.display = "none";
    },
  };
};
