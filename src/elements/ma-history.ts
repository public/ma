import { MaHistory } from '../components/ma-history.js';
import { define } from '../core/define.js';

define('ma-history', MaHistory);
export { MaHistory };

declare global {
  interface HTMLElementTagNameMap {
    'ma-history': MaHistory;
  }
}
