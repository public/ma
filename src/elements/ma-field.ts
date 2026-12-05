import { MaField } from '../components/ma-field.js';
import { define } from '../core/define.js';

define('ma-field', MaField);
export { MaField };

declare global {
  interface HTMLElementTagNameMap {
    'ma-field': MaField;
  }
}
