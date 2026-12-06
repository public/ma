import { MaBand } from '../components/ma-band.js';
import { define } from '../core/define.js';

define('ma-band', MaBand);
export { MaBand };

declare global {
  interface HTMLElementTagNameMap {
    'ma-band': MaBand;
  }
}
