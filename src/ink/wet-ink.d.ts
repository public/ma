/* Wet Ink (the wet-ink package) is plain JavaScript with no types of its own: what ma uses of it. */
declare module 'wet-ink/svg' {
  /** Wet Ink's light ink renderer; ma's InkLite describes what it answers. */
  export function inkLite(options?: { output?: 'canvas' | 'svg'; still?: string[]; images?: 'blob' | 'data' }): unknown;
}
