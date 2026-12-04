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
 * - Throws at once if the page has no `.caption`.
 * @returns `showCaption`, which takes a `caption`, as src/scene/scenes.js
 *   holds them, or `null` to hide the caption, and the index of the beat
 *   to show.
 */
export const connectCaption = () => {
  const caption = document.querySelector(".caption");
  if (caption === null) {
    throw new Error("No caption: .caption");
  }
  const title = caption.querySelector("[data-caption-title]");
  const text = caption.querySelector("[data-caption-text]");
  let shownScript = null;
  let shownIndex = -1;
  let changeNumber = 0; // the latest show or hide; an older hide can't end it

  // The box keeps its words while it fades out, so the fade shows them.
  const hide = () => {
    if (caption.hidden || caption.dataset.state === "hiding") return;
    const number = ++changeNumber;
    caption.dataset.state = "hiding";
    // Reading the animations applies the new state's style first. None
    // running gives an empty list, which settles at once.
    Promise.allSettled(
      caption.getAnimations().map((animation) => animation.finished),
    ).then(() => {
      if (number !== changeNumber) return; // a show took over
      caption.hidden = true;
      caption.removeAttribute("data-state");
      title.textContent = "";
      text.textContent = "";
    });
  };

  const show = () => {
    ++changeNumber;
    // Already showing: only the words change, with no animation.
    if (!caption.hidden && caption.dataset.state !== "hiding") return;
    caption.hidden = false;
    caption.dataset.state = "showing";
  };

  return {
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
  };
};
