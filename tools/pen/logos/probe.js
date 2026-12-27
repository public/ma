const H = { drawingLooseness: 0, drawingFluency: 0.42, drawingLift: 0, drawingBuildUp: 0 };
export const IDEAS = [
  {
    slug: "crossing-wet", title: "two inks crossing wet",
    settings: { ...H, nibWidth: 1.4, stub: 0, flex: 0.4, flow: 0.45, inkColor: "#00aabf", dryingTime: 13, sheen: 0.9, sheenColor: "#e0284a" },
    draw: ({ pen, use, line }) => {
      const b = { pen: "fountain-pen", nibWidth: 1.4, stub: 0, flex: 0.4, flow: 0.45, inkColor: "#7c1233", dryingTime: 13, sheen: 0.15 };
      return [line(-20, -10, 20, 10), line(-20, 10, 20, -10, { tool: b }), line(-20, 0, 20, 0, { tool: b })];
    },
  },
  {
    slug: "highlighter-over-ink", title: "highlighter over ink",
    settings: { ...H, pen: "rollerball", inkColor: "#17171c", nibWidth: 0.5, soaking: 1.6, flow: 0.4, sheen: 0, dyeSplit: 0, recedingAngle: 0, dryingTime: 4, absorbency: 0.17, paperColor: "#faf9f5" },
    draw: ({ write, line }) => {
      const hl = { pen: "highlighter", highlightColor: "#f3f768", highlightWidth: 6, fluorescence: 0.8, smearing: 0.5, pace: 0.6, pressureVariation: 0, dryingTime: 3.5 };
      return [...write("ink", { size: 6, y: -3 }), line(-14, 0, 14, 0.5, { tool: hl, isDrawing: false })];
    },
  },
  {
    slug: "emboss-low-light", title: "embossing tool, low light",
    settings: { ...H, pen: "embossing-tool", inkColor: "#d9d4c6", sheen: 0, recedingAngle: 0, nibWidth: 1.4, pressure: 0.8, pressureVariation: 0.3, lightElevation: 14, paperColor: "#f5f0e3", softness: 0.85 },
    draw: ({ arc, line, TAU }) => [arc(0, 0, 14, 0, TAU * 1.0), line(-8, -8, 8, 8)],
  },
  {
    slug: "white-gel-navy", title: "white gel on navy",
    settings: { ...H, pen: "gel", inkColor: "#f6f5f0", opacity: 0.9, strength: 1, sheen: 0, dyeSplit: 0, recedingAngle: 0, dryingTime: 8, soaking: 0.8, spreading: 0, nibWidth: 0.7, flow: 0.4,
      paperColor: "#1d2a44", absorbency: 0.1, feathering: 0, wicking: 0.04, pressing: 0.6, mottle: 0.75, fibres: 0.15 },
    draw: ({ write }) => write("gel", { size: 7 }),
  },
  {
    slug: "washi-feather", title: "washi feathering",
    settings: { ...H, inkColor: "#1c2536", strength: 1, sheen: 0, edgeDarkening: 0.05, nibWidth: 1.2, flow: 0.45,
      paperColor: "#e6dfd1", paperWeight: 45, absorbency: 0.6, feathering: 0.3, wicking: 0.12, whiskers: 0.45, tooth: 0.65, toothSize: 0.14, pressing: 0, mottle: 2.2, fibreLength: 3, fibreWidth: 20, fibreAlignment: 0.2, fibres: 1, strands: 0.8, scatter: 0.17 },
    draw: ({ arc, TAU }) => [arc(0, 0, 14, 1, 1 + TAU * 0.92)],
  },
  {
    slug: "shimmer", title: "violet, gold shimmer, sheen",
    settings: { ...H, inkColor: "#4b2a86", strength: 1.15, thickColor: "#8041be", sheen: 0.6, sheenColor: "#c79a3a", shimmer: 0.85, dryingTime: 10, nibWidth: 2.4, stub: 1, nibAngle: 40, flow: 0.5, paperColor: "#fbf8f1", lightElevation: 60 },
    draw: ({ pen }) => [pen("-14,-10 -4,10 6,-10 16,10")],
  },
];
