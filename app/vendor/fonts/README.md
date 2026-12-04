# Fonts, vendored

This folder holds the app’s font,
[Quicksand](https://fonts.google.com/specimen/Quicksand), which
`app/styles/main.css` loads through an `@font-face` rule. The app loads
nothing from Google at runtime: the files were downloaded once, and
[ADR 002](../../../adr/002-quicksand-font.md) records the approval.

The files are stored exactly as downloaded, never modified, because the
licence’s Reserved Font Name is “Quicksand”. Each therefore has one
checksum. The `.woff2` file is binary and is never printed in a session.

- **Version:** Google’s file version `v37`
- **Downloaded:** 29 November 2026
- **Licence:** [SIL Open Font License 1.1](https://openfontlicense.org/),
  in `quicksand/OFL.txt`

## Files

- `quicksand/quicksand-latin.woff2`: one variable font, the Latin subset,
  which the app uses at weights 500 and 700
  - From:
    `https://fonts.gstatic.com/s/quicksand/v37/6xKtdSZaM9iE8KbpRA_hK1QNYuDyPw.woff2`
  - Size: 28,336 bytes
  - SHA-256:
    `1b092c711df1c7ad200c2bc73305c792315ff882adbac925d79fb432bc0673c3`
- `quicksand/OFL.txt`
  - From:
    `https://raw.githubusercontent.com/google/fonts/main/ofl/quicksand/OFL.txt`
  - SHA-256:
    `14d28541780d90f6577bb7abcc6f005bf6969614294e75c82abb8758a696ad46`

## Upgrading

Never edit a file here. To upgrade, fetch both files afresh, update this
file and ADR 002, and check the page.

These files came unchanged from sdf-cake on 4 December 2026.
