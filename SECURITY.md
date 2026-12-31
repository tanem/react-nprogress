# Security Policy

## Supported versions

Only the latest release is supported. Fixes land on `master` and go out in the
next release; there are no backports to earlier versions.

## Scope

In scope:

- The code published to npm as `@tanem/react-nprogress`.
- The build and release workflows in this repository, where a flaw could affect
  the published package.

Out of scope:

- Vulnerabilities in development dependencies that don't affect the published
  package, which has no runtime dependencies.
- Vulnerabilities in React or React DOM. Please report those to the
  [React project](https://github.com/react/react/security/policy).
- The projects in `examples/`, which are for demonstration only.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's
[private vulnerability reporting](https://github.com/tanem/react-nprogress/security/advisories/new)
rather than opening a public issue.

Expect an initial response within a week. If the report is accepted you'll be
credited in the advisory unless you'd rather not be.
