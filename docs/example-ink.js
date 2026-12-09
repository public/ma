/* An example ink renderer, for ma's own docs, site and Storybook only: ma ships no renderer and
   draws no ink, so an app installs its own (see docs/reference/core.md, ink-renderer). This one
   draws ma's centreline up to the frame's time with a solid round brush, in the colour it is given,
   each segment as wide as its pressure says. In forced colours a band behind text would hide the
   text in the one system colour, so it draws the band as a thin line under it instead. */
export const solidBrush = {
  frame(mark, { t, context: c, canvas }) {
    c.strokeStyle = mark.colour; c.lineCap = 'round';
    const under = mark.forcedColors && mark.kind === 'band';
    for (const s of mark.strokes) for (let i = 1; i < s.points.length && s.points[i].t <= t - s.start; i++) {
      const a = s.points[i - 1], b = s.points[i], y = under ? s.box.y + s.box.height : 0;
      c.lineWidth = under ? 1.5 : s.min + (s.width - s.min) * b.p;
      c.beginPath(); c.moveTo(a.x, under ? y : a.y); c.lineTo(b.x, under ? y : b.y); c.stroke();
    }
    return canvas;
  },
};
