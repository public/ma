import { MaStatus } from '../components/ma-status.js';
import { define } from '../core/define.js';

define('ma-status', MaStatus);
export { MaStatus };

declare global {
  interface HTMLElementTagNameMap {
    'ma-status': MaStatus;
  }
}
