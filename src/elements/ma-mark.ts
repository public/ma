import { MaMark } from '../components/ma-mark.js';
import { define } from '../core/define.js';

define('ma-mark', MaMark);
export { MaMark };

declare global {
  interface HTMLElementTagNameMap {
    'ma-mark': MaMark;
  }
}
