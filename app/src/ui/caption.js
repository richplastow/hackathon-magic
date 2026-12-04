// How long a fade out may take before the box is hidden regardless, in
// milliseconds: well over the stylesheet's `--prompt-hide-duration`.
const HIDE_FALLBACK_MS = 1000;

/** #### Connects the caption, and gives the setter that shows a beat
 * - Finds the `.caption` element index.html holds, with its title, by its
 *   `data-caption-title` attribute, and its text, by `data-caption-text`.
 * - The setter writes to the DOM only when the script or the beat
 *   changes, so it is safe to call every frame.
 * - A caption box that is hidden fades in, and one that is shown fades out
 *   when there is no caption, its `data-state` being `showing` or
 *   `hiding`, and it leaves the layout only once its animation has
 *   finished. A box already showing just takes the new text, with no
 *   animation, whichever beat or script that is, so a jump to any caption
 *   needs no ordering.
 * - The hint, by `data-caption-hint`, is a line under the text that the
 *   page shows and hides by itself, with no animation, and that goes with
 *   the box.
 * - A fade out ends on its animation's `finished` promise, or after
 *   `HIDE_FALLBACK_MS` if that never settles, as an embedding web view
 *   might leave it, so the box always leaves.
 * - Throws at once if the page has no `.caption`.
 * @returns `setHintShown`, which takes whether the hint shows;
 *   `showCaption`, which takes a `caption`, as src/scene/scenes.js holds
 *   them, or `null` to hide the caption, and the index of the beat to
 *   show; and `state`, which gives the box's state for a debug panel:
 *   `hidden`, `showing`, fading in or shown, or `hiding`.
 */
export const connectCaption = () => {
  const caption = document.querySelector(".caption");
  if (caption === null) {
    throw new Error("No caption: .caption");
  }
  const title = caption.querySelector("[data-caption-title]");
  const text = caption.querySelector("[data-caption-text]");
  const hint = caption.querySelector("[data-caption-hint]");
  let shownScript = null;
  let shownIndex = -1;
  let changeNumber = 0; // the latest show or hide; an older hide can't end it

  // The box keeps its words while it fades out, so the fade shows them.
  const hide = () => {
    if (caption.hidden || caption.dataset.state === "hiding") return;
    const number = ++changeNumber;
    caption.dataset.state = "hiding";
    const end = () => {
      if (number !== changeNumber) return; // a show took over, or this ran
      changeNumber += 1;
      caption.hidden = true;
      caption.removeAttribute("data-state");
      title.textContent = "";
      text.textContent = "";
    };
    // Reading the animations applies the new state's style first. None
    // running gives an empty list, which settles at once.
    Promise.allSettled(
      caption.getAnimations().map((animation) => animation.finished),
    ).then(end);
    setTimeout(end, HIDE_FALLBACK_MS);
  };

  const show = () => {
    ++changeNumber;
    // Already showing: only the words change, with no animation.
    if (!caption.hidden && caption.dataset.state !== "hiding") return;
    caption.hidden = false;
    caption.dataset.state = "showing";
  };

  return {
    setHintShown: (shown) => {
      if (hint.hidden === !shown) return;
      hint.hidden = !shown;
    },
    showCaption: (script, beatIndex) => {
      if (script === shownScript && beatIndex === shownIndex) return;
      shownScript = script;
      shownIndex = beatIndex;
      if (script === null) {
        hide();
        return;
      }
      title.textContent = script.title;
      text.textContent = script.beats[beatIndex].text;
      show();
    },
    state: () => (caption.hidden ? "hidden" : caption.dataset.state),
  };
};
