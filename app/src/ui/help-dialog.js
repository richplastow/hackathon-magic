import { connectBouncyButton, setButtonDisabled } from "./bouncy-button.js";

/** #### Connects the Menu button and the Help and Settings modal
 * - Finds the `.help-dialog` element index.html holds, its dismiss button
 *   and the Menu button, `.menu-button`, which lies outside the controls so
 *   hiding them never hides it. Both buttons bounce and activate like
 *   every round button, and each has a tooltip, whose hint line shows only
 *   with a mouse.
 * - Opens the dialog modally with `showModal()`, so the page behind is
 *   inert and focus stays inside, starting on the dismiss button. The Menu
 *   button is disabled while the modal is open, and takes focus back once
 *   it has closed.
 * - Fades and scales in and out, its `data-state` being `showing` or
 *   `hiding`, and closes only once the animation has finished, as
 *   src/ui/dialogs.js does. The modal counts as closed from the moment a
 *   close starts, so the page resumes at once, and an open during a close
 *   cancels it.
 * - A click or tap on the scrim around it closes it, as the dismiss button
 *   does.
 * - Escape never closes it, since it hides and shows the controls: a
 *   `keydown` listener on `window`, in the capture phase, cancels the
 *   press while the modal is open, and so the browser's close request. The
 *   `cancel` event, which a browser may stop letting a page cancel when
 *   it repeats with no user activation between, is cancelled too, as a
 *   backstop. Neither stops propagation, so the controls still toggle.
 * - A change of a radio calls the handler for its setting, and `sync`
 *   checks the radios that match the app's state, whoever changed it.
 * - Throws at once if the page lacks the dialog or a button.
 * @param handlers `isTouch`, called with no arguments to tell whether the
 *   device is a touch screen; `onClose`, called as a close starts, and
 *   `onOpen`, called as an open ends, each with no arguments, to hide any
 *   tooltip shown before, which a top-layer dialog would stand above;
 *   `onControlsChange`, called with whether the controls should show;
 *   `onSchemeChange`, called with the colour scheme's mode, `"system"`,
 *   `"light"` or `"dark"`; `onTurntableChange`, called with whether the
 *   turntable should turn; and `tooltip`, from connectTooltip().
 * @returns `close`, which starts to close the modal; `isOpen`, giving
 *   whether it is open and not closing; `open`, which opens it; and
 *   `sync`, taking `controlsShown`, `schemeMode` and `turntableOn`, which
 *   checks the matching radios.
 */
export const connectHelpDialog = ({
  isTouch,
  onClose,
  onControlsChange,
  onOpen,
  onSchemeChange,
  onTurntableChange,
  tooltip,
}) => {
  const dialog = document.querySelector(".help-dialog");
  const menuButton = document.querySelector(".menu-button");
  const dismissButton = dialog?.querySelector(".help-dismiss");
  if (dialog === null || menuButton === null || dismissButton === null) {
    throw new Error("No help dialog: .help-dialog, .menu-button");
  }
  const radios = new Map(
    [...dialog.querySelectorAll('input[type="radio"]')].map((radio) => [
      `${radio.name}/${radio.value}`,
      radio,
    ]),
  );
  let isOpenNow = false; // open and not closing
  let changeNumber = 0; // the latest open or close; an older close can't end it

  const open = () => {
    if (isOpenNow) return;
    isOpenNow = true;
    ++changeNumber;
    setButtonDisabled(menuButton, true);
    dialog.inert = false;
    if (dialog.open) dismissButton.focus(); // an open during a close
    else dialog.showModal(); // focuses the dismiss button, `autofocus`
    dialog.dataset.state = "showing";
    // After showModal(), whose focus may have shown the dismiss button's
    // tooltip, beside the button while it still scales.
    onOpen();
  };

  const close = () => {
    if (!isOpenNow) return;
    isOpenNow = false;
    const number = ++changeNumber;
    dialog.inert = true;
    dialog.dataset.state = "hiding";
    onClose();
    // Reading the animations applies the new state's style first, and the
    // subtree holds the slower `::backdrop` scrim's. None running gives an
    // empty list, which settles at once.
    Promise.allSettled(
      dialog
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    ).then(() => {
      if (number !== changeNumber) return; // an open took over
      dialog.close();
      dialog.inert = false;
      dialog.removeAttribute("data-state");
      setButtonDisabled(menuButton, false);
      menuButton.focus();
    });
  };

  connectBouncyButton(menuButton, open, { waitsForAnimation: true });
  connectBouncyButton(dismissButton, close, { waitsForAnimation: true });
  tooltip.attach(
    menuButton,
    () => tooltipTextOf("Help and settings", "h", "open", isTouch()),
    { ignoresHiddenControls: true },
  );
  tooltip.attach(
    dismissButton,
    () => tooltipTextOf("Dismiss", "x", "close", isTouch()),
    { ignoresHiddenControls: true },
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && dialog.open) event.preventDefault();
    },
    { capture: true },
  );
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  // A click or tap on the scrim lands on the dialog itself, from outside
  // its box. One inside its padding, or a keyboard-made click, does not.
  dialog.addEventListener("click", ({ clientX, clientY, target }) => {
    if (target !== dialog) return;
    const { bottom, left, right, top } = dialog.getBoundingClientRect();
    const isOutside =
      clientX < left || clientX > right || clientY < top || clientY > bottom;
    if (isOutside) close();
  });
  dialog.addEventListener("change", ({ target }) => {
    switch (target.name) {
      case "controls":
        onControlsChange(target.value === "show");
        break;
      case "theme":
        onSchemeChange(target.value);
        break;
      case "turntable":
        onTurntableChange(target.value === "on");
        break;
    }
  });

  return {
    close,
    isOpen: () => isOpenNow,
    open,
    sync: ({ controlsShown, schemeMode, turntableOn }) => {
      radios.get(`controls/${controlsShown ? "show" : "hide"}`).checked = true;
      radios.get(`theme/${schemeMode}`).checked = true;
      radios.get(`turntable/${turntableOn ? "on" : "off"}`).checked = true;
    },
  };
};

/** Gives a button's tooltip text as lines of parts: its name, and, with a
 * mouse, a grey italic hint line naming the key, such as "Press [h] to
 * open". */
const tooltipTextOf = (name, key, verb, isTouch) =>
  isTouch
    ? [[name]]
    : [[name], [{ hint: ["Press ", { key }, ` to ${verb}`] }]];
