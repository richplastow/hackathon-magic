/**
 * @fileoverview
 * The button rules that need no DOM: when a pointer press activates a
 * button, and what a circular icon button's tooltip says, as plain data.
 */

/** How long a press may last, in milliseconds, before it is a long-press. */
export const LONG_PRESS_MILLISECONDS = 500;

/** #### Tells whether a pointer press activates its button
 * - A press activates only when released over the button, and held for
 *   less than the long-press time.
 * @param heldMilliseconds How long the press lasted, in milliseconds.
 * @param isOverButton Whether the press was released over the button.
 * @param longPressMilliseconds The long-press time, in milliseconds.
 * @returns Whether the press activates the button.
 */
export const pressActivates = ({
  heldMilliseconds,
  isOverButton,
  longPressMilliseconds,
}) => isOverButton && heldMilliseconds < longPressMilliseconds;

// The arrow key caps' glyphs. Each has an emoji form too, so U+FE0E, the
// text variation selector, follows to make it render as text.
const TEXT_VARIATION_SELECTOR = "\uFE0E";
// Leftwards black arrow.
const LEFT_KEY_CAP = `\u2B05${TEXT_VARIATION_SELECTOR}`;
// Black rightwards arrow.
const RIGHT_KEY_CAP = `\u27A1${TEXT_VARIATION_SELECTOR}`;

/** #### Gives the tooltip text of one of the two circular icon buttons
 * - The text says what the button does now: "Next scene" or "Previous
 *   scene". A device with a mouse gets the arrow's key in a hint on a
 *   second line.
 * - A disabled button says why in one plain line: "No next scene: this is
 *   the end" or "No previous scene: this is the start", or, while the
 *   page is locked until a click anywhere, "Click anywhere to play", or
 *   "Tap anywhere to play" on a touch screen.
 * - The text is plain data, for renderRichText() to turn into DOM nodes:
 *   an array of lines, each an array of parts. A part is a string, a key
 *   cap `{ key }`, or a hint `{ hint: [...] }` of strings and key caps,
 *   which draws grey and italic.
 * - Throws on a `kind` it does not know.
 * @param isDisabled Whether the button is disabled.
 * @param isLocked Whether the page is locked until a click anywhere, which
 *   is why a disabled button is disabled.
 * @param isTouch Whether the device is a touch screen, which shows no key
 *   hint.
 * @param kind `"next"` or `"previous"`.
 * @returns The tooltip's lines of parts.
 */
export const tooltipTextOf = ({ isDisabled, isLocked, isTouch, kind }) => {
  if (isDisabled && isLocked) {
    return [[isTouch ? "Tap anywhere to play" : "Click anywhere to play"]];
  }
  switch (kind) {
    case "next":
      if (isDisabled) return [["No next scene: this is the end"]];
      return withKeyHint("Next scene", "right", RIGHT_KEY_CAP, isTouch);
    case "previous":
      if (isDisabled) return [["No previous scene: this is the start"]];
      return withKeyHint("Previous scene", "left", LEFT_KEY_CAP, isTouch);
    default:
      throw new Error(`No tooltip text for the button kind: ${kind}`);
  }
};

/** Gives a line of text and, unless the device is a touch screen, a second
 * line holding a grey italic hint such as "left arrow key [⬅]", with the
 * key's direction and the glyph on its cap. */
const withKeyHint = (text, direction, glyph, isTouch) => {
  const lines = [[text]];
  if (!isTouch) {
    lines.push([{ hint: [`${direction} arrow key `, { key: glyph }] }]);
  }
  return lines;
};
