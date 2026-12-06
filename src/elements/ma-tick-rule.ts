import { MaTickRule } from '../components/ma-tick-rule.js';
import { define } from '../core/define.js';

define('ma-tick-rule', MaTickRule);
export { MaTickRule };

declare global {
  interface HTMLElementTagNameMap {
    'ma-tick-rule': MaTickRule;
  }
}
