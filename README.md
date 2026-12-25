# Divelore website

The website for Divelore, the dive log for iPhone, iPad, Mac and Apple Watch, live at
[divelore.app](https://divelore.app). The site is one dive: the page starts at the surface, goes down
to 32 metres, comes back to a safety stop for the price, and ends on the beach.

It's a plain Jekyll site that GitHub Pages builds on every push to `main`. No build step; npm is only for the tests.

```
bundle install && bundle exec jekyll serve      # local preview at http://localhost:4000
scripts/test.sh                                 # everything below, before a push
```

## Tests

A push to `main` is live a minute later, so run `scripts/test.sh` first. It builds the site as GitHub does, then:

- **`tests/unit`** reads every page in every language as built: links, files, headings, titles and descriptions,
  language links, structured data, sitemap, words and their placeholders, colour contrast. It also runs the sea life
  search, the planner and the first-visit language choice on their own.
- **`tests/browser`** uses the site as a visitor would, in Chrome, Firefox and Safari's engines, on a computer, an
  iPhone, an iPad and an Android phone: every demo, form, menu and page, with a bad signal, a refusing server, no
  JavaScript, less motion, a lost graphics card, and an accessibility check. Nothing reaches our servers. Any script
  error, console warning, missing file or call to a stranger fails the test it happens in.

```
scripts/test.sh unit                            # under a minute
scripts/test.sh quick                           # and one browser
scripts/test.sh browser --project=safari -g support
KEEP_BUILD=1 scripts/test.sh browser            # the build already in _site
LIVE=1 npm --prefix tests run live              # the real site, after a push
```

The browsers come from `npx --prefix tests playwright install`. A fixed bug gets a test that failed before the fix.

## Where things are

| What | Where |
| --- | --- |
| Product name, store links, prices, support address, API | `_config.yml` |
| Words, in every language | `_data/i18n/<code>.yml` (English is the source; `*word*` in a title is the yellow word) |
| Languages and their URLs | `_data/languages.yml` (the menu is `_includes/lang-menu.html`; the links at the foot of each page, for search engines too, `_includes/lang-list.html`) |
| The date search engines are told the pages last changed | `updated` in `_config.yml`: raise it when words or pages change |
| Every feature, its chapter, icon and order | `_data/features.yml` (the words are in the i18n file under the same id) |
| Home page | `_layouts/home.html`, its tiles in `_includes/bento.html`, demos in `assets/js/home.js` |
| Feature list and chapters | `_layouts/features.html`, `_layouts/chapter.html` |
| Sea life explorer | `_layouts/sealife.html`, `assets/js/sealife.js`, search in `assets/js/catalogue.js` |
| Hand signals | `_layouts/signals.html`, `assets/js/signals.js`, list in `_data/signals.yml` |
| Support, privacy, terms, licence, credits | `_includes/pages/*.html` in `_layouts/doc.html` |
| Head, bar, depth rope | `_layouts/base.html`; the beach footer is `_includes/beach.html` |
| The living sea (water and swimming animals, WebGL 2) | `assets/js/sea.js` |
| The sea's surface at the top of the home page (a looping film) | `assets/sea`, played by `assets/js/surface.js`, made by `scripts/waves` |
| App Store links with campaign and UTM tags | `_includes/store-url.html` |

### The sea

A section says what the water behind it looks like: `data-water style="--w1:#top;--w2:#bottom;--depth:18"`.
`sea.js` blends those as you scroll and draws light, surface and particles to match. Without WebGL 2,
or without a graphics card, the same two colours are a plain gradient and the animals are pictures. An animal is `{% include swim.html name="manta" class="s-top" %}`:
CSS places it. `sea.js` can bend the picture so it swims, but that is switched off (`SWIM`): the animals are still pictures.
It also draws a few slow bubbles. Reduce Motion stops everything.
On a phone there's no room beside the words, so each animal is in the flow of the page with a stretch of open water of its own
(end of `site.css`): a new one needs a phone width there, and `phone.spec.mjs` fails if anything touches it.

### The surface

The top of the home page is a film, not live drawing: 12 seconds of a lens half under water, traced by
`scripts/waves/render.sh` on a Mac (Metal; about 15 minutes). `wide` is for screens wider than tall, `tall` for phones
and upright tablets, each as HEVC (`-hevc`, small and 10-bit) and H.264 (for browsers without it), with a still of the
first frame. The still shows first and stays for Reduce Motion, data saving, slow connections and Low Power Mode.
`.surface` in the CSS hangs it so the film's waterline is at the hero's `--line`; the film runs a second past its loop
so two players can cross over without the hiccup browsers make when they loop a video.

### Pictures

`_data/media.yml` lists every swimming animal, photo, device screenshot, widget and card scene.
`scripts/media.py` cuts and sizes them (its header has the usage), so swapping a screenshot is one line
there and one run. `scripts/catalogue.py` writes the species data and pictures in `assets/data` and
`assets/sealife` from the app's species pack, and `scripts/handsignals.sh` the clips.
`scripts/small.py` makes the half-size
copies (`-s.webp`) of the animals and signals that phones get. `scripts/render-images.mjs` draws the share image and icons.

## Languages

After changing English, `python3 scripts/translate.py out <code>` lists only the strings that language still
needs. `search_words` are what people type into the sea life search, in every common form; animals' names come
from the app's species pack (`assets/data/n/<code>.json`), with the home page's in `animals`.

Every page body lives once; a language only adds its words and some front-matter stubs. To add one:
`python3 scripts/translate.py out > en.json`, translate the values, `python3 scripts/translate.py in <code> <file>`,
`scripts/new-language.sh <code>`, set `enabled: true` in `_data/languages.yml`, then `python3 scripts/check-i18n.py` (same keys, list lengths and placeholders
as English). Every later change to `en.yml` goes into all the others in the same commit.

## Launch day

In `_config.yml` set `store.live: true`. The "coming soon" buttons become Apple's localised badge
(`assets/img/badges/`), and Safari shows its Smart App Banner.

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

Visits and page errors go to our own anonymous statistics, without cookies, so there is no cookie banner.

`divelore.app` stays the marketing site. If Divelore gets a web app, it goes on its own subdomain
(`app.divelore.app`) and deploys separately.

## Credits

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), SIL Open Font License,
self-hosted. Species pictures, photos, data and software are credited on `/licence/` and `/credits/`.
