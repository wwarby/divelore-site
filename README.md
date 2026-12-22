# Divelore website

The website for Divelore, the dive log for iPhone, iPad, Apple Watch and Android, live at
[divelore.app](https://divelore.app). It's in the app's "Shotline" style: the home page is one dive,
from the sunlit surface down to the seabed, with a depth gauge that follows your scroll.

It's a plain Jekyll site that GitHub Pages builds on every push to `main`. The layout follows [sunnyputt-site](https://github.com/wwarby/sunnyputt-site) and
[rainbow-yatzy-site](https://github.com/wwarby/rainbow-yatzy-site).

```
bundle install && bundle exec jekyll serve      # local preview at http://localhost:4000
```

## Where things are

| What | Where |
| --- | --- |
| Product name, store links, prices, support address, API | `_config.yml` |
| Words, in every language | `_data/i18n/<code>.yml` (English is the source) |
| Languages and their URLs | `_data/languages.yml` (only English is enabled so far) |
| Home page (all sections) | `_layouts/home.html`, phone mock-ups in `_includes/screens/` |
| Support, privacy, terms, photo credits | `_includes/pages/*.html`, one stub per language in `<slug>/<page>/index.html` |
| Head, nav, depth gauge, footer | `_layouts/base.html` |
| Styles, scripts | `assets/css/site.css`, `assets/js/site.js` |
| App icon, favicons, share image | `assets/img/icon.svg` (the app's "Through the mask" master), `scripts/render-images.mjs` |
| Sea life cut-outs and photos | `assets/img/species/`, `assets/img/photos/`, credits in `_data/species.yml` (`scripts/species.py`) |
| World map | `assets/img/world-dots.svg` (`scripts/render-map.mjs`) |
| Passkeys for the apps | `.well-known/apple-app-site-association`, `.well-known/assetlinks.json` |

## Languages

Every page body lives once; a language only adds its words and some front-matter stubs. To add one:
`scripts/new-language.sh <code>`, translate `_data/i18n/<code>.yml`, set `enabled: true` in
`_data/languages.yml`, then `python3 scripts/check-i18n.py` (same keys, list lengths and placeholders
as English). Every later change to `en.yml` goes into all the others in the same PR.

## Launch day

In `_config.yml` set `store.live: true` and `store.app_id: 6844255225`. The "coming soon" pills
become Apple's and Google's localised badges (`assets/img/badges/`), and Safari shows its Smart App
Banner. Add the Play signing key fingerprint to `android.sha256` once Play Console shows it.

## Support form

The form on `/support/` posts to the Divelore API (`POST /v1/support` in the app repo's `server/`),
which emails `support@divelore.app` with the sender as Reply-To. Only `https://divelore.app` may post
(CORS), so on a local preview it fails over to the email link.

## Hosting

GitHub Pages builds `main` with its own Jekyll (3.10, whatever the `Gemfile` says) and serves it at the
domain in `CNAME`. There's nothing to deploy by hand and no preview deployments: check changes locally.

| Domain | What it does |
| --- | --- |
| `divelore.app` | The site: CNAME (flattened) on Cloudflare to `wwarby.github.io`, DNS only so GitHub can renew the certificate |
| `www.divelore.app` | The same CNAME; GitHub redirects it to `divelore.app` |
| `divelore.wwarby.com` | 301 redirect to `divelore.app`, a Cloudflare redirect rule on the wwarby.com zone (proxied) |

Visits are counted by our own anonymous statistics and errors by Sentry (project `divelore-site`), both
cookie-free, so there is no cookie banner.

`divelore.app` stays the marketing site. If Divelore gets a web app, it goes on its own subdomain
(`app.divelore.app`) and deploys separately.

## Credits

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), SIL Open Font License,
self-hosted. Sea life photos from Wikimedia Commons, credited on `/credits/`. World map from
[Natural Earth](https://www.naturalearthdata.com), public domain.
