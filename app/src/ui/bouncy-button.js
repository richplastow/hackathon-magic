import { LONG_PRESS_MILLISECONDS, pressActivates } from "./button-rules.js";

// The buttons whose press cycle playPressCycle() is playing.
const cyclingButtons = new WeakSet();

/** Tells whether a button is disabled, by its `aria-disabled`. */
export const isButtonDisabled = (button) =>
  button.getAttribute("aria-disabled") === "true";

/** #### Greys or restores a button with `aria-disabled`
 * - A disabled button runs no hover or press animation, and drops any
 *   `data-hover` and `data-press` it holds, so enabling it later plays
 *   none. It stays focusable, so its tooltip can say why.
 * @param button The `<button>` element.
 * @param disabled Whether the button is disabled.
 */
export const setButtonDisabled = (button, disabled) => {
  button.setAttribute("aria-disabled", String(disabled));
  if (!disabled) return;
  delete button.dataset.hover;
  delete button.dataset.press;
};

/** #### Makes a button bounce on hover and press, and rules on its clicks
 * - Sets `data-hover` to `in` or `out` from a mouse or pen entering and
 *   leaving, and `data-press` to `down` or `up` from a pointer or the
 *   Enter key pressing and releasing, which the CSS keyframes read: a
 *   keyframe cannot run on leaving `:hover`. A touch never sets
 *   `data-hover`, so a tap leaves no stuck hover.
 * - A disabled button, by `aria-disabled`, runs no hover or press
 *   animation, and its CSS ignores any it holds.
 * - Is the button's only click listener: it ignores a click on a button
 *   whose `aria-disabled` is `"true"`, then rules on the rest. A click
 *   that follows a pointer press activates only as pressActivates() says;
 *   a click with no pointer press before it is a keyboard click, and
 *   always activates.
 * - A press that is not released over the button, or is cancelled, plays
 *   the release animation but never activates.
 * - With `waitsForAnimation`, an activation waits until the animations
 *   running on the face, the press and release it has just played, have
 *   finished, so what the button does never starts before its bounce is
 *   seen. A click that comes while one waits is ignored.
 * @param button The `<button>` element, holding one `.bouncy-face`.
 * @param onActivate Called with no arguments when the button activates.
 * @param options `waitsForAnimation`, whether an activation waits for the
 *   face's animations to finish; `false` by default.
 */
export const connectBouncyButton = (
  button,
  onActivate,
  { waitsForAnimation = false } = {},
) => {
  // The ruling on the pointer press just released over the button, which
  // the click that follows consumes; `null` when no pointer press is
  // waiting, so a click then is a keyboard click.
  let verdict = null;
  let isKeyPressed = false;
  let isWaiting = false; // an activation is waiting for the animations
  let pressStartMilliseconds = 0;

  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch" || isButtonDisabled(button)) return;
    button.dataset.hover = "in";
  });
  button.addEventListener("pointerleave", (event) => {
    // Only a hover that grew the button shrinks it.
    if (event.pointerType === "touch" || button.dataset.hover !== "in") return;
    button.dataset.hover = "out";
  });

  const release = (event) => {
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", release);
    if (!isButtonDisabled(button)) button.dataset.press = "up";
    if (event.type === "pointercancel") {
      verdict = null;
      return;
    }
    const rect = button.getBoundingClientRect();
    const isOverButton =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    const activates = pressActivates({
      heldMilliseconds: event.timeStamp - pressStartMilliseconds,
      isOverButton,
      longPressMilliseconds: LONG_PRESS_MILLISECONDS,
    });
    // A press released off the button gets no click, so it waits for none.
    verdict = isOverButton ? activates : null;
  };
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    verdict = null;
    pressStartMilliseconds = event.timeStamp;
    if (!isButtonDisabled(button)) button.dataset.press = "down";
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  });

  button.addEventListener("keydown", (event) => {
    // A key press is never waiting on a pointer's ruling, which a pointer
    // release off the click's target would otherwise leave behind.
    verdict = null;
    if (event.key !== "Enter" || event.repeat || isButtonDisabled(button)) {
      return;
    }
    isKeyPressed = true;
    button.dataset.press = "down";
  });
  const releaseKey = () => {
    if (!isKeyPressed) return;
    isKeyPressed = false;
    if (!isButtonDisabled(button)) button.dataset.press = "up";
  };
  button.addEventListener("keyup", (event) => {
    if (event.key === "Enter") releaseKey();
  });
  button.addEventListener("blur", releaseKey);

  button.addEventListener("click", async () => {
    const ruling = verdict;
    verdict = null;
    if (isButtonDisabled(button)) return;
    if (ruling === false) return;
    if (!waitsForAnimation) {
      onActivate();
      return;
    }
    if (isWaiting) return;
    isWaiting = true;
    await finishedAnimationsOf(button);
    isWaiting = false;
    onActivate();
  });
};

/** #### Plays a button's press and release, as a click or a tap does
 * - Used by a keyboard shortcut: it sets `data-press` to `down`, waits
 *   until the animations running on the button's face have finished, then
 *   sets it to `up`. A disabled button plays nothing, and a call while
 *   its cycle is playing does nothing, so a held key plays one cycle at
 *   a time. The button need not be visible.
 * - Never activates the button: the shortcut does what it means itself.
 * @param button The `<button>` element, holding one `.bouncy-face`.
 */
export const playPressCycle = async (button) => {
  if (cyclingButtons.has(button) || isButtonDisabled(button)) return;
  cyclingButtons.add(button);
  button.dataset.press = "down";
  await finishedAnimationsOf(button);
  // The shortcut may have disabled the button meanwhile.
  if (!isButtonDisabled(button)) button.dataset.press = "up";
  cyclingButtons.delete(button);
};

/** Gives a promise that settles once every animation and transition running
 * on a button's face, under reduced motion too, has finished or been
 * cancelled, and at once when none is running. Reading the animations
 * applies any pending style change first. */
const finishedAnimationsOf = (button) => {
  const face = button.querySelector(".bouncy-face");
  return Promise.allSettled(
    face.getAnimations().map((animation) => animation.finished),
  );
};
