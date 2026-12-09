# Divelore website

The marketing site for Divelore at https://divelore.app: plain Jekyll 4, built and hosted by Vercel
(team `william-warby-s-projects`, project `divelore-site`). Every push to `main` deploys to
production; pull requests get preview deployments. Hosting, domains and DNS are in `README.md`.

## Rules

- **Keep only the latest Vercel deployment.** Old builds once filled William's Vercel storage, and
  he doesn't want a build history. After every release (a merge to `main` that reaches production),
  delete every other deployment of this project, previews and failed builds included, so only the
  live production deployment remains. The project's retention policy is set to 1 day for every
  deployment type as a backstop, so anything missed expires on its own; don't raise it.
- **No cookie banner.** Only cookieless, personal-data-free tools: Vercel Web Analytics, Speed
  Insights and Sentry error reporting (`_layouts/base.html`, `_includes/sentry.html`). Sentry runs
  errors-only and storage-free: no tracing, replay, sessions, logs, PII, cookies, localStorage or
  sessionStorage. Don't add anything that sets cookies, stores identifiers or loads trackers.
- `divelore.app` stays the marketing site. A future web app goes on `app.divelore.app` as its own
  Vercel project.
- Self-hosted fonts and assets only. The one external script is Sentry's loader from its EU CDN.
- **Words live in `_data/i18n/`.** Never put visible text in a layout. A change to `en.yml` goes into
  every other enabled language in the same PR; `python3 scripts/check-i18n.py` must pass.
- **Shotline design.** Follow the app's handoff tokens (ink #06213F, sun #FFD23F, white cards on
  water, the rope). Text sits straight on the water only in the light zones (ink) or from #1677C6
  down (white); mid-blue zones put text on white cards. Every text pair passes WCAG AA (check with
  axe), and everything that moves stops under Reduce Motion.
- **Honest marketing.** Only claim what the app does now; check the app repo when in doubt. No fake
  urgency, fake reviews or "most popular" badges. Use Apple's and Google's badges only once the app is
  live (`store.live`); never the Apple logo on its own.
- Feature branches and PRs, conventional commits.
