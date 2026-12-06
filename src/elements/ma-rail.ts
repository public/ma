import { MaRail } from '../components/ma-rail.js';
import { define } from '../core/define.js';

define('ma-rail', MaRail);
export { MaRail };
export type { MaRailMark, MaRailKind, MaRailJumpDetail, MaRailViewDetail } from '../components/ma-rail.js';

declare global {
  interface HTMLElementTagNameMap {
    'ma-rail': MaRail;
  }
}
