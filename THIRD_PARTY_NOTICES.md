# Third-party notices

This repository's source code is licensed under `AGPL-3.0-only` (see [`LICENSE`](./LICENSE)). Third-party code and documents included in it keep their original license, and their notices are listed here. The machine-readable split is in [`REUSE.toml`](./REUSE.toml).

## Included code and documents

| Item                                                                                                                      | Where in this repository       | License    | Copyright                                                    |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------- | ------------------------------------------------------------ |
| [origin-ui](https://github.com/M-oliveda/origin-ui_web) design specification (release 1.3.1)                              | `DESIGN.md`                    | MIT        | Copyright (c) 2026 Mauricio Oliveda                          |
| Docker default seccomp profile ([moby/profiles](https://github.com/moby/profiles) commit `9ee3204f`), with one added rule | `docker/seccomp-electron.json` | Apache-2.0 | Copyright (c) Docker, Inc. and the Moby project contributors |

The seccomp profile is used only to run the Linux end-to-end tests in Docker and is not part of the application. It is distributed under the Apache License 2.0 (full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)); the added rule is marked by its `comment` field.

The origin-ui specification is distributed under the MIT License (full text in [`LICENSES/MIT.txt`](./LICENSES/MIT.txt)):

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

| Package                                                                                                     | Version | License | Copyright                                                                          | Where it ships                    |
| ----------------------------------------------------------------------------------------------------------- | ------- | ------- | ---------------------------------------------------------------------------------- | --------------------------------- |
| [Electron](https://github.com/electron/electron)                                                            | 45.7.0  | MIT     | Copyright (c) Electron contributors, GitHub Inc.                                   | The runtime (installers, Phase 3) |
| [React](https://github.com/facebook/react)                                                                  | 19.3.1  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                                  | Renderer bundle                   |
| [React DOM](https://github.com/facebook/react)                                                              | 19.3.1  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                                  | Renderer bundle                   |
| [scheduler](https://github.com/facebook/react) (React DOM dependency)                                       | 0.28.0  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                                  | Renderer bundle                   |
| [React Router](https://github.com/remix-run/react-router)                                                   | 8.5.4   | MIT     | Copyright (c) React Training LLC, Remix Software Inc., Shopify Inc.                | Renderer bundle                   |
| [@remix-run/route-pattern](https://github.com/remix-run/remix) (React Router dependency)                    | 0.22.1  | MIT     | Copyright (c) Shopify Inc.                                                         | Renderer bundle                   |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) (generated CSS)                                 | 4.3.5   | MIT     | Copyright (c) Tailwind Labs, Inc.                                                  | Renderer stylesheet               |
| [Zod](https://github.com/colinhacks/zod)                                                                    | 4.6.7   | MIT     | Copyright (c) 2025 Colin McDonnell                                                 | Main and renderer bundles         |
| [cookie-es](https://github.com/unjs/cookie-es) (React Router dependency)                                    | 3.1.1   | MIT     | Copyright (c) 2012-2014 Roman Shtylman                                             | Renderer bundle                   |
| [i18next](https://github.com/i18next/i18next)                                                               | 27.2.11 | MIT     | Copyright (c) 2011-present i18next                                                 | Main and renderer bundles         |
| [react-i18next](https://github.com/i18next/react-i18next)                                                   | 18.0.3  | MIT     | Copyright (c) 2015-present i18next                                                 | Renderer bundle                   |
| [TanStack Query](https://github.com/TanStack/query) (`@tanstack/react-query`)                               | 5.108.7 | MIT     | Copyright (c) 2021-present Tanner Linsley                                          | Renderer bundle                   |
| [@tanstack/query-core](https://github.com/TanStack/query) (TanStack Query dependency)                       | 5.108.7 | MIT     | Copyright (c) 2021-present Tanner Linsley                                          | Renderer bundle                   |
| [html-parse-stringify](https://github.com/i18next/html-parse-stringify) (react-i18next dependency)          | 4.0.1   | MIT     | Copyright (c) 2025 Henrik Joreteg                                                  | Renderer bundle                   |
| [Winston](https://github.com/winstonjs/winston)                                                             | 3.19.0  | MIT     | Copyright (c) 2010 Charlie Robbins                                                 | Main process                      |
| [winston-transport](https://github.com/winstonjs/winston-transport)                                         | 4.9.0   | MIT     | Copyright (c) 2015 Charlie Robbins & the contributors                              | Main process                      |
| [winston-daily-rotate-file](https://github.com/winstonjs/winston-daily-rotate-file)                         | 5.0.0   | MIT     | Copyright (c) 2015-2024 winstonjs                                                  | Main process                      |
| [logform](https://github.com/winstonjs/logform) (Winston dependency)                                        | 2.7.0   | MIT     | Copyright (c) 2017 Charlie Robbins & the Contributors                              | Main process                      |
| [triple-beam](https://github.com/winstonjs/triple-beam) (Winston dependency)                                | 1.4.1   | MIT     | Copyright (c) 2017 winstonjs                                                       | Main process                      |
| [@colors/colors](https://github.com/DABH/colors.js) (Winston dependency)                                    | 1.6.0   | MIT     | Copyright (c) Marak Squires                                                        | Main process                      |
| [@dabh/diagnostics](https://github.com/DABH/diagnostics) (Winston dependency)                               | 2.0.9   | MIT     | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors             | Main process                      |
| [@so-ric/colorspace](https://github.com/so-ric/colorspace) (Winston dependency)                             | 1.1.6   | MIT     | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors             | Main process                      |
| [color](https://github.com/Qix-/color) (Winston dependency)                                                 | 5.0.3   | MIT     | Copyright (c) 2012 Heather Arthur                                                  | Main process                      |
| [color-convert](https://github.com/Qix-/color-convert) (Winston dependency)                                 | 3.1.3   | MIT     | Copyright (c) 2011-2016 Heather Arthur                                             | Main process                      |
| [color-name](https://github.com/colorjs/color-name) (Winston dependency)                                    | 2.1.1   | MIT     | Copyright (c) 2015 Dmitry Ivanov                                                   | Main process                      |
| [color-string](https://github.com/Qix-/color-string) (Winston dependency)                                   | 2.1.4   | MIT     | Copyright (c) 2011 Heather Arthur                                                  | Main process                      |
| [enabled](https://github.com/3rd-Eden/enabled) (Winston dependency)                                         | 2.0.0   | MIT     | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors             | Main process                      |
| [fn.name](https://github.com/3rd-Eden/fn.name) (Winston dependency)                                         | 1.1.0   | MIT     | Copyright (c) 2015 Arnout Kazemier, Martijn Swaagman, the Contributors             | Main process                      |
| [kuler](https://github.com/3rd-Eden/kuler) (Winston dependency)                                             | 2.0.0   | MIT     | Copyright 2014 Arnout Kazemier                                                     | Main process                      |
| [one-time](https://github.com/3rd-Eden/one-time) (Winston dependency)                                       | 1.0.0   | MIT     | Copyright (c) 2015 Unshift.io, Arnout Kazemier, the Contributors                   | Main process                      |
| [text-hex](https://github.com/3rd-Eden/text-hex) (Winston dependency)                                       | 1.0.0   | MIT     | Copyright (c) 2014-2015 Arnout Kazemier                                            | Main process                      |
| [async](https://github.com/caolan/async) (Winston dependency)                                               | 3.2.6   | MIT     | Copyright (c) 2010-2018 Caolan McMahon                                             | Main process                      |
| [fecha](https://github.com/taylorhakes/fecha) (Winston dependency)                                          | 4.2.3   | MIT     | Copyright (c) 2015 Taylor Hakes                                                    | Main process                      |
| [is-stream](https://github.com/sindresorhus/is-stream) (Winston dependency)                                 | 2.0.1   | MIT     | Copyright (c) Sindre Sorhus                                                        | Main process                      |
| [ms](https://github.com/vercel/ms) (Winston dependency)                                                     | 2.1.3   | MIT     | Copyright (c) 2020 Vercel, Inc.                                                    | Main process                      |
| [safe-stable-stringify](https://github.com/BridgeAR/safe-stable-stringify) (Winston dependency)             | 2.5.0   | MIT     | Copyright (c) Ruben Bridgewater                                                    | Main process                      |
| [stack-trace](https://github.com/felixge/node-stack-trace) (Winston dependency)                             | 0.0.10  | MIT     | Copyright (c) 2011 Felix Geisendörfer                                              | Main process                      |
| [readable-stream](https://github.com/nodejs/readable-stream) (Winston dependency)                           | 3.6.2   | MIT     | Copyright Node.js contributors; Copyright Joyent, Inc. and other Node contributors | Main process                      |
| [string_decoder](https://github.com/nodejs/string_decoder) (Winston dependency)                             | 1.4.0   | MIT     | Copyright Node.js contributors; Copyright Joyent, Inc. and other Node contributors | Main process                      |
| [safe-buffer](https://github.com/feross/safe-buffer) (Winston dependency)                                   | 5.2.1   | MIT     | Copyright (c) Feross Aboukhadijeh                                                  | Main process                      |
| [inherits](https://github.com/isaacs/inherits) (Winston dependency)                                         | 2.0.4   | ISC     | Copyright (c) Isaac Z. Schlueter                                                   | Main process                      |
| [util-deprecate](https://github.com/TooTallNate/util-deprecate) (Winston dependency)                        | 1.0.2   | MIT     | Copyright (c) 2014 Nathan Rajlich                                                  | Main process                      |
| [file-stream-rotator](https://github.com/rogerc/file-stream-rotator) (winston-daily-rotate-file dependency) | 0.6.1   | MIT     | Copyright (c) 2022 Roger Castells                                                  | Main process                      |
| [Moment.js](https://github.com/moment/moment) (file-stream-rotator dependency)                              | 2.31.0  | MIT     | Copyright (c) OpenJS Foundation and other contributors                             | Main process                      |
| [object-hash](https://github.com/puleos/object-hash) (winston-daily-rotate-file dependency)                 | 3.0.0   | MIT     | Copyright (c) 2014 object-hash contributors                                        | Main process                      |

Electron bundles Chromium and Node.js, whose own notices ship with every Electron build (`LICENSES.chromium.html`) and stay in the installers.
