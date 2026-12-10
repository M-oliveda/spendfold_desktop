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

| Package                                                                                  | Version | License | Copyright                                                           | Where it ships                    |
| ---------------------------------------------------------------------------------------- | ------- | ------- | ------------------------------------------------------------------- | --------------------------------- |
| [Electron](https://github.com/electron/electron)                                         | 45.7.0  | MIT     | Copyright (c) Electron contributors, GitHub Inc.                    | The runtime (installers, Phase 3) |
| [React](https://github.com/facebook/react)                                               | 19.3.1  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                   | Renderer bundle                   |
| [React DOM](https://github.com/facebook/react)                                           | 19.3.1  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                   | Renderer bundle                   |
| [scheduler](https://github.com/facebook/react) (React DOM dependency)                    | 0.28.0  | MIT     | Copyright (c) Meta Platforms, Inc. and affiliates                   | Renderer bundle                   |
| [React Router](https://github.com/remix-run/react-router)                                | 8.5.4   | MIT     | Copyright (c) React Training LLC, Remix Software Inc., Shopify Inc. | Renderer bundle                   |
| [@remix-run/route-pattern](https://github.com/remix-run/remix) (React Router dependency) | 0.22.1  | MIT     | Copyright (c) Shopify Inc.                                          | Renderer bundle                   |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) (generated CSS)              | 4.3.5   | MIT     | Copyright (c) Tailwind Labs, Inc.                                   | Renderer stylesheet               |
| [Zod](https://github.com/colinhacks/zod)                                                 | 4.6.7   | MIT     | Copyright (c) 2025 Colin McDonnell                                  | Main and renderer bundles         |

Electron bundles Chromium and Node.js, whose own notices ship with every Electron build (`LICENSES.chromium.html`) and stay in the installers.
