// Fails unless a fresh checkout packs into a usable package and that package installs like an app's:
// - npm pack's prepack script builds dist/ (which is not in the repository), and every file package.json
//   exports, the stylesheet ma/ma.css, every style, font and compiled module included, is in the package.
// - the guide for building screens with ma, the design review skill and "Use ma in an app" are in the
//   package too, and every relative link in them leads to something the package has; so does the
//   licence of the text the skill adapts, which it names without a link.
// - wet-ink is bundled in the package with its LICENSE, not fetched as a git dependency.
// - the packed package installs into an empty app project offline (from npm's cache), with git and
//   ssh unavailable, both by npm install and npm ci --ignore-scripts; every JS export imports and
//   every CSS/font export resolves; ma/ink/lite and wet-ink's mark-worker resolve from ma's bundled
//   copy, even with an unrelated wet-ink installed by the app.
// - publish-package.mjs builds the package branch on top of the last commit, leaves older mains and
//   main alone, refuses to run npm pack while GITHUB_TOKEN or GH_TOKEN is set, and refuses a tarball
//   holding package/.git or a symlinked package.json: nothing from a tarball runs.
// - publish-release.mjs is tested against a stand-in GitHub API; and a version other than 0.0.0 has
//   non-empty release notes in releases/<version>.md before it can merge.
//   node scripts/check-package.mjs
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const root = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'ma-pack-'));
const copy = join(work, 'copy');
const packDir = join(work, 'pack');
const app = join(work, 'app');
const fakeBin = join(work, 'bin');
const calls = join(fakeBin, 'calls');
const guide = 'docs/how-to/build-a-screen.md';
const skill = 'skills/ma-design-review/SKILL.md';
const inApps = 'docs/how-to/use-ma-in-an-app.md';
const notice = 'skills/ma-design-review/LICENSE-impeccable';
const failures = [];
if (pkg.version !== '0.0.0') {
  const notes = join(root, 'releases', `${pkg.version}.md`);
  if (!existsSync(notes)) failures.push(`version ${pkg.version} has no release notes at releases/${pkg.version}.md`);
  else if (!readFileSync(notes, 'utf8').trim()) failures.push(`version ${pkg.version} has empty release notes at releases/${pkg.version}.md`);
}
const walk = (dir, prefix = '') => {
  const files = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = prefix ? posix.join(prefix, name) : name;
    if (statSync(full).isDirectory()) files.push(...walk(full, rel));
    else files.push(rel);
  }
  return files.sort();
};
const run = (cmd, args, opts, label) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  } catch (e) {
    failures.push(`${label} failed:\n${String(e.stderr || e.stdout || e.message).trim()}`);
    return null;
  }
};
try {
  /* the checkout's files (tracked, and new ones not ignored, as a clone has it),
     without dist/ or node_modules/ */
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  for (const f of files) {
    if (/^(dist|node_modules)\//.test(f)) continue;
    mkdirSync(join(copy, dirname(f)), { recursive: true });
    try { cpSync(join(root, f), join(copy, f)); } catch { /* deleted in the working tree */ }
  }
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
  mkdirSync(packDir);
  /* with scripts: prepack runs, as it does for npm pack and npm publish */
  const packedJson = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', packDir], { cwd: copy, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
  const pack = Array.isArray(packedJson) ? packedJson[0] : packedJson;
  const packed = new Set(pack.files.map(f => f.path));
  const tgz = join(packDir, pack.filename);
  if (!packed.has('dist/elements/all.js')) failures.push('dist/ is not in the package: prepack must build it');
  if (pkg.exports['./ma.css'] !== './src/ma.css') failures.push(`ma/ma.css must export ./src/ma.css (the <link> path the docs give), not ${pkg.exports['./ma.css']}`);
  for (const [name, target] of Object.entries(pkg.exports)) {
    const path = target.replace(/^\.\//, '');
    if (!path.includes('*')) {
      if (!packed.has(path)) failures.push(`export ${name} (${target}) is not a file in the package`);
      continue;
    }
    const dir = join(copy, path.slice(0, path.indexOf('*')));
    const found = existsSync(dir) ? walk(dir) : [];
    if (!found.length) failures.push(`export ${name} (${target}) matches no files`);
    for (const rel of found) if (!packed.has(posix.join(path.slice(0, path.indexOf('*')), rel))) failures.push(`export ${name}: ${rel} is not in the package`);
  }
  const bundled = pkg.bundledDependencies ?? pkg.bundleDependencies ?? [];
  if (!bundled.includes('wet-ink')) failures.push('package.json does not bundle wet-ink in bundledDependencies');
  for (const f of ['node_modules/wet-ink/package.json', 'node_modules/wet-ink/LICENSE', 'node_modules/wet-ink/src/renderer/svg/lite.js', 'node_modules/wet-ink/src/renderer/svg/mark-worker.js']) {
    if (!packed.has(f)) failures.push(`${f} is not bundled in the package`);
  }
  if (!packed.has(notice)) failures.push(`${notice} is not in the package: the skill adapts Apache-2.0 text`);
  for (const doc of [guide, skill, inApps]) {
    if (!packed.has(doc)) { failures.push(`${doc} is not in the package`); continue; }
    for (const [, link] of readFileSync(join(copy, doc), 'utf8').matchAll(/\]\(([^)\s]+)[^)]*\)/g)) {
      /* other sites, and headings on the same page, are not the package's to have */
      if (/^([a-z]+:|#)/i.test(link)) continue;
      const path = posix.join(posix.dirname(doc), link.split('#')[0]);
      const ok = path.endsWith('/') ? [...packed].some(p => p.startsWith(path)) : packed.has(path);
      if (!ok) failures.push(`${doc} links to ${link}, which is not in the package`);
    }
  }
  /* pi reads the frontmatter as strict YAML and drops a skill it can't parse: ': ' or ' #' in an
     unquoted value is the way prose breaks it */
  if (/^description: (?![>|"'])[^\n]*(: | #)/m.test(readFileSync(join(copy, skill), 'utf8'))) failures.push(`${skill}: quote or fold the description, it is not valid YAML`);

  /* an empty app project, like an app that pins ma's archive */
  mkdirSync(app);
  mkdirSync(fakeBin, { recursive: true });
  for (const tool of ['git', 'ssh']) {
    const shim = join(fakeBin, tool);
    writeFileSync(shim, `#!/bin/sh\necho "${tool} $*" >> "${calls}"\nexit 127\n`);
    execFileSync('chmod', ['+x', shim]);
  }
  mkdirSync(join(work, 'decoy'));
  writeFileSync(join(work, 'decoy', 'package.json'), JSON.stringify({
    name: 'wet-ink', version: '9.9.9', type: 'module', license: 'MIT',
    exports: { './svg': './fake.js', './svg/*': './fake.js' },
  }, null, 2) + '\n');
  writeFileSync(join(work, 'decoy', 'fake.js'), "export function inkLite() { throw new Error(\"an app's wet-ink was used\"); }\n");
  run('npm', ['pack', '--pack-destination', packDir], { cwd: join(work, 'decoy') }, 'packing the app-side wet-ink');
  const decoyName = readdirSync(packDir).find(f => f.startsWith('wet-ink-') && f.endsWith('.tgz'));
  if (!decoyName) throw new Error('no app-side wet-ink tarball');
  const decoyTgz = join(packDir, decoyName);
  const maRel = `file:../pack/${pack.filename}`;
  const decoyRel = `file:../pack/${decoyName}`;
  const integrity = file => 'sha512-' + createHash('sha512').update(readFileSync(file)).digest('base64');

  /* the app's lock: ma's registry dependency (lit) from ma's lockfile, the packed ma and an app-side wet-ink */
  const maLock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const appDeps = {};
  for (const [name, spec] of Object.entries(pkg.dependencies ?? {})) if (!bundled.includes(name)) appDeps[name] = spec;
  appDeps.ma = maRel;
  appDeps['wet-ink'] = decoyRel;
  const lock = {
    name: 'ma-app-check', version: '1.0.0', lockfileVersion: 3, requires: true,
    packages: { '': { name: 'ma-app-check', version: '1.0.0', license: 'MIT', dependencies: appDeps } },
  };
  const addProd = name => {
    const key = `node_modules/${name}`;
    if (lock.packages[key]) return;
    const entry = maLock.packages[key];
    if (!entry) throw new Error(`package: ${name} is not in ma's package-lock`);
    const prod = { ...entry };
    delete prod.dev;
    lock.packages[key] = prod;
    for (const dep of Object.keys(entry.dependencies ?? {})) addProd(dep);
  };
  for (const name of Object.keys(appDeps)) if (name !== 'ma' && name !== 'wet-ink') addProd(name);
  lock.packages['node_modules/ma'] = {
    version: pkg.version, resolved: maRel, integrity: integrity(tgz),
    bundleDependencies: [...bundled], license: pkg.license, dependencies: pkg.dependencies,
  };
  for (const name of bundled) {
    const bundledPkg = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8'));
    lock.packages[`node_modules/ma/node_modules/${name}`] = { version: bundledPkg.version, inBundle: true, license: bundledPkg.license };
  }
  lock.packages['node_modules/wet-ink'] = {
    version: '9.9.9', resolved: decoyRel, integrity: integrity(decoyTgz), license: 'MIT',
  };
  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'ma-app-check', version: '1.0.0', private: true, type: 'module', license: 'MIT', dependencies: appDeps }, null, 2) + '\n');
  writeFileSync(join(app, '.npmrc'), 'allow-remote=root\n');
  writeFileSync(join(app, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');

  /* imports every JS export and resolves every CSS/font export, from the app's node_modules */
  writeFileSync(join(app, 'verify.mjs'), `
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, posix, sep } from 'node:path';
const app = process.cwd();
const maDir = join(app, 'node_modules', 'ma');
const pkg = JSON.parse(readFileSync(join(maDir, 'package.json'), 'utf8'));
const req = createRequire(join(app, 'verify.mjs'));
const failures = [];
const walk = (dir, prefix = '') => {
  const files = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = prefix ? posix.join(prefix, name) : name;
    if (statSync(full).isDirectory()) files.push(...walk(full, rel));
    else files.push(rel);
  }
  return files.sort();
};
const resolve = (spec, kind) => {
  try {
    const path = req.resolve(spec);
    if (!existsSync(path)) failures.push(kind + ' ' + spec + ' resolves to missing ' + path);
    return path;
  } catch (e) { failures.push(kind + ' ' + spec + ': ' + e.message.split('\\n')[0]); return null; }
};
for (const [name, target] of Object.entries(pkg.exports)) {
  const sub = name.replace(/^\\.\\//, '');
  if (!target.includes('*')) {
    const spec = 'ma/' + sub;
    if (target.endsWith('.js')) { try { await import(spec); } catch (e) { failures.push('import ' + spec + ': ' + e.message.split('\\n')[0]); } }
    else resolve(spec, 'resolve');
    continue;
  }
  const path = target.replace(/^\\.\\//, '');
  const dir = join(maDir, path.slice(0, path.indexOf('*')));
  for (const rel of walk(dir)) {
    const spec = 'ma/' + sub.replace('*', rel);
    if (rel.endsWith('.js')) { try { await import(spec); } catch (e) { failures.push('import ' + spec + ': ' + e.message.split('\\n')[0]); } }
    else resolve(spec, 'resolve');
  }
}
const { inkLite } = await import('ma/ink/lite').catch(e => { failures.push('import ma/ink/lite: ' + e.message); return {}; });
if (inkLite) {
  try { const r = inkLite(); if (r?.output !== 'canvas' || typeof r.svgOf !== 'function') failures.push('ma/ink/lite made no light ink renderer'); }
  catch (e) { failures.push('ma/ink/lite inkLite(): ' + e.message); }
}
const maReq = createRequire(join(maDir, 'package.json'));
const litePath = maReq.resolve('wet-ink/svg');
const workerPath = maReq.resolve('wet-ink/svg/mark-worker.js');
const bundledRoot = join(maDir, 'node_modules', 'wet-ink');
if (!litePath.startsWith(bundledRoot + sep) || !existsSync(litePath)) failures.push('wet-ink/svg does not resolve from ma\\'s bundled wet-ink: ' + litePath);
if (!workerPath.startsWith(bundledRoot + sep) || !existsSync(workerPath)) failures.push('wet-ink/svg/mark-worker.js does not resolve from ma\\'s bundled wet-ink: ' + workerPath);
if (!existsSync(join(bundledRoot, 'LICENSE'))) failures.push('bundled wet-ink has no LICENSE');
const decoy = join(app, 'node_modules', 'wet-ink', 'package.json');
if (!existsSync(decoy) || JSON.parse(readFileSync(decoy, 'utf8')).version !== '9.9.9') failures.push('app-side wet-ink was not installed');
if (failures.length) { console.error(failures.join('\\n')); process.exit(1); }
console.log('app exports ok');
`);
  const appEnv = { ...process.env, PATH: `${fakeBin}:${process.env.PATH}`, GIT_TERMINAL_PROMPT: '0' };
  const verify = label => {
    const out = run('node', ['verify.mjs'], { cwd: app, env: appEnv }, label);
    if (out !== null) process.stdout.write(`  ${label}: ${out.trim().replace(/^app /, '')}\n`);
  };
  const noGit = label => {
    if (existsSync(calls) && readFileSync(calls, 'utf8').trim()) failures.push(`${label} ran git or ssh:\n${readFileSync(calls, 'utf8').trim()}`);
  };
  if (run('npm', ['install', '--offline', '--no-audit', '--no-fund'], { cwd: app, env: appEnv }, 'npm install of the packed ma offline') !== null) {
    noGit('npm install');
    verify('npm install');
  }
  rmSync(join(app, 'node_modules'), { recursive: true, force: true });
  if (run('npm', ['ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: app, env: appEnv }, 'npm ci --ignore-scripts of the packed ma offline') !== null) {
    noGit('npm ci');
    verify('npm ci --ignore-scripts');
  }

  /* publish-package.mjs against a throwaway repository and bare remote: first run creates package,
     the next adds one commit on top, an older main after a newer one changes nothing, main is untouched */
  const gitOut = (...args) => {
    try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
    catch (e) { failures.push(`git ${args.join(' ')} failed:\n${String(e.stderr || e.message).trim()}`); return ''; }
  };
  const fixture = join(work, 'fixture');
  mkdirSync(join(fixture, 'scripts'), { recursive: true });
  cpSync(join(root, 'scripts', 'publish-package.mjs'), join(fixture, 'scripts', 'publish-package.mjs'));
  cpSync(join(root, 'scripts', 'package-tarball.mjs'), join(fixture, 'scripts', 'package-tarball.mjs'));
  writeFileSync(join(fixture, 'package.json'), JSON.stringify({ name: 'ma-publish-fixture', version: '0.0.0', private: true, scripts: { prepack: 'node prepack.mjs' } }, null, 2) + '\n');
  writeFileSync(join(fixture, 'prepack.mjs'), "import { writeFileSync } from 'node:fs';\nwriteFileSync(process.env.PROBE_OUT, JSON.stringify(process.env, null, 2));\n");
  const commitFixture = (name, email) => ['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '-m', 'fixture'];
  const gitFixture = (args, label) => run('git', ['-C', fixture, ...args], {}, label);
  if (gitFixture(['init', '-q'], 'initializing publish fixture') !== null
    && gitFixture(['add', '-A'], 'staging publish fixture') !== null
    && gitFixture(commitFixture('Check', 'check@example.invalid'), 'committing older fixture main') !== null) {
    const older = gitOut('-C', fixture, 'rev-parse', 'HEAD');
    const next = join(fixture, 'next.txt');
    writeFileSync(next, 'newer main\n');
    gitFixture(['add', '-A'], 'staging newer fixture main');
    if (older && gitFixture(commitFixture('Check', 'check@example.invalid'), 'committing newer fixture main') !== null) {
      const newer = gitOut('-C', fixture, 'rev-parse', 'HEAD');
      const bare = join(work, 'package-bare.git');
      if (newer && newer !== older && run('git', ['init', '--bare', '-q', bare], {}, 'creating throwaway bare repository') !== null) {
        run('git', ['-C', fixture, 'push', '-q', bare, `${newer}:refs/heads/main`], {}, 'seeding throwaway main');
        const publish = (main, label) => run('node', ['scripts/publish-package.mjs', '--remote', bare, '--main', main, '--tarball', tgz], { cwd: fixture }, label);
        if (publish(older, 'publish-package first run') !== null) {
          const first = gitOut('--git-dir', bare, 'rev-parse', 'package');
          const count1 = gitOut('--git-dir', bare, 'rev-list', '--count', 'package');
          if (count1 !== '1') failures.push(`publish-package: first run made ${count1} commits on package, expected 1`);
          if (gitOut('--git-dir', bare, 'rev-list', '--parents', '-n1', 'package').split(/\s+/).length !== 1) failures.push('publish-package: first package commit has a parent');
          let firstPkg = {};
          try { firstPkg = JSON.parse(gitOut('--git-dir', bare, 'show', 'package:package.json')); } catch { /* gitOut recorded the failure */ }
          if (firstPkg.gitHead !== older) failures.push('publish-package: first package.json gitHead is not main');
          if (!gitOut('--git-dir', bare, 'log', '-1', '--format=%B', 'package').includes(older)) failures.push('publish-package: first commit message does not name main');
          if (publish(newer, 'publish-package second run') !== null) {
            const second = gitOut('--git-dir', bare, 'rev-parse', 'package');
            if (second === first) failures.push('publish-package: second run made no commit');
            if (gitOut('--git-dir', bare, 'rev-parse', 'package^') !== first) failures.push('publish-package: second package commit is not on top of the first');
            if (gitOut('--git-dir', bare, 'rev-list', '--count', 'package') !== '2') failures.push('publish-package: second run did not make exactly one new commit');
            let secondPkg = {};
            try { secondPkg = JSON.parse(gitOut('--git-dir', bare, 'show', 'package:package.json')); } catch { /* gitOut recorded the failure */ }
            if (secondPkg.gitHead !== newer) failures.push('publish-package: second package.json gitHead is not main');
            if (publish(older, 'publish-package older run after newer') !== null) {
              if (gitOut('--git-dir', bare, 'rev-parse', 'package') !== second) failures.push('publish-package: an older main changed the package branch');
              if (gitOut('--git-dir', bare, 'rev-list', '--count', 'package') !== '2') failures.push('publish-package: an older main added a commit');
            }
            if (gitOut('--git-dir', bare, 'rev-parse', 'main') !== newer) failures.push('publish-package: main on the remote was changed');
            if (gitOut('-C', fixture, 'rev-parse', 'HEAD') !== newer) failures.push('publish-package: the fixture checkout HEAD was changed');
            for (const f of ['dist/elements/all.js', 'node_modules/wet-ink/LICENSE']) {
              if (run('git', ['--git-dir', bare, 'cat-file', '-e', `package:${f}`], {}, `publish-package: package:${f}`) === null) failures.push(`publish-package: ${f} is not in the package commit`);
            }
          }
        }

        /* publish-package.mjs refuses to run npm pack while a GitHub token is set, so prepack never runs */
        const bare2 = join(work, 'token-bare.git');
        if (newer && run('git', ['init', '--bare', '-q', bare2], {}, 'creating token probe repository') !== null) {
          for (const key of ['GITHUB_TOKEN', 'GH_TOKEN']) {
            const probe = join(work, `probe-${key}.json`);
            const probeEnv = {
              ...process.env,
              [key]: 'pretend-github-token',
              PROBE_OUT: probe,
            };
            let refused = null;
            try {
              execFileSync('node', ['scripts/publish-package.mjs', '--remote', bare2, '--main', newer], {
                cwd: fixture, env: probeEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
              });
            } catch (e) { refused = e; }
            if (!refused) failures.push(`publish-package ran npm pack while ${key} was set`);
            else if (!/refusing to run npm pack/.test(String(refused.stderr || ''))) failures.push(`publish-package with ${key} failed for the wrong reason:\n${String(refused.stderr || refused.message).trim()}`);
            if (existsSync(probe)) failures.push(`publish-package ran prepack while ${key} was set`);
          }
          if (gitOut('--git-dir', bare2, 'for-each-ref', '--format=%(refname)').trim()) failures.push('publish-package pushed after refusing to pack with a token');
        }

        /* a tarball must not be able to run code in the write job: no package/.git hook, no symlink */
        const evilGit = join(work, 'evil-git');
        mkdirSync(join(evilGit, 'package', '.git', 'hooks'), { recursive: true });
        writeFileSync(join(evilGit, 'package', 'package.json'), JSON.stringify({ name: 'ma-evil', version: '0.0.0', private: true }) + '\n');
        const evilHookRan = join(work, 'evil-hook-ran');
        const evilHook = join(evilGit, 'package', '.git', 'hooks', 'pre-push');
        writeFileSync(evilHook, `#!/bin/sh\necho ran > "${evilHookRan}"\n`);
        execFileSync('chmod', ['+x', evilHook]);
        const evilGitTgz = join(work, 'evil-git.tgz');
        execFileSync('tar', ['-czf', evilGitTgz, '-C', evilGit, 'package']);
        const evilLink = join(work, 'evil-link');
        mkdirSync(join(evilLink, 'package'), { recursive: true });
        writeFileSync(join(evilLink, 'outside.json'), JSON.stringify({ name: 'outside', version: '0.0.0' }) + '\n');
        symlinkSync('../outside.json', join(evilLink, 'package', 'package.json'));
        const evilLinkTgz = join(work, 'evil-link.tgz');
        execFileSync('tar', ['-czf', evilLinkTgz, '-C', evilLink, 'package']);
        for (const [label, file] of [['package/.git', evilGitTgz], ['a symlinked package.json', evilLinkTgz]]) {
          let refused = null;
          try {
            execFileSync('node', ['scripts/publish-package.mjs', '--remote', bare2, '--main', newer, '--tarball', file], {
              cwd: fixture, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
            });
          } catch (e) { refused = e; }
          if (!refused) failures.push(`publish-package accepted a tarball with ${label}`);
        }
        if (existsSync(evilHookRan)) failures.push('publish-package ran a hook from a tarball');
        if (gitOut('--git-dir', bare2, 'for-each-ref', '--format=%(refname)').trim()) failures.push('publish-package pushed from a refused tarball');
      }
    }
  }
  /* publish-release.mjs against a stand-in GitHub API: new version, no version change / existing
     published release (left untouched, green), 0.0.0, missing notes, a version that is not x.y.z,
     wrong checksums (local and uploaded), a run that broke off after the draft (its draft is
     replaced), a tag pointing at another commit, publish error after the release went out, a
     release not reported immutable, a 422 with code and message, and a tarball that tries to run
     something */
  const releaseWork = join(work, 'release-check');
  const releaseRepo = join(releaseWork, 'repo');
  mkdirSync(join(releaseRepo, 'scripts'), { recursive: true });
  cpSync(join(root, 'scripts', 'publish-release.mjs'), join(releaseRepo, 'scripts', 'publish-release.mjs'));
  cpSync(join(root, 'scripts', 'package-tarball.mjs'), join(releaseRepo, 'scripts', 'package-tarball.mjs'));
  const writeReleaseFile = (rel, text) => {
    const full = join(releaseRepo, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  };
  const pkgText = version => JSON.stringify({ name: 'ma', version, private: true }, null, 2) + '\n';
  const notesFor = version => `# ${version}\n\nNew: something.\n\nBreaks: nothing.\n\nTo change in an app: update it.\n`;
  const releaseGit = (args, label) => run('git', ['-C', releaseRepo, ...args], {}, label);
  const commitRelease = message => {
    releaseGit(['add', '-A'], 'staging release fixture');
    releaseGit(['-c', 'user.name=Check', '-c', 'user.email=check@example.invalid', 'commit', '-q', '-m', message], `committing release fixture ${message}`);
    return gitOut('-C', releaseRepo, 'rev-parse', 'HEAD');
  };
  if (releaseGit(['init', '-q'], 'initializing release fixture') !== null) {
    writeReleaseFile('package.json', pkgText('0.0.0'));
    const revs = { base: commitRelease('base 0.0.0') };
    const addVersion = (version, notes = true) => {
      writeReleaseFile('package.json', pkgText(version));
      if (notes) writeReleaseFile(`releases/${version}.md`, notesFor(version));
      return commitRelease(`version ${version}${notes ? '' : ' without notes'}`);
    };
    revs.v010 = addVersion('0.1.0');
    writeReleaseFile('README.tmp', 'no version change\n');
    revs.noChange = commitRelease('no version change');
    revs.v020 = addVersion('0.2.0');
    revs.v030 = addVersion('0.3.0', false);
    revs.v040 = addVersion('0.4.0');
    revs.v050 = addVersion('0.5.0');
    revs.v060 = addVersion('0.6.0');
    revs.v070 = addVersion('0.7.0-rc.1');

    const makeTarball = (version, filename, extra = null) => {
      const dir = join(releaseWork, 'tars', filename.replace(/\.tgz$/, ''));
      mkdirSync(join(dir, 'package'), { recursive: true });
      writeFileSync(join(dir, 'package', 'package.json'), JSON.stringify({ name: 'ma', version, private: true }, null, 2) + '\n');
      if (extra) extra(dir);
      const file = join(releaseWork, 'tars', filename);
      execFileSync('tar', ['-czf', file, '-C', dir, 'package']);
      const sha = createHash('sha256').update(readFileSync(file)).digest('hex');
      return { file, sha };
    };
    const t000 = makeTarball('0.0.0', 'ma-0.0.0.tgz');
    const t010 = makeTarball('0.1.0', 'ma-0.1.0.tgz');
    const t020 = makeTarball('0.2.0', 'ma-0.2.0.tgz');
    const t030 = makeTarball('0.3.0', 'ma-0.3.0.tgz');
    const t040 = makeTarball('0.4.0', 'ma-0.4.0.tgz');
    const t050 = makeTarball('0.5.0', 'ma-0.5.0.tgz');

    let serverState = { releases: [], tags: {}, wrongDigest: false, immutable: true, failPublishAfterApply: false, create422: null };
    let requestLog = [];
    const server = createServer((req, res) => {
      const chunks = [];
      req.on('data', chunk => chunks.push(chunk));
      req.on('end', () => {
        const body = Buffer.concat(chunks);
        const parsed = new URL(req.url, 'http://127.0.0.1');
        const path = parsed.pathname;
        requestLog.push({ method: req.method, path, query: parsed.search, body });
        const send = (status, value) => {
          res.writeHead(status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(value));
        };
        const state = serverState;
        if (req.method === 'GET' && path === '/repos/public/ma/releases') { send(200, state.releases); return; }
        const tagMatch = /^\/repos\/public\/ma\/git\/ref\/tags\/(.+)$/.exec(path);
        if (req.method === 'GET' && tagMatch) {
          const tag = decodeURIComponent(tagMatch[1]);
          if (!(tag in state.tags)) { send(404, { message: 'Not Found' }); return; }
          send(200, { ref: `refs/tags/${tag}`, object: { type: 'commit', sha: state.tags[tag] } });
          return;
        }
        if (req.method === 'POST' && path === '/repos/public/ma/releases') {
          if (state.create422) { send(422, state.create422); return; }
          const data = JSON.parse(body.toString('utf8'));
          const id = 500 + state.releases.length + 1;
          const release = {
            id, tag_name: data.tag_name, target_commitish: data.target_commitish, name: data.name,
            body: data.body, draft: true, assets: [],
            html_url: `https://github.com/public/ma/releases/tag/untagged-draft-${id}`,
            upload_url: `http://127.0.0.1:${server.address().port}/uploads/repos/public/ma/releases/${id}/assets{?name,label}`,
          };
          state.releases.push(release);
          send(201, release);
          return;
        }
        const assetsListMatch = /^\/repos\/public\/ma\/releases\/(\d+)\/assets$/.exec(path);
        if (req.method === 'GET' && assetsListMatch) {
          const release = state.releases.find(r => r.id === Number(assetsListMatch[1]));
          if (!release) { send(404, { message: 'Not Found' }); return; }
          send(200, release.assets ?? []);
          return;
        }
        const uploadMatch = /^\/uploads\/repos\/public\/ma\/releases\/(\d+)\/assets$/.exec(path);
        if (req.method === 'POST' && uploadMatch) {
          const id = Number(uploadMatch[1]);
          const release = state.releases.find(r => r.id === id);
          if (!release) { send(404, { message: 'Not Found' }); return; }
          const name = parsed.searchParams.get('name');
          const digest = state.wrongDigest
            ? `sha256:${'0'.repeat(64)}`
            : `sha256:${createHash('sha256').update(body).digest('hex')}`;
          const asset = {
            id: id * 10 + 1, name, size: body.length, digest,
            url: `http://127.0.0.1:${server.address().port}/repos/public/ma/releases/assets/${id * 10 + 1}`,
          };
          release.assets = [...(release.assets ?? []), asset];
          release.assetBytes = body;
          send(201, asset);
          return;
        }
        const assetMatch = /^\/repos\/public\/ma\/releases\/assets\/(\d+)$/.exec(path);
        if (req.method === 'GET' && assetMatch) {
          const asset = state.releases.flatMap(r => r.assets ?? []).find(a => a.id === Number(assetMatch[1]));
          if (!asset) { send(404, { message: 'Not Found' }); return; }
          send(200, asset);
          return;
        }
        const releaseMatch = /^\/repos\/public\/ma\/releases\/(\d+)$/.exec(path);
        if (req.method === 'GET' && releaseMatch) {
          const release = state.releases.find(r => r.id === Number(releaseMatch[1]));
          if (!release) { send(404, { message: 'Not Found' }); return; }
          send(200, release);
          return;
        }
        if (req.method === 'DELETE' && releaseMatch) {
          const index = state.releases.findIndex(r => r.id === Number(releaseMatch[1]));
          if (index === -1) { send(404, { message: 'Not Found' }); return; }
          state.releases.splice(index, 1);
          res.writeHead(204);
          res.end();
          return;
        }
        if (req.method === 'PATCH' && releaseMatch) {
          const release = state.releases.find(r => r.id === Number(releaseMatch[1]));
          if (!release) { send(404, { message: 'Not Found' }); return; }
          const data = JSON.parse(body.toString('utf8'));
          if (typeof data.name === 'string') release.name = data.name;
          if (typeof data.body === 'string') release.body = data.body;
          if (typeof data.target_commitish === 'string') release.target_commitish = data.target_commitish;
          if (data.draft === false) {
            release.draft = false;
            release.html_url = `https://github.com/public/ma/releases/tag/${release.tag_name}`;
            if (!(release.tag_name in state.tags)) state.tags[release.tag_name] = release.target_commitish;
            if (state.immutable !== undefined) release.immutable = state.immutable;
          }
          if (state.failPublishAfterApply && data.draft === false) { send(502, { message: 'Server Error' }); return; }
          send(200, release);
          return;
        }
        send(404, { message: 'Not Found' });
      });
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const uploadUrl = id => `http://127.0.0.1:${port}/uploads/repos/public/ma/releases/${id}/assets{?name,label}`;
    const resetApi = (overrides = {}) => {
      serverState = { releases: [], tags: {}, wrongDigest: false, immutable: true, failPublishAfterApply: false, create422: null, ...overrides };
      requestLog = [];
    };
    const releaseRun = async (main, tarball, sha) => {
      try {
        const out = await execFileAsync('node', [
          'scripts/publish-release.mjs', '--repo', 'public/ma', '--main', main,
          '--tarball', tarball.file, '--sha256', sha,
        ], {
          cwd: releaseRepo, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
          env: { ...process.env, GITHUB_API_URL: `http://127.0.0.1:${port}`, GITHUB_TOKEN: 'test-token' },
        });
        return { ok: true, stdout: out.stdout, stderr: out.stderr };
      } catch (e) {
        return { ok: false, stdout: e.stdout ?? '', stderr: e.stderr ?? e.message };
      }
    };
    const mention = (label, text, needles) => {
      for (const needle of needles) {
        if (!text.includes(needle)) failures.push(`publish-release ${label} did not say ${JSON.stringify(needle)}:\n${text.trim()}`);
      }
    };
    const noWrites = label => {
      const wrote = requestLog.filter(r => r.method !== 'GET');
      if (wrote.length) failures.push(`publish-release ${label} wrote to GitHub: ${wrote.map(r => `${r.method} ${r.path}`).join(', ')}`);
    };
    try {
      /* a new version: draft, upload, verify, publish; tag names the version at the built commit */
      resetApi();
      let result = await releaseRun(revs.v010, t010, t010.sha);
      if (!result.ok) failures.push(`publish-release new version failed:\n${result.stderr.trim()}`);
      const released = serverState.releases.find(r => r.tag_name === 'v0.1.0');
      if (!released) failures.push('publish-release new version made no release');
      else {
        if (released.draft !== false) failures.push('publish-release new version did not publish the draft');
        if (released.target_commitish !== revs.v010) failures.push('publish-release new version tag does not target the built commit');
        if (released.body !== notesFor('0.1.0')) failures.push('publish-release new version notes are not releases/0.1.0.md');
        if (!released.assetBytes || !released.assetBytes.equals(readFileSync(t010.file))) failures.push('publish-release new version uploaded the wrong bytes');
        if (released.assets?.[0]?.name !== 'ma-0.1.0.tgz') failures.push(`publish-release new version asset is named ${released.assets?.[0]?.name}`);
        mention('new version', result.stdout, ['published', 'v0.1.0', released.html_url]);
        if (result.stdout.includes('untagged-draft')) failures.push('publish-release logged the draft URL instead of the publish answer URL');
        const publishCall = requestLog.find(r => r.method === 'PATCH' && r.path === `/repos/public/ma/releases/${released.id}`);
        if (!publishCall || JSON.parse(publishCall.body.toString() || '{}').make_latest !== 'legacy') {
          failures.push('publish-release did not ask for make_latest legacy when publishing');
        }
      }
      const order = requestLog.map(r => `${r.method} ${r.path}`);
      const createAt = order.findIndex(x => x === 'POST /repos/public/ma/releases');
      const uploadAt = order.findIndex(x => x.startsWith('POST /uploads/'));
      const publishAt = order.findIndex(x => x.startsWith('PATCH /repos/public/ma/releases/'));
      if (!(createAt !== -1 && uploadAt > createAt && publishAt > uploadAt)) {
        failures.push(`publish-release did not create draft, upload, then publish: ${order.join(' -> ')}`);
      }

      /* publishing answers with an error after the release went out: read it back and end green */
      resetApi({ failPublishAfterApply: true });
      result = await releaseRun(revs.v010, t010, t010.sha);
      if (!result.ok) failures.push(`publish-release publish error after release went out failed:\n${result.stderr.trim()}`);
      mention('publish error after going out', result.stdout, ['published', 'v0.1.0', 'https://github.com/public/ma/releases/tag/v0.1.0']);
      const liveAfterError = serverState.releases.find(r => r.tag_name === 'v0.1.0');
      if (!liveAfterError || liveAfterError.draft !== false) failures.push('publish-error test did not leave a published release');
      if (/left unpublished|next run deletes/i.test(result.stdout + result.stderr)) failures.push('publish-release called a live release an unpublished draft');

      /* immutable missing or false after publishing fails loudly and leaves the live release alone */
      for (const [label, value] of [['false', false], ['missing', undefined]]) {
        resetApi({ immutable: value });
        result = await releaseRun(revs.v010, t010, t010.sha);
        if (result.ok) failures.push(`publish-release accepted a release whose answer reported immutable ${label}`);
        mention('not immutable', result.stderr, ['immutable', 'Release immutability', 'Settings > General > Releases']);
        const mutable = serverState.releases.find(r => r.tag_name === 'v0.1.0');
        if (!mutable || mutable.draft !== false) failures.push('not-immutable test did not publish the release');
      }

      /* a tag at another commit: fail before any write, leaving drafts and the tag alone */
      resetApi({ tags: { 'v0.1.0': '1'.repeat(40) } });
      result = await releaseRun(revs.v010, t010, t010.sha);
      if (result.ok) failures.push('publish-release accepted a tag pointing at another commit');
      mention('tag at another commit', result.stderr, ['v0.1.0', 'points at', 'workflow on main']);
      noWrites('tag at another commit');
      if (serverState.releases.length) failures.push('publish-release created a release for a tag at another commit');

      /* a 422 creating the draft prints both its code and message */
      resetApi({ create422: { message: 'Validation Failed', errors: [{ resource: 'Release', code: 'custom', field: 'tag_name', message: 'tag name is reserved' }] } });
      result = await releaseRun(revs.v010, t010, t010.sha);
      if (result.ok) failures.push('publish-release accepted a 422 creating the draft');
      mention('422 code and message', result.stderr, ['422', 'custom', 'tag name is reserved']);
      if (serverState.releases.length) failures.push('publish-release kept a release after create 422');

      /* a version that is not plain x.y.z is refused before any API call */
      resetApi();
      result = await releaseRun(revs.v070, t010, t010.sha);
      if (result.ok) failures.push('publish-release accepted version 0.7.0-rc.1');
      mention('bad version', result.stderr, ['0.7.0-rc.1', 'plain x.y.z']);
      if (requestLog.length) failures.push('publish-release bad version called GitHub');

      /* 0.0.0 never releases and calls nobody */
      resetApi();
      result = await releaseRun(revs.base, t000, t000.sha);
      if (!result.ok) failures.push(`publish-release 0.0.0 failed:\n${result.stderr.trim()}`);
      mention('0.0.0', result.stdout, ['0.0.0']);
      if (requestLog.length) failures.push('publish-release 0.0.0 called GitHub');

      /* no version change, and a version whose release exists already: left untouched, green */
      const published = tag => ({ id: 902, tag_name: tag, draft: false, body: 'already published', assets: [], html_url: `https://github.com/public/ma/releases/tag/${tag}` });
      resetApi({ releases: [published('v0.1.0')] });
      let before = JSON.stringify(serverState.releases);
      result = await releaseRun(revs.noChange, t010, t010.sha);
      if (!result.ok) failures.push(`publish-release no-change failed:\n${result.stderr.trim()}`);
      mention('no change', result.stdout, ['v0.1.0', 'already published', 'untouched']);
      noWrites('no change');
      if (JSON.stringify(serverState.releases) !== before) failures.push('publish-release no-change changed the existing release');

      resetApi({ releases: [published('v0.2.0'), {
        id: 920, tag_name: 'v0.2.0', draft: true, assets: [], upload_url: uploadUrl(920),
        html_url: 'https://github.com/public/ma/releases/tag/v0.2.0',
      }] });
      before = JSON.stringify(serverState.releases);
      result = await releaseRun(revs.v020, t020, t020.sha);
      if (!result.ok) failures.push(`publish-release existing release failed:\n${result.stderr.trim()}`);
      mention('existing release', result.stdout, ['v0.2.0', 'already published', 'untouched']);
      noWrites('existing release');
      if (JSON.stringify(serverState.releases) !== before) failures.push('publish-release existing release or stray draft beside it changed');

      /* missing notes: fail before any write */
      resetApi();
      result = await releaseRun(revs.v030, t030, t030.sha);
      if (result.ok) failures.push('publish-release accepted a version with no notes');
      mention('missing notes', result.stderr, ['no release notes', 'releases/0.3.0.md']);
      noWrites('missing notes');

      /* wrong checksum: local mismatch never writes; uploaded mismatch does not publish */
      resetApi();
      result = await releaseRun(revs.v040, t040, '0'.repeat(64));
      if (result.ok) failures.push('publish-release accepted a tarball whose sha256 did not match');
      mention('local wrong checksum', result.stderr, ['tarball sha256', 'expected']);
      noWrites('local wrong checksum');
      resetApi({ wrongDigest: true });
      result = await releaseRun(revs.v040, t040, t040.sha);
      if (result.ok) failures.push('publish-release published after a wrong uploaded sha256');
      mention('uploaded wrong checksum', result.stderr, ['sha256', 'expected']);
      if (requestLog.some(r => r.method === 'PATCH' && /\/(\d+)$/.test(r.path) && JSON.parse(r.body.toString() || '{}').draft === false)) {
        failures.push('publish-release published despite a wrong checksum');
      }
      const unpublished = serverState.releases.find(r => r.tag_name === 'v0.4.0');
      if (!unpublished || unpublished.draft !== true) failures.push('publish-release wrong checksum did not leave the draft unpublished');

      /* a leftover draft with another file is deleted and replaced by a fresh draft from this commit */
      resetApi({ releases: [{
        id: 905, tag_name: 'v0.5.0', draft: true, upload_url: uploadUrl(905),
        html_url: 'https://github.com/public/ma/releases/tag/v0.5.0',
        assets: [{ id: 9051, name: 'ma-0.5.0.tgz', size: 1, digest: `sha256:${'2'.repeat(64)}` }],
      }] });
      result = await releaseRun(revs.v050, t050, t050.sha);
      if (!result.ok) failures.push(`publish-release leftover draft failed:\n${result.stderr.trim()}`);
      const replaced = serverState.releases.find(r => r.tag_name === 'v0.5.0' && r.draft === false);
      if (serverState.releases.length !== 1) failures.push(`publish-release leftover draft left ${serverState.releases.length} releases`);
      if (!replaced || replaced.id === 905) failures.push('publish-release did not replace the leftover draft with a fresh release');
      if (!replaced?.assetBytes || !replaced.assetBytes.equals(readFileSync(t050.file))) failures.push('publish-release replacement uploaded the wrong bytes');
      const deleteAt = requestLog.findIndex(r => r.method === 'DELETE' && r.path === '/repos/public/ma/releases/905');
      const recreateAt = requestLog.findIndex(r => r.method === 'POST' && r.path === '/repos/public/ma/releases');
      const reuploadAt = requestLog.findIndex(r => r.method === 'POST' && r.path.startsWith('/uploads/'));
      const republishAt = requestLog.findIndex(r => r.method === 'PATCH' && r.path.startsWith('/repos/public/ma/releases/'));
      if (!(deleteAt !== -1 && recreateAt > deleteAt && reuploadAt > recreateAt && republishAt > reuploadAt)) {
        failures.push(`publish-release leftover draft was not deleted, then recreated, uploaded and published: ${requestLog.map(r => `${r.method} ${r.path}`).join(' -> ')}`);
      }

      /* a tarball that tries to run something: refused, nothing in it runs, no writes */
      const hookRan = join(releaseWork, 'evil-release-hook-ran');
      const tEvil = makeTarball('0.6.0', 'ma-evil-0.6.0.tgz', dir => {
        const hooks = join(dir, 'package', '.git', 'hooks');
        mkdirSync(hooks, { recursive: true });
        const hook = join(hooks, 'pre-push');
        writeFileSync(hook, `#!/bin/sh\necho ran > "${hookRan}"\n`);
        chmodSync(hook, 0o755);
      });
      resetApi();
      result = await releaseRun(revs.v060, tEvil, tEvil.sha);
      if (result.ok) failures.push('publish-release accepted a tarball with package/.git');
      mention('tarball with hook', result.stderr, ['refused path']);
      if (existsSync(hookRan)) failures.push('publish-release ran a hook from a tarball');
      noWrites('tarball with hook');
    } finally {
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(resolve));
    }
  }

  console.log(`check-package: npm package from a fresh checkout, ${packed.size} files`);
} finally { rmSync(work, { recursive: true, force: true }); }
if (failures.length) { console.error(`check-package:\n  ${failures.join('\n  ')}`); process.exit(1); }
console.log('check-package: prepack builds dist/, every export is in and resolves from the package, and it installs offline with git unavailable');
