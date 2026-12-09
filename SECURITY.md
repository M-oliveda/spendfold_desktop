# Security policy

## Supported versions

Only the latest release published on [GitHub Releases](https://github.com/M-oliveda/spendfold_desktop/releases) receives security fixes. Older releases, pre-releases (`vX.Y.Z-rc.N`) and preview or development builds from GitHub Actions are not patched.

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability** ([direct link](https://github.com/M-oliveda/spendfold_desktop/security/advisories/new)).

Please do **not** open a public issue, pull request or discussion for a security problem, and do not attach real expense data, databases, backups or recovery keys to a report.

Include, where you can:

- the Spendfold version and the operating system (with architecture);
- the affected screen, file or component;
- the steps to reproduce it, and what you expected to happen;
- the impact you believe it has.

## What to expect

This is a personal project maintained by one person. Reports are handled on a best-effort basis: you will get an acknowledgement in the advisory, followed by updates as the report is triaged and fixed. Fixes are released as a new version through the normal release process (Windows and Linux installs update automatically; macOS shows a notice with a link to the release), and the advisory is published once the fix is released.

## Scope

In scope: this repository, the installers attached to its GitHub releases, and the application's protection of the data it stores (database encryption, key wrapping, accounts, roles, sessions and auto-lock, the renderer sandbox and Content-Security-Policy, and the update check).

Out of scope:

- the operating-system warnings shown because the builds are unsigned (Windows SmartScreen, macOS Gatekeeper); this is a documented decision;
- attacks that need an already unlocked session, administrator or root access, or malware running as the same user;
- denial-of-service and volume testing, and social engineering;
- vulnerabilities in third-party software (Electron, Chromium, Node.js, the operating system, GitHub), which should be reported to those vendors, unless Spendfold uses it in an unsafe way.
