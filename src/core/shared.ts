import { css } from 'lit';

/* Styles every ma component starts from: shadow-side helpers that read the global tokens. */
export const base = css`
  :host { box-sizing: border-box; }
  *, *::before, *::after { box-sizing: inherit; }
  /* squircle = you can act on this; softened rectangle where corner-shape is missing */
  .sq { border-radius: var(--ma-r3); corner-shape: squircle; }
  @supports not (corner-shape: squircle) { .sq { border-radius: var(--ma-r1); } }
  :focus-visible { outline: 2px solid var(--ma-focus); outline-offset: 3px; }
`;
