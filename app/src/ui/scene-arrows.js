import {
  connectBouncyButton,
  isButtonDisabled,
  playPressCycle,
  setButtonDisabled,
} from "./bouncy-button.js";
import { tooltipTextOf } from "./button-rules.js";

/** #### Connects the Previous and Next arrow buttons
 * - Finds the buttons index.html holds in the container, by their
 *   `data-walk` attribute, `previous` or `next`, and calls the handler on
 *   each activation, which a tap, a mouse click and Enter all make.
 *   connectBouncyButton() ignores a click on a disabled arrow and rules on
 *   the rest.
 * - The handlers decide what each button does: Next goes to the next scene
 *   and Previous to the previous one.
 * - Each button has a tooltip, which says what it does now, and why a
 *   disabled arrow is disabled.
 * @param container The element holding the buttons, `.controls`.
 * @param handlers `onNext` and `onPrevious`, each called with no arguments
 *   on an activation of its button; `isLocked`, called with no arguments
 *   to tell whether the page is locked until a click anywhere, which a
 *   disabled arrow's tooltip then says; `isTouch`, called with no
 *   arguments to tell whether the device is a touch screen; and
 *   `tooltip`, from connectTooltip().
 * @returns `setNextDisabled` and `setPreviousDisabled`, each taking
 *   whether the page disables its button, which greys it with
 *   `aria-disabled` and keeps it in the tab order, so its tooltip can say
 *   why; and `pressNext` and `pressPrevious`, which dismiss a button's
 *   tooltip and play its press cycle for a keyboard shortcut.
 */
export const connectSceneArrows = (
  container,
  { isLocked, isTouch, onNext, onPrevious, tooltip },
) => {
  const next = container.querySelector('button[data-walk="next"]');
  const previous = container.querySelector('button[data-walk="previous"]');
  connectBouncyButton(next, onNext);
  connectBouncyButton(previous, onPrevious);
  const nextTooltip = tooltip.attach(next, () =>
    tooltipTextOf({
      isDisabled: isButtonDisabled(next),
      isLocked: isLocked(),
      isTouch: isTouch(),
      kind: "next",
    }),
  );
  const previousTooltip = tooltip.attach(previous, () =>
    tooltipTextOf({
      isDisabled: isButtonDisabled(previous),
      isLocked: isLocked(),
      isTouch: isTouch(),
      kind: "previous",
    }),
  );
  return {
    pressNext: () => {
      nextTooltip.dismiss();
      playPressCycle(next);
    },
    pressPrevious: () => {
      previousTooltip.dismiss();
      playPressCycle(previous);
    },
    setNextDisabled: (disabled) => {
      setButtonDisabled(next, disabled);
      nextTooltip.refresh();
    },
    setPreviousDisabled: (disabled) => {
      setButtonDisabled(previous, disabled);
      previousTooltip.refresh();
    },
  };
};
