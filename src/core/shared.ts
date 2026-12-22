import { css } from 'lit';

/* Styles a component with its own controls starts from (ma-button, ma-field, ma-band, ma-history,
   ma-coachmark, ma-term, ma-rail): box sizing, the squircle (.sq) and the focus ring, read from the
   global tokens. Components that draw no control of their own do without. */
export const base = css`
  :host { box-sizing: border-box; }
  *, *::before, *::after { box-sizing: inherit; }
  /* squircle = you can act on this; softened rectangle where corner-shape is missing */
  .sq { border-radius: var(--ma-r3); corner-shape: squircle; }
  @supports not (corner-shape: squircle) { .sq { border-radius: var(--ma-r1); } }
  :focus-visible { outline: 2px solid var(--ma-focus); outline-offset: 3px; }
  /* selected text and placeholders as on the page (base.css): neither reaches into a shadow root */
  ::selection { background: var(--ma-selection-bg); color: var(--ma-selection-fg); }
  ::placeholder { color: var(--ma-placeholder); opacity: 1; }
`;
