/**
 * @fileoverview
 * The window's keyboard shortcuts: which press means what, and the listener
 * that calls a handler for each.
 */

// The shortcuts that change scene, which the paused app ignores, and which
// are left uncancelled while the help modal is open.
const PAUSED_SHORTCUTS = new Set(["left", "right"]);

/** #### Takes the window's shortcuts: Left, Right, Space and four more
 * - Listens on `window` in the capture phase and cancels each press it
 *   handles, so the keys work whatever has focus, a focused button is never
 *   also pressed, and nothing else in the page sees them.
 * - What a press means is shortcutOf()'s: Left and Right, Space, ‘t’ for
 *   the colour scheme cycle, ‘h’ or ‘?’ for help and ‘x’ to dismiss it.
 *   Any press with Alt, Ctrl or Cmd held is left alone, so the browser's
 *   own shortcuts, such as Alt-Left and Cmd-Left for back, keep working.
 * - Key repeat is allowed for the arrows: each repeat calls its handler
 *   again. A held Space, ‘t’, ‘h’ or ‘x’ is cancelled but calls nothing
 *   after its first press, so holding one never cycles the scheme again
 *   and again.
 * - While the help modal is open, the arrows call nothing and are not
 *   cancelled, since the app is paused, so a focused radio steps with the
 *   arrow keys as the browser means. Space, ‘t’, ‘h’ and ‘x’ are handled as
 *   ever.
 * @param handlers `isModalOpen`, called with no arguments to tell whether
 *   the help modal is open; and `onDismiss`, `onHelp`, `onLeft`,
 *   `onRight`, `onSchemeCycle` and `onSpace`, each called with no
 *   arguments on a press of its key.
 */
export const connectKeys = ({
  isModalOpen,
  onDismiss,
  onHelp,
  onLeft,
  onRight,
  onSchemeCycle,
  onSpace,
}) => {
  window.addEventListener(
    "keydown",
    (event) => {
      const shortcut = shortcutOf(event);
      if (isModalOpen() && PAUSED_SHORTCUTS.has(shortcut)) return;
      switch (shortcut) {
        case "dismiss":
          if (!event.repeat) onDismiss();
          break;
        case "help":
          if (!event.repeat) onHelp();
          break;
        case "left":
          onLeft();
          break;
        case "right":
          onRight();
          break;
        case "scheme-cycle":
          if (!event.repeat) onSchemeCycle();
          break;
        case "space":
          if (!event.repeat) onSpace();
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
};

/** #### Names the shortcut a key press makes, or `null` to leave it alone
 * - Keys with no Alt, Ctrl or Cmd held: `"left"` and `"right"` for the
 *   arrows, `"space"` for Space, `"scheme-cycle"` for ‘t’ or ‘T’, `"help"`
 *   for ‘h’, ‘H’ or ‘?’, and `"dismiss"` for ‘x’ or ‘X’. Shift does not
 *   change them, as ‘?’ needs it on most layouts, and Shift + Left is Left.
 * - Any press with Alt, Ctrl or Cmd held, Cmd + Left and Ctrl + Left
 *   included, is `null`: Chrome on macOS takes Cmd + Left for Back, and a
 *   page cannot cancel that reliably.
 * - Pure: reads only its argument, so Node can run it.
 * @param event A key event's `altKey`, `ctrlKey`, `key` and `metaKey`.
 * @returns `"dismiss"`, `"help"`, `"left"`, `"right"`, `"scheme-cycle"` or
 *   `"space"`, or `null`.
 */
export const shortcutOf = (event) => {
  const { altKey, ctrlKey, key, metaKey } = event;
  if (altKey || ctrlKey || metaKey) return null;
  switch (key) {
    case " ":
      return "space";
    case "?":
    case "H":
    case "h":
      return "help";
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
      return "right";
    case "T":
    case "t":
      return "scheme-cycle";
    case "X":
    case "x":
      return "dismiss";
    default:
      return null;
  }
};
