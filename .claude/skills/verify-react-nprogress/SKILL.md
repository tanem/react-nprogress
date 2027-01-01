---
name: verify-react-nprogress
description: Checks react-nprogress in a real browser through its examples. Use before opening a PR that touches src/, examples/, dependencies or the build, and to see an example running against the local code.
---

# Verify react-nprogress

`npm test` runs in jsdom, which has no layout or paint, and never opens an example. `npm run verify` packs the working tree, installs that tarball into a copy of every example, and opens each built example in Chromium.

The examples have no lock files, so this runs unpinned third-party code on your machine. Run it where that is acceptable, or leave it to the `examples` job in CI.

## Run it

```
npm run verify
npm run verify -- plain-js react-router
```

Then look at `verify-results/screenshots/<example>.png` for each example your change affects. Each is taken part way through a run, so it should show a bar. A pass means the assertions held, not that the page looks right. For a failure, the output names a trace, and `verify-results/report` has the whole run.

`scripts/verify.mjs` explains how it works. The assertions are in `test/examples.test.ts`, which fails when an example has no entry, so a new example needs one there that asserts what the example exists to show. The tests stop the page's clock and move it themselves, so never wait for a length of real time in one.

## Look at one example

```
npm run verify -- --serve react-router
```

This stays in the foreground, so run it in the background and wait for the `Serving at` line. Open the URL it prints with whatever browser tool you have, and use the page as a reader of the example would. The bar runs at its real speed here, which the tests never see. A console 404 for `favicon.ico` is only the browser asking for one. It serves a copy, so restart it after an edit. Interrupt it when you are done, which also removes the copy.

## Evidence for the PR

- **`src/`, build output, `package.json` exports or a runtime dependency**: the result of a full `npm run verify`, and what you saw in the examples that use the changed behaviour.
- **A bug fix that a browser can show**: also a check that fails without the fix, and the failure it gave.
- **One example**: the result for that example, what its screenshot shows, and the CodeSandbox check below.
- **Every example, or their dependencies**: a full run, and the CodeSandbox check below for at least one.
- **Docs, or jsdom tests only**: nothing from here.

## CodeSandbox

CodeSandbox blocks automated browsers, so a person has to do this in their own Chrome. Once the branch is pushed, give them `https://codesandbox.io/p/devbox/github/tanem/react-nprogress/tree/<branch>/examples/<example>` and ask whether the preview renders. Until they answer, say in the PR that it has not been checked. The sandbox installs `@tanem/react-nprogress@latest`, so it shows that the example opens there, not that unreleased library code works.
