import { MaRow } from '../components/ma-row.js';
import { define } from '../core/define.js';
/* the row's shadow root draws these two */
import './ma-status.js';
import './ma-moire.js';

define('ma-row', MaRow);
export { MaRow };

declare global {
  interface HTMLElementTagNameMap {
    'ma-row': MaRow;
  }
}
