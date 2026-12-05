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

1. A merge to main runs `.mf/workflows/site.yml` on mf: it builds the site and mf publishes
   `site.tar.gz` as version `<commit>` of the package `ma-site` (`mf package list ma-site`).
2. On the edge (the OVH box that serves *.prol.etari.at), `ma-site-fetch.timer` runs
   `ma-site-fetch` every 5 minutes: it asks mf (through forge.prol.etari.at) for the newest version,
   checks its sha256 against mf's record, unpacks it into `/srv/ma-site/versions/<commit>` and
   switches `/srv/ma-site/current` to it in one step. It keeps the three newest.
3. Caddy serves `/srv/ma-site/current` at ma.prol.etari.at (`ma.caddy`), open to anyone.

Roll back by hand: `sudo -u ma-site ln -sfn versions/<commit> /srv/ma-site/.c && sudo -u ma-site mv -T /srv/ma-site/.c /srv/ma-site/current`
(the next new build moves it forward again).

## Setting up the edge (once)

As a user with sudo on the edge, with this directory copied there:

```sh
sudo useradd --system --home /srv/ma-site --shell /usr/sbin/nologin ma-site
sudo install -d -o ma-site -g ma-site -m 755 /srv/ma-site
sudo install -d -m 750 -g ma-site /etc/ma-site
echo 'MF_URL=https://forge.prol.etari.at' | sudo tee /etc/ma-site/env >/dev/null
# A read-only token for repo ma, never printed: mint it where mf is reachable and pipe it in.
# It can't outlive the token that mints it (--expires: a time before that one's expiry).
#   mf token add --read-only --repos ma --agent ma-site --expires <time> \
#     | ssh <edge> 'sudo tee /etc/ma-site/token >/dev/null && sudo chgrp ma-site /etc/ma-site/token && sudo chmod 640 /etc/ma-site/token'
sudo install -m 755 ma-site-fetch /usr/local/bin/
sudo install -m 644 ma-site-fetch.service ma-site-fetch.timer /etc/systemd/system/
sudo install -m 644 ma.caddy /etc/caddy/sites.d/
sudo systemctl daemon-reload && sudo systemctl enable --now ma-site-fetch.timer
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```

The token in use expires on 2027-03-04 (`mf token list`: agent ma-site). Before then, mint a new
one the same way and revoke the old (`mf token revoke <id>`); until it is renewed, `journalctl -u
ma-site-fetch` shows 401s and the site stays on the last build it put live.

DNS: `ma.prol.etari.at` is a CNAME to `ovh.prol.etari.at` (EuroDNS, set by hand). Caddy gets its
certificate on the first request once the name resolves.
