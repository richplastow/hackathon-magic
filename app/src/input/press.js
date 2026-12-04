/** #### Reports an element's presses and their releases
 * - A press is the primary pointer's primary button going down on the
 *   element, mouse, touch or pen alike. It captures the pointer, so the
 *   release is reported wherever the pointer has gone, off the window
 *   included, and however the press ends. Sits beside src/input/drag.js
 *   on the same element: both capture the same pointer, which the browser
 *   allows, and both are told of its loss.
 * - The release is reported once per press, on the first sign of it: the
 *   element's `pointerup`, `pointercancel` or `lostpointercapture`, or the
 *   window's `pointerup`, `pointercancel`, primary-button `mouseup`,
 *   last-finger `touchend` or `touchcancel`, or `blur`. A browser reports
 *   a release by the first three; the rest are belt and braces for an
 *   embedding web view, such as the studio's, which may deliver a touch's
 *   end late, or as a mouse's or a touch's own event, so a held press is
 *   never left held.
 * - Allocates nothing per event.
 * @param element The element whose presses to report.
 * @param handlers `onPress`, called with no arguments when a press starts,
 *   and `onRelease`, called with no arguments when it ends.
 */
export const connectPress = (element, { onPress, onRelease }) => {
  let isPressed = false;

  const release = () => {
    if (!isPressed) return;
    isPressed = false;
    onRelease();
  };
  const releaseIfPrimary = (event) => {
    if (event.isPrimary) release();
  };
  // The primary button's release, and the last finger's.
  const releaseIfMouse = (event) => {
    if (event.button === 0) release();
  };
  const releaseIfLastTouch = (event) => {
    if (event.touches.length === 0) release();
  };

  element.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    element.setPointerCapture(event.pointerId);
    isPressed = true;
    onPress();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    element.addEventListener(type, releaseIfPrimary);
  }
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, releaseIfPrimary);
  }
  window.addEventListener("mouseup", releaseIfMouse, { passive: true });
  for (const type of ["touchend", "touchcancel"]) {
    window.addEventListener(type, releaseIfLastTouch, { passive: true });
  }
  window.addEventListener("blur", release);
};
