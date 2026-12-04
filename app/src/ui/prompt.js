/** #### Connects the page's prompt, and gives the setter that shows one
 * - Finds the `.prompt` element index.html holds, and its parts by their
 *   `data-prompt` attribute, which names the kinds each part shows for,
 *   space-separated.
 * - A prompt fades in and a replaced one fades out, each part's `data-state`
 *   being `showing` or `hiding`; a part leaves the layout only once its
 *   animation has finished.
 * - The setter writes to the DOM only when the prompt changes, so it is
 *   safe to call every frame.
 * - Throws at once if the page has no `.prompt`.
 * @returns `showPrompt`, which takes `"next"`, or `null` for none.
 */
export const connectPrompt = () => {
  const prompt = document.querySelector(".prompt");
  if (prompt === null) {
    throw new Error("No prompt: .prompt");
  }
  const parts = [...prompt.querySelectorAll("[data-prompt]")];
  let shownKind = null;
  // The latest show or hide of each part, so an older hide can't end a show.
  const changeNumbers = new Map(parts.map((part) => [part, 0]));

  const show = (part) => {
    changeNumbers.set(part, changeNumbers.get(part) + 1);
    if (!part.hidden && part.dataset.state !== "hiding") return; // showing
    part.hidden = false;
    part.dataset.state = "showing";
    part.style.removeProperty("inline-size");
  };

  const hide = (part) => {
    if (part.hidden || part.dataset.state === "hiding") return;
    const number = changeNumbers.get(part) + 1;
    changeNumbers.set(part, number);
    // Out of the flow, the part would shrink to its longest word, so it
    // keeps the width it has now. The computed width is the exact, unscaled
    // one the box-sizing in use reads back, so no line of text rewraps.
    part.style.inlineSize = getComputedStyle(part).inlineSize;
    part.dataset.state = "hiding";
    // Reading the animations applies the new state's style first. None
    // running gives an empty list, which settles at once.
    Promise.allSettled(
      part.getAnimations().map((animation) => animation.finished),
    ).then(() => {
      if (number !== changeNumbers.get(part)) return; // a show took over
      part.hidden = true;
      part.removeAttribute("data-state");
      part.style.removeProperty("inline-size");
    });
  };
  return {
    showPrompt: (kind) => {
      if (kind === shownKind) return;
      shownKind = kind;
      for (const part of parts) {
        if (part.dataset.prompt.split(" ").includes(kind)) show(part);
        else hide(part);
      }
    },
  };
};
