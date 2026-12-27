export const IDEAS = [
  {
    slug: "ring-word", title: "smoke", zoom: 1.8,
    settings: { nibWidth: 1.6, stub: 1, nibAngle: 35, flex: 0.1, inkColor: "#7c1233", drawingLooseness: 0.05 },
    draw: ({ arc, write, TAU }) => [arc(0, 8, 18, 0.3, 0.3 + TAU * 1.02), ...write("wicket", { y: -22, size: 6 })],
  },
];
