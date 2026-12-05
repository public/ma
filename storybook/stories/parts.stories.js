import { html } from 'lit';

export default { title: 'Parts' };
const frame = body => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / -2">${body}</div></main>`;

/** A decision, ruled on the page, not floating. The second is a problem, so it is tinted. */
export const Card = () => frame(html`
  <article class="ma-card">
    <div class="ma-meta-line"><span class="ma-chip" data-shape="circle">Only reads</span><span>triage · zone triage</span><span>4 min ago</span></div>
    <h3>Read registry.npmjs.org</h3>
    <p class="ma-reason">Read package metadata for the dependency audit</p>
    <dl class="ma-effect">
      <dt>Exactly</dt><dd>GET registry.npmjs.org/@acme-internal/ui-kit</dd>
      <dt>Allows</dt><dd>One use, within 10 min, for this agent run only</dd>
      <dt>Asked by</dt><dd>triage · Bash · npm view @acme-internal/ui-kit</dd>
    </dl>
    <div class="actions"><button>Allow once</button><button class="ma-quiet">Allow for 1 hour</button><button class="ma-quiet">Don't allow</button></div>
    <details class="ma-details"><summary>Details</summary><p class="ma-meta-line">r-7f3a · run_01JD…</p></details>
  </article>
  <article class="ma-card" data-tone="problem">
    <div class="ma-meta-line"><span class="ma-chip" data-tone="problem" data-shape="triangle">Pushes code, deploys, or gains privileges</span><span>release-bot · zone release</span></div>
    <h3>Push code to github.com acme/storefront</h3>
    <p class="ma-reason">Push the release branch release/2026.11 with the changelog and version bump</p>
  </article>`);

/** What a decision does, as plain label and value lines. Long values wrap in the machine voice. */
export const Effect = () => frame(html`
  <dl class="ma-effect">
    <dt>Exactly</dt><dd>PUT api.docs-host.example.com/v2/spaces/engineering-handbook/pages/onboarding-for-new-contributors-and-reviewers-2026</dd>
    <dt>Allows</dt><dd>One use, within 10 min, for this agent run only; or, with Allow for 1 hour, any number of uses for 1 hour</dd>
    <dt>Asked by</dt><dd>dev1 · Bash · curl -X PUT …</dd>
  </dl>`);

/** Something over the page. Press Open: the page behind dims. */
export const Sheet = () => {
  const open = e => e.target.closest('main').querySelector('dialog').showModal();
  const close = e => e.target.closest('dialog').close();
  return frame(html`
    <button @click=${open}>Open the sheet</button>
    <dialog class="ma-sheet">
      <header><h2>Allow: push code to acme/storefront</h2></header>
      <div class="ma-sheet-body">
        <p>Your passkey will sign exactly this:</p>
        <p style="font-family: var(--ma-mono)">POST github.com/acme/storefront.git/git-receive-pack</p>
        <dl class="ma-effect"><dt>Allows</dt><dd>One use, within 10 min</dd><dt>Afterwards</dt><dd>The agent's push goes ahead; nothing else changes</dd></dl>
      </div>
      <footer><span class="ma-meta-line">Expires in 1:52 · sha256 9f2c…41ab</span><span class="actions"><button class="ma-quiet" @click=${close}>Cancel</button><button @click=${close}>Allow with passkey</button></span></footer>
    </dialog>`);
};

export const CalloutAndBanner = () => frame(html`
  <p class="ma-callout" data-tone="problem">Rented server ci-runner-02 is still billing after its rental ended · <a href="#">Release it ›</a></p>
  <p class="ma-banner">Showing 14:02; wicket isn't answering.</p>`);

export const Nav = () => frame(html`<nav class="ma-nav"><a href="#" aria-current="page">Inbox <span class="ma-count">3</span></a><a href="#">Agents</a><a href="#">Activity</a><a href="#">Nodes <span class="ma-count" data-tone="problem">1</span></a><a href="#">Settings</a></nav>`);

/** Tiles keep their own height: one long note does not stretch the others. */
export const Stats = () => frame(html`
  <div class="ma-stats">
    <div class="ma-stat" data-tone="problem"><span class="ma-stat-label">Nodes</span><span class="ma-stat-figure">2 <small>of 3 healthy</small></span>
      <p class="ma-stat-note">node hyperv: its memory changes (between 1129 and 1783 MiB since it started); placement counts 1129 MiB.</p></div>
    <div class="ma-stat"><span class="ma-stat-label">Rented servers</span><span class="ma-stat-figure">0</span><p class="ma-stat-note">none rented</p></div>
    <div class="ma-stat"><span class="ma-stat-label">Builds</span><span class="ma-stat-figure">1 <small>behind</small></span><p class="ma-stat-note">pc5800 not on c0c0c0</p></div>
  </div>`);

/** Filters are chips; selected is filled; counts in the machine voice after the word. */
export const Filters = () => frame(html`
  <div class="ma-filters" role="radiogroup" aria-label="Time"><button class="ma-filter" role="radio" aria-checked="false">1 h</button><button class="ma-filter" role="radio" aria-checked="false">24 h</button><button class="ma-filter" role="radio" aria-checked="true">All</button></div>
  <div class="ma-filters" style="margin-top: var(--ma-lh)"><button class="ma-filter" aria-pressed="true">Requests <span class="ma-n">32</span></button><button class="ma-filter" aria-pressed="false">Decisions <span class="ma-n">6</span></button><button class="ma-filter" aria-pressed="false">Agents <span class="ma-n">8</span></button></div>`);

export const Details = () => frame(html`<details class="ma-details"><summary>Details</summary><p>r-7f3a · run_01JDRELEASEQQQQ · asked 39 min ago</p></details>`);
