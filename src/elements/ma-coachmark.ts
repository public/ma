import { MaCoachmark } from '../components/ma-coachmark.js';
import { define } from '../core/define.js';

define('ma-coachmark', MaCoachmark);
export { MaCoachmark };

declare global {
  interface HTMLElementTagNameMap {
    'ma-coachmark': MaCoachmark;
  }
}
