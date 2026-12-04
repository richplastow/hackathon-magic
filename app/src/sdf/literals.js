/**
 * @fileoverview
 * Helpers that write numbers into GLSL source.
 */

/** #### Writes a number as a GLSL float literal, with a decimal point
 * - Rounds to six significant figures, so a float's noise stays out of the
 *   shader source.
 * @param value The number to write.
 * @returns The literal, such as `"0.5"`, `"3.0"` or `"1e-7"`.
 */
export const toGlslFloat = (value) => {
  const text = String(Number(value.toPrecision(6)));
  return text.includes(".") || text.includes("e") ? text : `${text}.0`;
};
