import { MaMoire } from '../components/ma-moire.js';
import { define } from '../core/define.js';

define('ma-moire', MaMoire);
export { MaMoire };

declare global {
  interface HTMLElementTagNameMap {
    'ma-moire': MaMoire;
  }
}
