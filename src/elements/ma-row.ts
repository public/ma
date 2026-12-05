import { MaRow } from '../components/ma-row.js';
import { define } from '../core/define.js';

define('ma-row', MaRow);
export { MaRow };

declare global {
  interface HTMLElementTagNameMap {
    'ma-row': MaRow;
  }
}
