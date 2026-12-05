import { MaButton } from '../components/ma-button.js';
import { define } from '../core/define.js';

define('ma-button', MaButton);
export { MaButton };

declare global {
  interface HTMLElementTagNameMap {
    'ma-button': MaButton;
  }
}
