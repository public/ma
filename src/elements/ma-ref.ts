import { MaRef, MaNote } from '../components/ma-ref.js';
import { define } from '../core/define.js';

define('ma-ref', MaRef);
define('ma-note', MaNote);
export { MaRef, MaNote };

declare global {
  interface HTMLElementTagNameMap {
    'ma-ref': MaRef;
    'ma-note': MaNote;
  }
}
