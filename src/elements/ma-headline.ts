import { MaHeadline } from '../components/ma-headline.js';
import { define } from '../core/define.js';

define('ma-headline', MaHeadline);
export { MaHeadline };

declare global {
  interface HTMLElementTagNameMap {
    'ma-headline': MaHeadline;
  }
}
