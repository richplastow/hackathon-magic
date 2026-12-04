# ADR 002: Self-host Quicksand as the app’s font

- **Status:** accepted, 4 December 2026, adopted from sdf-cake’s ADR 002
  (accepted 29 November 2026)
- **Decided by:** the Lead Developer, who approved the dependency on
  29 November 2026

## Context

The app’s text was set in `system-ui`, so it looked different on every
device. The Lead Developer wants one rounded, friendly face throughout.
[Quicksand](https://fonts.google.com/specimen/Quicksand) fits, and is
licensed under the
[SIL Open Font License 1.1](https://openfontlicense.org/), which allows
self-hosting. A font is a new dependency, so CLAUDE.md’s
[Absolute minimum dependencies](../CLAUDE.md#critical-absolute-minimum-dependencies)
asks for this record.

## Decision

Vendor one variable Latin WOFF2 of Quicksand, weights 500 to 700, under
`app/vendor/fonts/quicksand/`, beside its `OFL.txt`. The app’s text uses
weight 500, and its headings weight 700, with `system-ui` as the fallback.

- **Google is only the one-off download source.** Google (United States)
  hosts the file at `fonts.gstatic.com`. It was fetched once, and the app
  never loads anything from Google at runtime, so no visitor’s address
  reaches Google.
- **The files are unmodified.** The licence’s Reserved Font Name is
  “Quicksand”, so the files are stored exactly as served. Their source URLs,
  version, download date and SHA-256 checksums are in
  `app/vendor/fonts/README.md`.

## Alternatives considered

- **Load from Google Fonts at runtime.** Sends every visitor’s address to a
  US service. Rejected.
- **Stay with `system-ui`.** No dependency, but the look varies by device.
  Rejected by the Lead Developer.

## Consequences

- The page downloads about 28 KB of font. `font-display: swap` shows the
  fallback font first. The page preloads the font file.
- Latin-extended and Vietnamese glyphs, and the key caps’ arrows, fall back
  to `system-ui`.
- Quicksand has no italic, so italic text is synthesised.
- An upgrade is a deliberate step: fetch the files afresh and update
  `app/vendor/fonts/README.md`.
