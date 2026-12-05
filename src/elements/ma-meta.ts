import { MaMeta } from '../components/ma-meta.js';
import { define } from '../core/define.js';

define('ma-meta', MaMeta);
export { MaMeta };

declare global {
  interface HTMLElementTagNameMap {
    'ma-meta': MaMeta;
  }
}
