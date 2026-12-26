# ma.prol.etari.at

ma's site: the homepage (`site/`), the docs (`docs/`, at `/docs/`) and the Storybook (`storybook/`,
at `/storybook/`), built into `dist-site/` by one command:

```sh
npm ci && (cd storybook && npm ci)
npm run site          # npm run build (dist/), then scripts/site.mjs; --no-storybook leaves it out
```

The pages' scripts are bundled (lit included) and the docs' import map, which only `npm run serve`
needs, is taken out, so the site is served with a CSP that allows no inline script or style. The
build refuses a page with an inline script or `style` attribute. The Storybook's generated pages
need inline scripts and styles, so `/storybook/` has a looser CSP of its own (`ma.caddy`).

## How it goes live

1. A merge to main runs `.mf/workflows/site.yml`: it builds the site and publishes `site.tar.gz`,
   with its sha256, as version `<commit>` of the package `ma-site`.
2. On the server, `ma-site-fetch.timer` runs `ma-site-fetch` every 5 minutes: it takes the newest
   version, checks its sha256, unpacks it into `/srv/ma-site/versions/<commit>` and switches
   `/srv/ma-site/current` to it in one step. It keeps the three newest.
3. Caddy serves `/srv/ma-site/current` (`ma.caddy`), open to anyone.

Roll back by hand: `sudo -u ma-site ln -sfn versions/<commit> /srv/ma-site/.c && sudo -u ma-site mv -T /srv/ma-site/.c /srv/ma-site/current`
(the next new build moves it forward again).

The script, its units and the Caddy configuration here are the maintainers' own setup.
