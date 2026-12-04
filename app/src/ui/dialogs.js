import { connectBouncyButton } from "./bouncy-button.js";

/** #### Connects the page dialogs, and gives the setter that shows one
 * - Finds the `<dialog>` elements index.html holds, by their `data-page`
 *   attribute, and calls the handler with that attribute's value on a
 *   click of a dialog's button, which Enter and a tap also fire, once the
 *   button's bounce has played.
 * - Each dialog is non-modal, opened with `show()`, so Escape does not
 *   close it; it closes only when another page is shown.
 * - A dialog fades in, and fades out when replaced, its `data-state`
 *   being `showing` or `hiding`, and closes only once its animation has
 *   finished. A dialog fading out is inert.
 * @param handlers `onButton`, called with the dialog's `data-page` value.
 * @returns `showDialog`, which takes a `data-page` value, or `null` for
 *   none, opens that dialog, focusing its button, and closes the rest.
 */
export const connectDialogs = ({ onButton }) => {
  const dialogs = [...document.querySelectorAll("dialog[data-page]")];
  for (const dialog of dialogs) {
    connectBouncyButton(
      dialog.querySelector("button"),
      () => onButton(dialog.dataset.page),
      { waitsForAnimation: true },
    );
  }
  // The latest show or hide of each dialog, so an older hide can't end a
  // show.
  const changeNumbers = new Map(dialogs.map((dialog) => [dialog, 0]));

  const hide = (dialog) => {
    if (!dialog.open || dialog.dataset.state === "hiding") return;
    const number = changeNumbers.get(dialog) + 1;
    changeNumbers.set(dialog, number);
    dialog.inert = true;
    dialog.dataset.state = "hiding";
    // Reading the animations applies the new state's style first. None
    // running gives an empty list, which settles at once.
    Promise.allSettled(
      dialog.getAnimations().map((animation) => animation.finished),
    ).then(() => {
      if (number !== changeNumbers.get(dialog)) return; // a show took over
      dialog.close();
      dialog.inert = false;
      dialog.removeAttribute("data-state");
    });
  };

  const show = (dialog) => {
    changeNumbers.set(dialog, changeNumbers.get(dialog) + 1);
    if (dialog.open && dialog.dataset.state !== "hiding") return; // showing
    dialog.inert = false;
    if (!dialog.open) dialog.show();
    dialog.dataset.state = "showing";
    dialog.querySelector("button").focus();
  };

  return {
    showDialog: (pageKey) => {
      for (const dialog of dialogs) {
        if (dialog.dataset.page !== pageKey) hide(dialog);
        else show(dialog);
      }
    },
  };
};
