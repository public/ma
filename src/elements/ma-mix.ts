import { MaMix } from '../components/ma-mix.js';
import { define } from '../core/define.js';

define('ma-mix', MaMix);
export { MaMix };

declare global {
  interface HTMLElementTagNameMap {
    'ma-mix': MaMix;
  }
}
