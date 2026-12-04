/**
 * @fileoverview
 * Draws a tooltip's text, as plain data, into DOM nodes with no HTML string.
 */

// The icons `{ icon }` names: each is a `<symbol>` in index.html, which the
// button of the same icon also draws, so the two are the same drawing; and
// the name a screen reader gives it.
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const ICONS = {
  "previous-track": { label: "Go back", symbolId: "previous-track-icon" },
};

/** #### Turns a tooltip's lines of parts into DOM nodes
 * - Takes the plain data tooltipTextOf() gives: an array of lines, each an
 *   array of parts. A string is plain text, `{ key }` is a key cap, a
 *   `<kbd class="key-cap">` whose `data-key` is its text, for CSS to tell
 *   one key from another, and `{ hint: [...] }` is a grey italic
 *   `<span class="hint">` holding strings and key caps. `{ icon }` is a
 *   `<span class="inline-button">`, a small circle holding a copy of the
 *   named button's icon, drawn from the same `<symbol>`.
 * - Builds nodes with `createElement()` and `textContent`, never HTML from
 *   a string, so no text is ever parsed as markup.
 * @param lines An array of lines, each an array of parts.
 * @returns An array of `<div>` elements, one per line.
 */
export const renderRichText = (lines) =>
  lines.map((line) => {
    const div = document.createElement("div");
    div.append(...nodesOf(line));
    return div;
  });

/** Gives the nodes for an array of parts: a text node for a string, a
 * `<kbd>` for a key cap, a `<span>` for an icon, and a `<span>` for a hint,
 * whose own parts it renders the same way. */
const nodesOf = (parts) =>
  parts.map((part) => {
    if (typeof part === "string") return document.createTextNode(part);
    if ("key" in part) {
      const kbd = document.createElement("kbd");
      kbd.className = "key-cap";
      kbd.textContent = part.key;
      kbd.dataset.key = part.key;
      return kbd;
    }
    if ("icon" in part) return iconNodeOf(ICONS[part.icon]);
    const span = document.createElement("span");
    span.className = "hint";
    span.append(...nodesOf(part.hint));
    return span;
  });

/** Gives a small circle holding a use of an icon's `<symbol>`. */
const iconNodeOf = ({ label, symbolId }) => {
  const span = document.createElement("span");
  span.className = "inline-button";
  span.setAttribute("role", "img");
  span.setAttribute("aria-label", label);
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NAMESPACE, "use");
  use.setAttribute("href", `#${symbolId}`);
  svg.append(use);
  span.append(svg);
  return span;
};
