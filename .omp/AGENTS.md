# max-personal-site

## Verification

- `node --test tests/site.test.mjs`: starts an isolated local HTTP server and verifies the published root route serves the Chinese portfolio content.
- `node scripts/serve.mjs`: serves the static site for the visual smoke path; inspect it through `skill://omp-chrome` at `http://127.0.0.1:4173/`.

## Resume

- `resume/max-wang-resume.md` is the source of truth; the homepage cards and the PDF follow it.
- `node scripts/resume-pdf.mjs`: rebuilds `resume/max-wang-resume.pdf` from the Markdown (needs `wkhtmltopdf` and PingFang TC). Rerun it after every edit to the Markdown; the site test fails when the PDF was built from an older version.
