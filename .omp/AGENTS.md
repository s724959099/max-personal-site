# max-personal-site

## Verification

- `node --test tests/site.test.mjs`: starts an isolated local HTTP server and verifies the published root route serves the Chinese portfolio content.
- `node scripts/serve.mjs`: serves the static site for the visual smoke path; inspect it through `skill://omp-chrome` at `http://127.0.0.1:4173/`.
- A push also refuses a new or rewritten test that never failed (`skill://red-proof`), and a changed page without an acceptance film under `acceptance/` (`skill://acceptance-film`).

## Resume

- `resume/max-wang-resume.md` is the source of truth; the homepage cards and the PDF follow it.
- `node scripts/resume-pdf.mjs`: rebuilds `resume/max-wang-resume.pdf` from the Markdown plus the four project documents (needs `wkhtmltopdf` and PingFang TC). Rerun it after every edit to either; the site test fails when the PDF was built from an older version.

## Project pages

- `projects/<slug>.md` is the source of truth for the four own projects; the site page and the PDF chapter both render from it. A document without an architecture diagram, three decisions with reasons, a measurement table and its limits does not build.
- `node scripts/build-projects.mjs`: rebuilds `projects/<slug>.html`. Rerun it, then `node scripts/resume-pdf.mjs`, after every edit to a project document or picture.
- `projects/sources/` holds the published originals; commit ids, private repository links and host locations stay out (the site test checks).
