import { MaTerm } from '../components/ma-term.js';
import { define } from '../core/define.js';

define('ma-term', MaTerm);
export { MaTerm };

declare global {
  interface HTMLElementTagNameMap {
    'ma-term': MaTerm;
  }
}
