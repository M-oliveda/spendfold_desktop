# Third-party notices

This repository's source code is licensed under `AGPL-3.0-only` (see [`LICENSE`](./LICENSE)). Third-party code and documents included in it keep their original license, and their notices are listed here. The machine-readable split is in [`REUSE.toml`](./REUSE.toml).

## Included code and documents

| Item                                                                                                                      | Where in this repository                                                                                                                                                                    | License    | Copyright                                                    |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| [origin-ui](https://github.com/M-oliveda/origin-ui_web) design specification (release 1.3.1)                              | `DESIGN.md`                                                                                                                                                                                 | MIT        | Copyright (c) 2026 Mauricio Oliveda                          |
| [origin-ui](https://github.com/M-oliveda/origin-ui_web) components and tokens (release 1.3.1), adapted for Electron       | the files under `src/renderer/src/components/ui/` listed in `REUSE.toml`, `src/renderer/src/lib/button-variants.ts`, `src/renderer/src/lib/utils.ts`, `src/renderer/src/styles/globals.css` | MIT        | Copyright (c) 2026 Mauricio Oliveda                          |
| [shadcn/ui](https://github.com/shadcn-ui/ui) `tailwind.css` variants and utility (shadcn 4.1.0)                           | `src/renderer/src/styles/globals.css`                                                                                                                                                       | MIT        | Copyright (c) 2023 shadcn                                    |
| Docker default seccomp profile ([moby/profiles](https://github.com/moby/profiles) commit `9ee3204f`), with one added rule | `docker/seccomp-electron.json`                                                                                                                                                              | Apache-2.0 | Copyright (c) Docker, Inc. and the Moby project contributors |

The seccomp profile is used only to run the Linux end-to-end tests in Docker and is not part of the application. It is distributed under the Apache License 2.0 (full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)); the added rule is marked by its `comment` field.

The origin-ui specification and components, and the shadcn/ui rules, are distributed under the MIT License (full text in [`LICENSES/MIT.txt`](./LICENSES/MIT.txt)):

```text
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Dependencies

The npm packages that end up in the built application are listed here with their licenses. The same list will be shown in the app's About screen (Phase 10). Every dependency must use a license compatible with `AGPL-3.0-only`. Development tools (build, lint and test packages) are not distributed and are not listed.

| Package                                                                                                                                                                          | Version                        | License                     | Copyright                                                                                                               | Where it ships                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [Electron](https://github.com/electron/electron)                                                                                                                                 | 45.7.0                         | MIT                         | Copyright (c) Electron contributors, GitHub Inc.                                                                        | The runtime (installers, Phase 3)               |
| [React](https://github.com/facebook/react)                                                                                                                                       | 19.3.1                         | MIT                         | Copyright (c) Meta Platforms, Inc. and affiliates                                                                       | Renderer bundle                                 |
| [React DOM](https://github.com/facebook/react)                                                                                                                                   | 19.3.1                         | MIT                         | Copyright (c) Meta Platforms, Inc. and affiliates                                                                       | Renderer bundle                                 |
| [scheduler](https://github.com/facebook/react) (React DOM dependency)                                                                                                            | 0.28.0                         | MIT                         | Copyright (c) Meta Platforms, Inc. and affiliates                                                                       | Renderer bundle                                 |
| [React Router](https://github.com/remix-run/react-router)                                                                                                                        | 8.5.4                          | MIT                         | Copyright (c) React Training LLC, Remix Software Inc., Shopify Inc.                                                     | Renderer bundle                                 |
| [@remix-run/route-pattern](https://github.com/remix-run/remix) (React Router dependency)                                                                                         | 0.22.1                         | MIT                         | Copyright (c) Shopify Inc.                                                                                              | Renderer bundle                                 |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) (generated CSS)                                                                                                      | 4.3.5                          | MIT                         | Copyright (c) Tailwind Labs, Inc.                                                                                       | Renderer stylesheet                             |
| [Zod](https://github.com/colinhacks/zod)                                                                                                                                         | 4.6.7                          | MIT                         | Copyright (c) 2025 Colin McDonnell                                                                                      | Main and renderer bundles                       |
| [better-sqlite3-multiple-ciphers](https://github.com/m4heshd/better-sqlite3-multiple-ciphers), installed as `better-sqlite3`, with SQLite3MultipleCiphers and SQLite compiled in | 13.2.0                         | MIT (SQLite: public domain) | Copyright (c) 2021-2026 Mahesh Bandara Wijerathna; Copyright (c) 2017 Joshua Wise; Copyright (c) 2019-2026 Ulrich Telle | Main process (native, Node-API prebuilt binary) |
| [node-addon-api](https://github.com/nodejs/node-addon-api) (better-sqlite3-multiple-ciphers dependency, build headers)                                                           | 8.9.2                          | MIT                         | Copyright (c) 2017 Node.js API collaborators                                                                            | Main process (installed, not loaded at runtime) |
| [Drizzle ORM](https://github.com/drizzle-team/drizzle-orm)                                                                                                                       | 0.45.4                         | Apache-2.0                  | Copyright Drizzle Team                                                                                                  | Main process                                    |
| [@node-rs/argon2](https://github.com/napi-rs/node-rs) and its per-platform binary packages (`@node-rs/argon2-<platform>-<arch>`)                                                 | 2.2.2                          | MIT                         | Copyright (c) 2020-present LongYinan                                                                                    | Main process (native, Node-API prebuilt binary) |
| [cookie-es](https://github.com/unjs/cookie-es) (React Router dependency)                                                                                                         | 3.1.1                          | MIT                         | Copyright (c) 2012-2014 Roman Shtylman                                                                                  | Renderer bundle                                 |
| [i18next](https://github.com/i18next/i18next)                                                                                                                                    | 27.2.11                        | MIT                         | Copyright (c) 2011-present i18next                                                                                      | Main and renderer bundles                       |
| [react-i18next](https://github.com/i18next/react-i18next)                                                                                                                        | 18.0.3                         | MIT                         | Copyright (c) 2015-present i18next                                                                                      | Renderer bundle                                 |
| [TanStack Query](https://github.com/TanStack/query) (`@tanstack/react-query`)                                                                                                    | 5.108.7                        | MIT                         | Copyright (c) 2021-present Tanner Linsley                                                                               | Renderer bundle                                 |
| [@tanstack/query-core](https://github.com/TanStack/query) (TanStack Query dependency)                                                                                            | 5.108.7                        | MIT                         | Copyright (c) 2021-present Tanner Linsley                                                                               | Renderer bundle                                 |
| [TanStack Table](https://github.com/TanStack/table) (`@tanstack/react-table`)                                                                                                    | 9.3.1                          | MIT                         | Copyright (c) 2016 Tanner Linsley                                                                                       | Renderer bundle                                 |
| [@tanstack/table-core](https://github.com/TanStack/table) (TanStack Table dependency)                                                                                            | 9.3.1                          | MIT                         | Copyright (c) 2016 Tanner Linsley                                                                                       | Renderer bundle                                 |
| [@tanstack/react-store](https://github.com/TanStack/store) (TanStack Table dependency)                                                                                           | 0.11.4                         | MIT                         | Copyright (c) 2021 Tanner Linsley                                                                                       | Renderer bundle                                 |
| [@tanstack/store](https://github.com/TanStack/store) (TanStack Table dependency)                                                                                                 | 0.11.3                         | MIT                         | Copyright (c) 2021 Tanner Linsley                                                                                       | Renderer bundle                                 |
| [Base UI](https://github.com/mui/base-ui) (`@base-ui/react`)                                                                                                                     | 1.9.0                          | MIT                         | Copyright (c) 2019 Material-UI SAS                                                                                      |
| [@base-ui/utils](https://github.com/mui/base-ui) (Base UI dependency)                                                                                                            | 0.5.0                          | MIT                         | Copyright (c) 2019 Material-UI SAS                                                                                      |
| [Floating UI](https://github.com/floating-ui/floating-ui) (`@floating-ui/react-dom`, `dom`, `core`, `utils`; Base UI dependencies)                                               | 2.1.9 / 1.8.0 / 1.8.0 / 0.2.12 | MIT                         | Copyright (c) 2021-present Floating UI contributors                                                                     |
| [Reselect](https://github.com/reduxjs/reselect) (Base UI dependency)                                                                                                             | 5.3.0                          | MIT                         | Copyright (c) 2015-2018 Reselect Contributors                                                                           |
| [use-sync-external-store](https://github.com/facebook/react) (Base UI dependency)                                                                                                | 1.7.0                          | MIT                         | Copyright (c) Meta Platforms, Inc. and affiliates.                                                                      |
| [@babel/runtime](https://github.com/babel/babel) (Base UI dependency)                                                                                                            | 7.29.17                        | MIT                         | Copyright (c) 2014-present Sebastian McKenzie and other contributors                                                    |
| [class-variance-authority](https://github.com/joe-bell/cva)                                                                                                                      | 0.7.1                          | Apache-2.0                  | Copyright Joe Bell                                                                                                      |
| [clsx](https://github.com/lukeed/clsx)                                                                                                                                           | 2.1.1                          | MIT                         | Copyright (c) Luke Edwards                                                                                              |
| [tailwind-merge](https://github.com/dcastil/tailwind-merge)                                                                                                                      | 3.7.3                          | MIT                         | Copyright (c) 2021 Dany Castillo                                                                                        |
| [Lucide](https://github.com/lucide-icons/lucide) (`lucide-react`)                                                                                                                | 1.91.0                         | ISC                         | Copyright (c) 2026 Lucide Icons and Contributors                                                                        |
| [tw-animate-css](https://github.com/Wombosvideo/tw-animate-css) (generated CSS)                                                                                                  | 1.4.0                          | MIT                         | Copyright (c) 2025 Wombosvideo                                                                                          |
| [Zustand](https://github.com/pmndrs/zustand)                                                                                                                                     | 5.1.0                          | MIT                         | Copyright (c) 2019 Paul Henschel                                                                                        |
| [React Hook Form](https://github.com/react-hook-form/react-hook-form) (`react-hook-form`)                                                                                        | 7.93.0                         | MIT                         | Copyright (c) 2019-present Beier(Bill) Luo                                                                              |
| [React Hook Form resolvers](https://github.com/react-hook-form/resolvers) (`@hookform/resolvers`)                                                                                | 7.0.16                         | MIT                         | Copyright (c) 2019-present Beier(Bill) Luo                                                                              |
| [@standard-schema/utils](https://github.com/standard-schema/standard-schema) (resolvers dependency)                                                                              | 0.3.0                          | MIT                         | Copyright (c) 2024 Fabian Hiller                                                                                        |
| [React DayPicker](https://github.com/gpbl/react-day-picker) (`react-day-picker`)                                                                                                 | 10.0.3                         | MIT                         | Copyright (c) 2014-2026 Giampaolo Bellavite and contributors                                                            | Renderer bundle                                 |
| [date-fns](https://github.com/date-fns/date-fns) (React DayPicker dependency)                                                                                                    | 4.4.0                          | MIT                         | Copyright (c) 2021 Sasha Koss and Lesha Koss                                                                            | Renderer bundle                                 |
| [@date-fns/tz](https://github.com/date-fns/tz) (React DayPicker dependency)                                                                                                      | 1.5.0                          | MIT                         | Copyright (c) 2024 Sasha Koss                                                                                           | Renderer bundle                                 |
| [PDF.js](https://github.com/mozilla/pdf.js) (`pdfjs-dist`, development dependency bundled by Vite; its optional `@napi-rs/canvas` is not shipped)                                | 6.5.438                        | Apache-2.0                  | Copyright Mozilla Foundation and PDF.js contributors                                                                    | Renderer bundle (lazy chunk and worker)         |
| [Space Grotesk](https://github.com/floriankarsten/space-grotesk) font, through `@fontsource-variable/space-grotesk` (bundled font files)                                         | 5.3.1                          | OFL-1.1                     | Copyright 2020 The Space Grotesk Project Authors                                                                        |
| [html-parse-stringify](https://github.com/i18next/html-parse-stringify) (react-i18next dependency)                                                                               | 4.0.1                          | MIT                         | Copyright (c) 2025 Henrik Joreteg                                                                                       | Renderer bundle                                 |
| [Winston](https://github.com/winstonjs/winston)                                                                                                                                  | 3.19.0                         | MIT                         | Copyright (c) 2010 Charlie Robbins                                                                                      | Main process                                    |
| [winston-transport](https://github.com/winstonjs/winston-transport)                                                                                                              | 4.9.0                          | MIT                         | Copyright (c) 2015 Charlie Robbins & the contributors                                                                   | Main process                                    |
| [winston-daily-rotate-file](https://github.com/winstonjs/winston-daily-rotate-file)                                                                                              | 5.0.0                          | MIT                         | Copyright (c) 2015-2024 winstonjs                                                                                       | Main process                                    |
| [logform](https://github.com/winstonjs/logform) (Winston dependency)                                                                                                             | 2.7.0                          | MIT                         | Copyright (c) 2017 Charlie Robbins & the Contributors                                                                   | Main process                                    |
| [triple-beam](https://github.com/winstonjs/triple-beam) (Winston dependency)                                                                                                     | 1.4.1                          | MIT                         | Copyright (c) 2017 winstonjs                                                                                            | Main process                                    |
| [@colors/colors](https://github.com/DABH/colors.js) (Winston dependency)                                                                                                         | 1.6.0                          | MIT                         | Copyright (c) Marak Squires                                                                                             | Main process                                    |
| [@dabh/diagnostics](https://github.com/DABH/diagnostics) (Winston dependency)                                                                                                    | 2.0.9                          | MIT                         | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors                                                  | Main process                                    |
| [@so-ric/colorspace](https://github.com/so-ric/colorspace) (Winston dependency)                                                                                                  | 1.1.6                          | MIT                         | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors                                                  | Main process                                    |
| [color](https://github.com/Qix-/color) (Winston dependency)                                                                                                                      | 5.0.3                          | MIT                         | Copyright (c) 2012 Heather Arthur                                                                                       | Main process                                    |
| [color-convert](https://github.com/Qix-/color-convert) (Winston dependency)                                                                                                      | 3.1.3                          | MIT                         | Copyright (c) 2011-2016 Heather Arthur                                                                                  | Main process                                    |
| [color-name](https://github.com/colorjs/color-name) (Winston dependency)                                                                                                         | 2.1.1                          | MIT                         | Copyright (c) 2015 Dmitry Ivanov                                                                                        | Main process                                    |
| [color-string](https://github.com/Qix-/color-string) (Winston dependency)                                                                                                        | 2.1.4                          | MIT                         | Copyright (c) 2011 Heather Arthur                                                                                       | Main process                                    |
| [enabled](https://github.com/3rd-Eden/enabled) (Winston dependency)                                                                                                              | 2.0.0                          | MIT                         | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors                                                  | Main process                                    |
| [fn.name](https://github.com/3rd-Eden/fn.name) (Winston dependency)                                                                                                              | 1.1.0                          | MIT                         | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors                                                  | Main process                                    |
| [kuler](https://github.com/3rd-Eden/kuler) (Winston dependency)                                                                                                                  | 2.0.0                          | MIT                         | Copyright 2014 Arnout Kazemier                                                                                          | Main process                                    |
| [one-time](https://github.com/3rd-Eden/one-time) (Winston dependency)                                                                                                            | 1.0.0                          | MIT                         | Copyright (c) 2015 Unshift.io, Arnout Kazemier, the Contributors                                                        | Main process                                    |
| [text-hex](https://github.com/3rd-Eden/text-hex) (Winston dependency)                                                                                                            | 1.0.0                          | MIT                         | Copyright (c) 2014-2015 Arnout Kazemier                                                                                 | Main process                                    |
| [async](https://github.com/caolan/async) (Winston dependency)                                                                                                                    | 3.2.6                          | MIT                         | Copyright (c) 2010-2018 Caolan McMahon                                                                                  | Main process                                    |
| [fecha](https://github.com/taylorhakes/fecha) (Winston dependency)                                                                                                               | 4.2.3                          | MIT                         | Copyright (c) 2015 Taylor Hakes                                                                                         | Main process                                    |
| [is-stream](https://github.com/sindresorhus/is-stream) (Winston dependency)                                                                                                      | 2.0.1                          | MIT                         | Copyright (c) Sindre Sorhus                                                                                             | Main process                                    |
| [ms](https://github.com/vercel/ms) (Winston and debug dependency)                                                                                                                | 2.1.3                          | MIT                         | Copyright (c) 2020 Vercel, Inc.                                                                                         | Main process                                    |
| [safe-stable-stringify](https://github.com/BridgeAR/safe-stable-stringify) (Winston dependency)                                                                                  | 2.5.0                          | MIT                         | Copyright (c) Ruben Bridgewater                                                                                         | Main process                                    |
| [stack-trace](https://github.com/felixge/node-stack-trace) (Winston dependency)                                                                                                  | 0.0.10                         | MIT                         | Copyright (c) 2011 Felix Geisendörfer                                                                                   | Main process                                    |
| [readable-stream](https://github.com/nodejs/readable-stream) (Winston dependency)                                                                                                | 3.6.2                          | MIT                         | Copyright Node.js contributors; Copyright Joyent, Inc. and other Node contributors                                      | Main process                                    |
| [string_decoder](https://github.com/nodejs/string_decoder) (Winston dependency)                                                                                                  | 1.4.0                          | MIT                         | Copyright Node.js contributors; Copyright Joyent, Inc. and other Node contributors                                      | Main process                                    |
| [safe-buffer](https://github.com/feross/safe-buffer) (Winston dependency)                                                                                                        | 5.2.1                          | MIT                         | Copyright (c) Feross Aboukhadijeh                                                                                       | Main process                                    |
| [inherits](https://github.com/isaacs/inherits) (Winston dependency)                                                                                                              | 2.0.4                          | ISC                         | Copyright (c) Isaac Z. Schlueter                                                                                        | Main process                                    |
| [util-deprecate](https://github.com/TooTallNate/util-deprecate) (Winston dependency)                                                                                             | 1.0.2                          | MIT                         | Copyright (c) 2014 Nathan Rajlich                                                                                       | Main process                                    |
| [file-stream-rotator](https://github.com/rogerc/file-stream-rotator) (winston-daily-rotate-file dependency)                                                                      | 0.6.1                          | MIT                         | Copyright (c) 2022 Roger Castells                                                                                       | Main process                                    |
| [Moment.js](https://github.com/moment/moment) (file-stream-rotator dependency)                                                                                                   | 2.31.0                         | MIT                         | Copyright (c) OpenJS Foundation and other contributors                                                                  | Main process                                    |
| [object-hash](https://github.com/puleos/object-hash) (winston-daily-rotate-file dependency)                                                                                      | 3.0.0                          | MIT                         | Copyright (c) 2014 object-hash contributors                                                                             | Main process                                    |
| [electron-updater](https://github.com/electron-userland/electron-builder)                                                                                                        | 6.8.11                         | MIT                         | Copyright (c) 2015 Loopline Systems                                                                                     | Main process (updates)                          |
| [builder-util-runtime](https://github.com/electron-userland/electron-builder) (electron-updater dependency)                                                                      | 9.7.0                          | MIT                         | Copyright (c) 2015 Loopline Systems                                                                                     | Main process (updates)                          |
| [fs-extra](https://github.com/jprichardson/node-fs-extra) (electron-updater dependency)                                                                                          | 10.1.0                         | MIT                         | Copyright (c) 2011-2017 JP Richardson                                                                                   | Main process (updates)                          |
| [graceful-fs](https://github.com/isaacs/node-graceful-fs) (fs-extra dependency)                                                                                                  | 4.2.12                         | BlueOak-1.0.0               | Isaac Z. Schlueter, Ben Noordhuis, and contributors                                                                     | Main process (updates)                          |
| [jsonfile](https://github.com/jprichardson/node-jsonfile) (fs-extra dependency)                                                                                                  | 6.2.1                          | MIT                         | Copyright (c) 2012-2015 JP Richardson                                                                                   | Main process (updates)                          |
| [universalify](https://github.com/RyanZim/universalify) (fs-extra dependency)                                                                                                    | 2.0.1                          | MIT                         | Copyright (c) 2017 Ryan Zimmerman                                                                                       | Main process (updates)                          |
| [js-yaml](https://github.com/nodeca/js-yaml) (electron-updater dependency)                                                                                                       | 4.3.3                          | MIT                         | Copyright (C) 2011-2015 by Vitaly Puzrin                                                                                | Main process (updates)                          |
| [argparse](https://github.com/nodeca/argparse) (js-yaml dependency)                                                                                                              | 2.0.1                          | Python-2.0                  | Copyright (c) 2001-2020 Python Software Foundation; Copyright (c) 2020 argparse.js authors                              | Main process (updates)                          |
| [lazy-val](https://github.com/develar/lazy-val) (electron-updater dependency)                                                                                                    | 1.0.5                          | MIT                         | Vladimir Krivosheev                                                                                                     | Main process (updates)                          |
| [lodash.escaperegexp](https://github.com/lodash/lodash) (electron-updater dependency)                                                                                            | 4.1.2                          | MIT                         | Copyright jQuery Foundation and other contributors                                                                      | Main process (updates)                          |
| [lodash.isequal](https://github.com/lodash/lodash) (electron-updater dependency)                                                                                                 | 4.5.0                          | MIT                         | Copyright JS Foundation and other contributors                                                                          | Main process (updates)                          |
| [semver](https://github.com/npm/node-semver) (electron-updater dependency)                                                                                                       | 7.7.4                          | ISC                         | Copyright (c) Isaac Z. Schlueter and Contributors                                                                       | Main process (updates)                          |
| [tiny-typed-emitter](https://github.com/binier/tiny-typed-emitter) (electron-updater dependency)                                                                                 | 2.1.0                          | MIT                         | Copyright (c) 2020 Zurab Benashvili                                                                                     | Main process (updates)                          |
| [debug](https://github.com/debug-js/debug) (builder-util-runtime dependency)                                                                                                     | 4.4.3                          | MIT                         | Copyright (c) 2014-2017 TJ Holowaychuk                                                                                  | Main process (updates)                          |
| [sax](https://github.com/isaacs/sax-js) (builder-util-runtime dependency)                                                                                                        | 1.6.1                          | BlueOak-1.0.0               | Isaac Z. Schlueter and contributors                                                                                     | Main process (updates)                          |

`graceful-fs` and `sax` use the Blue Oak Model License 1.0.0, and `argparse` the Python Software Foundation License 2.0; both are permissive and compatible with `AGPL-3.0-only`. electron-updater runs only in installed staging and production builds (MASTERPLAN 4.12).

Drizzle ORM is distributed under the Apache License 2.0 (full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)). SQLite, compiled into the SQLite3MultipleCiphers binary, is in the public domain.

Electron bundles Chromium and Node.js, whose own notices ship with every Electron build (`LICENSES.chromium.html`) and stay in the installers.

The Space Grotesk font files are bundled with the app (`font-src 'self'`, MASTERPLAN 4.1) and distributed under the SIL Open Font License 1.1:

```text
Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
