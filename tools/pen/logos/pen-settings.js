// The designs here and the saved specs (specs/) give their pen settings as Wet Ink 6f467c1, which they were
// drawn with, read them. This is the one place they are turned into what Wet Ink reads now; driver.js applies
// it to everything it hands the playground, so the marks keep the nibs they were drawn with.
import { HIGHLIGHTER_TIP } from "../src/simulation/felt-nib.js";

/** `s` is a pen's whole settings: the mark's, with the path's own tool over them. */
export function forPen(s) {
  // A gel pen now presses the paper as hard as `impression` says, and at the default the red under a cricket
  // ball's seam showed through it. 0 came closest to the pictures 6f467c1 drew (it pressed a little, so it is not
  // the same thing; 0.25 was no closer, 0.5 was further). Rollerballs keep the default: 0 was closer on one mark
  // and further on another. Always said, so that no path takes its mark's gel value.
  const impression = s.impression ?? (s.pen === "gel" ? 0 : 1); // 1 is what Wet Ink reads when unsaid
  // A highlighter's chisel was fixed, highlightWidth wide; it is now a felt nib with these settings.
  if (s.pen === "highlighter") {
    return { ...s, impression, ...HIGHLIGHTER_TIP, corners: 0, nibWidth: s.highlightWidth ?? 5, fluorescence: s.fluorescence ?? 0.8 };
  }
  // The edge angle was anticlockwise from horizontal (40 if unsaid); it is now measured from upright, the other
  // way round. Only a highlighter's ink glowed.
  return { ...s, impression, nibAngle: 90 - (s.nibAngle ?? 40), fluorescence: 0 };
}
