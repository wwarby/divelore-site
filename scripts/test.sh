#!/usr/bin/env bash
# Builds the site as GitHub Pages does and tests it: scripts/test.sh [unit|browser|quick] [playwright options]
#   (nothing)  everything: every page as built, then every browser
#   unit       the built pages, the words and the search, in seconds
#   quick      unit, then the browser tests in one browser
#   browser    the browser tests only, such as: scripts/test.sh browser --project=safari -g support
set -euo pipefail
cd "$(dirname "$0")/.."
what="${1:-all}"; [ $# -gt 0 ] && shift
export JEKYLL_NO_BUNDLER_REQUIRE=true LANG=C.UTF-8 LC_ALL=C.UTF-8 JEKYLL_ENV=production
if [ -n "${KEEP_BUILD:-}" ] && [ -f _site/index.html ]; then echo "Testing the build already in _site"
elif jekyll _3.10.0_ --version >/dev/null 2>&1; then jekyll _3.10.0_ build --quiet
else BUNDLE_GEMFILE=Gemfile bundle exec jekyll build --quiet; fi
[ -d tests/node_modules ] || npm --prefix tests ci
[ "$what" = browser ] || npm --prefix tests run -s unit
case "$what" in
  unit) ;;
  quick) npm --prefix tests run -s browser -- --project=desktop --grep-invert @exhaustive "$@" ;;
  *) npm --prefix tests run -s browser -- "$@" ;;
esac
