import { html } from 'lit';
import type { TemplateResult } from 'lit';
import { Toast as ToastController } from '../../src/core/toast.js';

export default { title: 'Parts' };
const frame = (body: TemplateResult) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / -2">${body}</div></main>`;

/** Chips show a state by shape as well as colour: a circle for passed, an arc for running, an empty ring for waiting, a triangle for a problem that needs attention. The shapes are drawn in CSS; no script is needed. */
export const Chips = () => frame(html`
  <div class="ma-meta-line">
    <span class="ma-chip" data-shape="circle">Passed</span>
    <span class="ma-chip" data-tone="live" data-shape="arc">Running</span>
    <span class="ma-chip" data-shape="ring">Waiting</span>
    <span class="ma-chip" data-tone="problem" data-shape="triangle">Needs attention</span>
  </div>`);

/** A card is a ruled section of the page, not a floating box; the second is a problem, so it is tinted. */
export const Card = () => frame(html`
  <article class="ma-card">
    <div class="ma-meta-line"><span class="ma-chip" data-shape="circle">Passed</span><span>main</span><span>4 min ago</span></div>
    <h3>Run 4812 on main</h3>
    <p class="ma-quote">Bump the lockfile and rerun the rhythm tests</p>
    <dl class="ma-facts">
      <dt>Commit</dt><dd class="ma-exact">4e1d0c3b2a19</dd>
      <dt>Took</dt><dd>3 min 12 s, on ci-vm-2</dd>
      <dt>Started by</dt><dd>a push to main</dd>
    </dl>
    <div class="actions" style="display: flex; flex-wrap: wrap; gap: var(--ma-h) var(--ma-r2)"><button>Rerun</button><button class="ma-quiet">Download logs</button></div>
    <details class="ma-details"><summary>Details</summary><p class="ma-meta-line">run 4812 · image ci-base:2026.11</p></details>
  </article>
  <article class="ma-card" data-tone="problem">
    <div class="ma-meta-line"><span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span><span>fix/rhythm</span><span>12 min ago</span></div>
    <h3>Run 4811 on fix/rhythm</h3>
    <p class="ma-quote">Fix the baseline drift in the stats tiles</p>
  </article>`);

/** Facts: label and value lines; values in the interface voice, an exact one in the machine's. Long values wrap. */
export const Facts = () => frame(html`
  <dl class="ma-facts">
    <dt>Branch</dt><dd>feature/a-rather-long-branch-name-for-checking-how-values-wrap-on-a-phone</dd>
    <dt>Commit</dt><dd class="ma-exact">4e1d0c3b2a19f8e7d6c5b4a39281706f5e4d3c2b</dd>
    <dt>Took</dt><dd>3 min 12 s</dd>
  </dl>`);

/** Wrapped facts in pairs: one column unless the app sets --ma-facts-columns: 2 where it has room (here its own 56rem media query, where each value still has 264px), tight wrapped lines inside a pair and a clear gap between pairs. A mixed value keeps the value's voice: a machine id in code.ma-id inside a plain dd, and a problem chip with ma-in-text, tone and shape. */
export const CompactFacts = () => frame(html`
  <style>.wide-facts { --ma-facts-columns: 1; } @media (min-width: 56rem) { .wide-facts { --ma-facts-columns: 2; } }</style>
  <article class="ma-card">
    <div class="ma-meta-line"><span class="ma-chip" data-shape="arc">Running</span><span>feature/a-long-branch-name-that-wraps-on-a-phone-and-keeps-going</span><span>4 min ago</span></div>
    <h3>Run 4812 on a long branch</h3>
    <p class="ma-quote">Bump the lockfile and rerun the rhythm tests</p>
    <dl class="ma-facts wide-facts">
      <div><dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs a runner</span> while the queue stays busy for a few more minutes</dd></div>
      <div><dt>Branch</dt><dd>feature/a-rather-long-branch-name-for-checking-how-values-wrap-on-a-phone</dd></div>
      <div><dt>Commit</dt><dd><code class="ma-id">9f2c41ab4e1d0c3b2a19</code></dd></div>
      <div><dt>Image</dt><dd class="ma-exact">ci-base:2026.11</dd></div>
      <div><dt>Took</dt><dd>3 min 12 s, on ci-vm-2</dd></div>
      <div><dt>Started by</dt><dd>a push to main</dd></div>
      <div><dt>Logs kept</dt><dd>30 days</dd></div>
      <div><dt>Artifacts</dt><dd>4 files, 18 MB</dd></div>
    </dl>
    <div class="actions" style="display: flex; flex-wrap: wrap; gap: var(--ma-h) var(--ma-r2)"><button>Rerun</button><button class="ma-quiet">Download logs</button></div>
  </article>`);

/** A list of five records: names and facts wrap tight inside a row, with a clear gap before the next row; one-line rows keep their height and actions stay a control tall. */
export const List = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">
  <section class="ma-sub" style="grid-column: 2 / -2">
    <header class="ma-section-head"><h2>Builds</h2><span class="ma-n">5</span></header>
    <ul class="ma-list">
      <li><span class="ma-list-id">b-7k2q</span><span class="ma-list-name">Nightly build on main</span>
        <span class="ma-list-end"><span class="ma-chip" data-tone="live" data-shape="arc">Running</span></span>
        <span class="ma-list-sub"><span>scheduled</span><span>6 min</span><span>2 CPUs · 4 GB</span></span></li>
      <li data-tone="problem"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate, waiting for someone to approve publishing it to the package registry</span>
        <span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs attention</span></span>
        <span class="ma-list-sub"><span>manual</span><span>12 min</span><span>54 of 300 steps</span></span>
        <span class="ma-row-actions"><button>Open</button><button>Stop</button></span></li>
      <li><span class="ma-list-id">k-41aa</span><span class="ma-list-name">Read-only key for the dashboard</span>
        <span class="ma-list-end"><span>ends in 6 days</span></span>
        <span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
      <li><span class="ma-list-id">k-03fe</span><span class="ma-list-name">Publishing key for releases</span>
        <span class="ma-list-end"><span>ends in 20 hours</span></span>
        <span class="ma-list-sub"><span>created by a long automation name that wraps around the line and keeps going</span><span>20 hours</span></span>
        <span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
      <li><span class="ma-list-id">b-2b0c</span><span class="ma-list-name">Docs site</span>
        <span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span>
        <span class="ma-list-sub"><span>on push</span><span>3 days ago</span></span></li>
    </ul>
  </section>
</main>`;

const collections = ['Shared workspace', 'Reading room', 'Winter garden', 'Design library', 'Studio notes', 'Travel plans', 'Family recipes', 'Reading list'];
const collectionRow = (name: string, i: number) => html`<li><span class="ma-list-name">${name}</span><span class="ma-list-end">${i + 1} ${i === 0 ? 'item' : 'items'}</span><span class="ma-list-sub">Updated recently</span></li>`;

/** A list without id or marker columns, with the first five visible and three more in a native disclosure. */
export const ListWithoutId = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><section class="ma-sub">
  <header class="ma-section-head"><h2>Collections</h2><span class="ma-n">8</span></header>
  <ul class="ma-list" data-no-id>
    ${collections.slice(0, 5).map(collectionRow)}
    <li class="ma-list-more"><details><summary>3 more</summary><ul class="ma-list">${collections.slice(5).map((name, i) => collectionRow(name, i + 5))}</ul></details></li>
  </ul>
</section></main>`;

/** For a longer list, a link to its own page instead of an in-place disclosure. */
export const ListMoreLink = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><section class="ma-sub">
  <header class="ma-section-head"><h2>Collections</h2><span class="ma-n">24</span></header>
  <ul class="ma-list" data-no-id>
    ${collections.slice(0, 5).map(collectionRow)}
    <li class="ma-list-more"><a href="#all-collections">See all collections</a></li>
  </ul>
</section></main>`;

/* Both sheet stories stand over the same page, so the dimming and the hold can be judged against
   what is behind; the opener is on that page. */
const sheetStory = (opener: string, busy: boolean) => {
  const open = (e: Event) => (e.target as Element).closest('main')!.querySelector('dialog')!.showModal();
  const close = (e: Event) => (e.target as Element).closest('dialog')!.close();
  return frame(html`
    <article class="ma-card">
      <div class="ma-meta-line"><span class="ma-chip" data-shape="circle">Passed</span><span>main</span><span>4 min ago</span></div>
      <h3>Run 4812 on main</h3>
      <p class="ma-quote">Bump the lockfile and rerun the rhythm tests</p>
      <dl class="ma-facts"><dt>Commit</dt><dd class="ma-exact">4e1d0c3b2a19</dd><dt>Took</dt><dd>3 min 12 s, on ci-vm-2</dd></dl>
    </article>
    <article class="ma-card" data-tone="problem">
      <div class="ma-meta-line"><span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span><span>fix/rhythm</span><span>12 min ago</span></div>
      <h3>Run 4811 on fix/rhythm</h3>
      <p class="ma-quote">Fix the baseline drift in the stats tiles</p>
    </article>
    <div class="actions" style="margin-top: var(--ma-lh)"><button @click=${open}>${opener}</button></div>
    <dialog class="ma-sheet" aria-labelledby=${busy ? 'busy-sheet-title' : 'sheet-title'}>
      <header><h2 id=${busy ? 'busy-sheet-title' : 'sheet-title'}>Rerun 4811 on fix/rhythm</h2></header>
      <div class="ma-sheet-body" ?aria-busy=${busy}>
        <label class="ma-choice"><input type="radio" name=${busy ? 'busy-how' : 'how'} checked ?disabled=${busy}><span>Only the failed jobs</span><small>The 4 passed jobs are kept</small></label>
        ${busy ? '' : html`
        <label class="ma-choice" style="margin-top: var(--ma-h)"><input type="radio" name="how"><span>Every job</span><small>About 3 minutes longer</small></label>
        <label class="ma-choice" style="margin-top: var(--ma-h)"><input type="radio" name="how"><span>Only the jobs that need the runner</span><small>The 2 that can run here are skipped</small></label>
        <p class="ma-quote" style="margin-top: var(--ma-lh)">Keep the passed jobs; rerun only what failed.</p>
        <dl class="ma-facts" style="margin-top: var(--ma-lh)">
          <dt>Commit</dt><dd class="ma-exact">9f2c41ab</dd>
          <dt>Runner</dt><dd>the next free one</dd>
          <dt>Requested by</dt><dd>a push to fix/rhythm</dd>
          <dt>Queued ahead</dt><dd>2 runs, about 6 minutes</dd>
          <dt>Image</dt><dd class="ma-exact">ci-base:2026.11</dd>
          <dt>Took last time</dt><dd>3 min 12 s</dd>
          <dt>Logs kept</dt><dd>30 days</dd>
          <dt>Artifacts</dt><dd>4 files, 18 MB</dd>
          <dt>Workspace</dt><dd>2 CPUs · 4 GB</dd>
        </dl>`}
        ${busy ? html`<dl class="ma-facts" style="margin-top: var(--ma-lh)"><dt>Commit</dt><dd class="ma-exact">9f2c41ab</dd><dt>Runner</dt><dd>the next free one</dd></dl>` : ''}
      </div>
      <footer>
        ${busy
          ? html`<p role="status" class="ma-callout" data-tone="live"><ma-status state="running"></ma-status> Waiting for a runner to take the run…</p><button class="ma-quiet" @click=${close}>Close</button>`
          : html`<span class="ma-meta-line">2 runs queued ahead</span><button class="ma-quiet" @click=${close}>Cancel</button><button @click=${close}>Rerun</button>`}
      </footer>
    </dialog>`);
};

/** Something over the page: a choice with what it means and the facts, long enough to scroll on a
    phone while the footer stays. There is no grab handle: nothing drags it. Press Open on the page,
    then Escape, Cancel or Rerun: it leaves the way it came and fades the dimming; press Open again
    while it leaves. On a phone it is at most 85dvh; on its side the sides keep clear of the notch. */
export const Sheet = () => sheetStory('Open the sheet', false);

/** A busy sheet: `aria-busy="true"` on `.ma-sheet-body` shows a progress cursor and is not faded (a
    fade would take live text, chips and disabled controls under 4.5:1 in light). The footer's
    `role="status"` line, outside the busy body, names what it waits for with the running shape. */
export const SheetBusy = () => sheetStory('Open busy', true);

/** One notice in the page header or inside the active sheet. A problem stays until dismissed;
    closing or reopening the sheet moves the same notice, without moving focus when it is shown. */
export const Toast = () => {
  const page = document.createElement('main');
  page.className = 'ma-grid';
  page.innerHTML = `<div style="grid-column:2/-2;padding-block:var(--ma-lh)">
    <header><h2>Model settings</h2></header>
    <div class="ma-toast-host" data-page style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div>
    <p style="margin-block:var(--ma-h)">Settings stay available while the page refreshes.</p>
    <div class="ma-row-actions" style="margin-bottom:var(--ma-lh)"><button data-saved>Show saved</button><button data-problem>Show problem</button><button data-open>Open settings</button></div>
    <dialog class="ma-sheet" aria-labelledby="toast-sheet-title"><header><h2 id="toast-sheet-title">Update limits</h2><div class="ma-toast-host" data-sheet></div></header>
      <div class="ma-sheet-body"><label class="ma-label">Limit<input value="4000"></label><p style="margin-block:var(--ma-h)">Set a limit for this workspace.</p><button data-sheet-problem>Show problem</button></div>
      <footer><button data-close>Close</button></footer></dialog>
    <nav class="ma-nav" aria-label="Places"><a href="#settings" aria-current="page">Settings</a><a href="#activity">Activity</a></nav></div>`;
  const $ = <T extends Element>(selector: string) => page.querySelector<T>(selector)!;
  const pageHost = $<HTMLElement>('[data-page]'), sheetHost = $<HTMLElement>('[data-sheet]'), dialog = $<HTMLDialogElement>('dialog');
  const notices = new ToastController([pageHost, sheetHost], pageHost);
  $('[data-saved]').addEventListener('click', () => notices.show('Settings saved.'));
  for (const button of page.querySelectorAll('[data-problem], [data-sheet-problem]')) button.addEventListener('click', () => notices.show('The settings could not be saved. Check your connection and try again.', { problem: true }));
  $('[data-open]').addEventListener('click', () => { dialog.showModal(); notices.use(sheetHost); });
  $('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (!dialog.open) notices.use(pageHost); });
  return page;
};

/** A form on the page's columns: labels above their fields on a phone, beside them on a wide screen, the
    fields from where row names start. A label that wraps, a textarea, a checkbox, an ma-field and the actions. */
export const Form = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">
  <form class="ma-form" @submit=${(e: Event) => e.preventDefault()}>
    <label for="s-branch">Branch</label><input id="s-branch" name="branch" placeholder="feat/tokens" required>
    <label for="s-runner">The runner that takes the run</label><select id="s-runner" name="runner"><option>the next free one</option><option>ci-vm-2</option></select>
    <label for="s-why">Why</label><textarea id="s-why" name="why" placeholder="what this run checks"></textarea>
    <label><input type="checkbox" name="failed" checked> Only the failed jobs</label>
    <ma-field label="Target" name="target" placeholder="staging"></ma-field>
    <div class="ma-form-actions"><button>Start run</button><button type="reset" class="ma-quiet">Clear</button></div>
  </form>
  <div class="ma-sub" style="margin-top: var(--ma-lh)"><ma-row state="passed"><span slot="id">#4812</span>main<span slot="end">3 min</span></ma-row></div>
</main>`;

export const CalloutAndBanner = () => frame(html`
  <p class="ma-callout" data-tone="problem">Runner ci-vm-3 hasn't answered for 12 minutes · <a href="#">Check it ›</a></p>
  <p class="ma-banner">Showing 14:02; the server isn't answering.</p>`);

export const Nav = () => frame(html`<nav class="ma-nav"><a href="#" aria-current="page">Runs <span class="ma-count">3</span></a><a href="#">Branches</a><a href="#">Runners <span class="ma-count" data-tone="problem">1</span></a><a href="#">Settings</a></nav>`);

/** Tiles keep their own height: one long note does not stretch the others. */
export const Stats = () => frame(html`
  <div class="ma-stats">
    <div class="ma-stat" data-tone="problem"><span class="ma-stat-label">Runners</span><span class="ma-stat-figure">2 <small>of 3 up</small></span>
      <p class="ma-stat-note">ci-vm-3 hasn't answered for 12 minutes; its last job may have stopped with it. Restart it, or take it out of the pool.</p></div>
    <div class="ma-stat"><span class="ma-stat-label">Queued</span><span class="ma-stat-figure">0</span><p class="ma-stat-note">nothing waiting</p></div>
    <div class="ma-stat"><span class="ma-stat-label">Today</span><span class="ma-stat-figure">41 <small>runs</small></span><p class="ma-stat-note">3 failed</p></div>
  </div>`);

/** Filters are chips; selected is filled; counts in the machine voice after the word. */
export const Filters = () => frame(html`
  <div class="ma-filters" role="radiogroup" aria-label="Time"><button class="ma-filter" role="radio" aria-checked="false">1 h</button><button class="ma-filter" role="radio" aria-checked="false">24 h</button><button class="ma-filter" role="radio" aria-checked="true">All</button></div>
  <div class="ma-filters" style="margin-top: var(--ma-lh)"><button class="ma-filter" aria-pressed="true">Failed <span class="ma-n">3</span></button><button class="ma-filter" aria-pressed="false">Passed <span class="ma-n">32</span></button><button class="ma-filter" aria-pressed="false">Cancelled <span class="ma-n">6</span></button></div>
  <div class="ma-filters" style="margin-top: var(--ma-lh)"><button class="ma-filter" aria-pressed="true" disabled>Runner ci-vm-2 <span class="ma-n">0</span></button><button class="ma-filter" aria-pressed="false" disabled>Runner ci-vm-3 <span class="ma-n">0</span></button></div>`);

/** Disabled controls: no wash. Each keeps a 3:1 edge and a 4.5:1 label, in light and dark; a selected filter stays filled. */
export const Disabled = () => frame(html`
  <div style="display: flex; gap: var(--ma-h); flex-wrap: wrap"><button>Rerun</button><button disabled>Rerun</button><button class="ma-quiet">Cancel</button><button class="ma-quiet" disabled>Cancel</button><button class="ma-link" disabled>Show all</button></div>
  <div style="display: flex; gap: var(--ma-h); flex-wrap: wrap; margin-top: var(--ma-lh)"><ma-button disabled>Deploy</ma-button><ma-button variant="quiet" disabled>Skip</ma-button></div>
  <div style="display: grid; justify-items: start; margin-top: var(--ma-lh)"><label><input type="checkbox" checked disabled> Keep the logs</label><label><input type="radio" checked disabled> Only the failed jobs</label>
    <label class="ma-label">Branch<input value="main" disabled></label></div>`);

export const Details = () => frame(html`<details class="ma-details"><summary>Details</summary><p>run 4812 · image ci-base:2026.11 · started 39 min ago</p></details>`);
