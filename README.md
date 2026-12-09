# Divelore website

The website for Divelore, the dive log for iPhone, iPad, Apple Watch and Android, live at
[divelore.app](https://divelore.app). It's in the app's "Shotline" style: the home page is one dive,
from the sunlit surface down to the seabed, with a depth gauge that follows your scroll.

It's a plain Jekyll site that Vercel builds on every push to `main` (pull requests get preview
deployments). The layout follows [sunnyputt-site](https://github.com/wwarby/sunnyputt-site) and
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
(CORS), so on preview deployments it fails over to the email link.

## Hosting

Vercel project `divelore-site` (team william-warby-s-projects), linked to this repo. Vercel detects
Jekyll from `vercel.json`, runs `bundle install` and `bundle exec jekyll build`, and serves `_site/`.

| Domain | What it does |
| --- | --- |
| `divelore.app` | The site |
| `www.divelore.app` | 308 redirect to `divelore.app` |
| `divelore.wwarby.com` | 308 redirect to `divelore.app` (CNAME on Cloudflare to Vercel, DNS only) |

Web Analytics, Speed Insights and Sentry error reporting (project `divelore-site`) are on, all
cookie-free, so there is no cookie banner. The deployment retention policy is 1 day for every type,
and old deployments are deleted after each release, so only the live build is kept (see `CLAUDE.md`).

`divelore.app` is the marketing site. If Divelore gets a web app, it goes on its own subdomain
(`app.divelore.app`) as a separate Vercel project, so the two deploy independently.

## Credits

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), SIL Open Font License,
self-hosted. Sea life photos from Wikimedia Commons, credited on `/credits/`. World map from
[Natural Earth](https://www.naturalearthdata.com), public domain.
