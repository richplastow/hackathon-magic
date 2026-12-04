/** #### Hides and shows the controls, so the scene can show alone
 * - Toggles a `data-hidden` attribute on the `.controls` element, which
 *   the CSS fades out and back in, and which the pointer passes through
 *   while hidden. The hidden controls stay within keyboard reach, and the
 *   arrow keys still change scene.
 * - Escape toggles them, and ignores a held key's repeats, so holding
 *   Escape toggles once. The Help and Settings modal sets them through
 *   `setControlsShown` too, so both share the one attribute as their
 *   source of truth.
 * - Throws at once if the page has no `.controls`.
 * - Ported from pureland-simulator's `docs/src/ui/controls-toggle.js`,
 *   without its moving of focus or its `onEscape` hook.
 * @param handlers `onChange`, called with whether the controls show, after
 *   each press of Escape that toggles them, but not after a call to
 *   `setControlsShown`.
 * @returns `areControlsShown`, giving whether the controls show, and
 *   `setControlsShown`, taking whether they should.
 */
export const connectControlsToggle = ({ onChange }) => {
  const controls = document.querySelector(".controls");
  if (controls === null) {
    throw new Error("No controls: .controls");
  }
  const areControlsShown = () => !controls.hasAttribute("data-hidden");
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat) return;
    controls.toggleAttribute("data-hidden");
    onChange(areControlsShown());
  });
  return {
    areControlsShown,
    setControlsShown: (shown) => {
      controls.toggleAttribute("data-hidden", !shown);
    },
  };
};
