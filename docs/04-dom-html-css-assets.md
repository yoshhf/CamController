# 04 — DOM, HTML, CSS and Assets

## Entry document

`GET /doc/index.html` returns a minimal shell:

- `<div id="app">` mount point for the Vue application.
- Language bootstrap from `/doc/assert/Languages.json`.
- Runtime and vendor bundles referenced with content-hashed filenames.

## Static assets (observed)

| Path | Role | Approx size |
| --- | --- | --- |
| `/doc/Common/static/libs/vendor.js` | third-party libs | 380 KB |
| `/doc/Common/static/libs/vueDepends.js` | Vue + Element UI | 840 KB |
| `/doc/root-runtime.<hash>.js` | webpack runtime | 13 KB |
| `/doc/js/main_chunk.<hash>.js` | app core + endpoint table | 1.4 MB |
| `/doc/js/15_chunk.<hash>.js` | largest feature chunk | 700 KB |
| `/doc/js/12_chunk.<hash>.js` | PTZ capability bootstrap | 187 KB |
| `/doc/js/10_chunk.<hash>.js` | settings/features | 450 KB |
| `/doc/js/root-application_chunk.<hash>.js` | app shell | small |
| `/doc/js/thirdPardLib/hui_chunk.<hash>.js` | SDK helpers (WSDK_*) | 81 KB |

(Content hashes change between firmware builds; the table reflects this
device: V5.8.0 build 230519.)

## CSS

Element UI (`el-*` classes) plus app styles, injected from the vendor bundle
and page-level CSS. No external fonts or CDNs were observed; everything is
served from the camera itself. That is why the UI works on an isolated LAN.

## Why this matters for our app

- Endpoint paths and request body templates could be read straight out of
  `main_chunk` — see `05-javascript-analysis.md`. We used that instead of
  guessing.
- Nothing in the camera UI requires internet access, so the controller can be
  fully offline too.
