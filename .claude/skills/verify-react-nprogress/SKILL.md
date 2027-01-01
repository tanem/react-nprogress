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
- **Docs, or jsdom tests only**: no run, just the line below saying that nothing visible changed.

Then show what changed on screen:

- **A visible change**: before and after screenshots of only the views that changed, side by side. A new view has no before.
- **Movement, such as an animation or a loading state**: a short video, only when a still image cannot show it.
- **Nothing visible changed**: no images, just one line saying so.

An attached image or video is public when the repository is, so attach only pictures of this repository's own examples. Do not commit them.

### Take the screenshots

Each run clears `verify-results`, so copy what you need to a folder outside the repository, `<media>` below. `mktemp -d` makes one. Commit your work, then run the same command on the base and on your branch:

```
git switch --detach "$(git merge-base origin/master HEAD)"
npm run verify -- plain-js
cp verify-results/screenshots/plain-js.png <media>/before.png
git switch -
npm run verify -- plain-js
cp verify-results/screenshots/plain-js.png <media>/after.png
```

If `package-lock.json` differs between the two, run `npm ci` after each switch. For a view the run does not capture, serve the example and use the commands below, with `screenshot --filename=<media>/after.png` in place of the video ones.

### Record a video

Serve the example as above, then run these together, so that the recording has no long waits in it:

```
npx --no-install playwright cli open <url>
npx --no-install playwright cli resize 1000 600
npx --no-install playwright cli video-start <media>/run.webm --size 1000x600
npx --no-install playwright cli click "text=Start"
sleep 2
npx --no-install playwright cli click "text=Stop"
sleep 1
npx --no-install playwright cli video-stop
npx --no-install playwright cli close
```

This uses the Chrome on your machine. If there is none, run `npx --no-install playwright install chromium` and add `--browser=chromium` to `open`. Watch the video before you attach it. Delete the `.playwright-cli` folder this leaves behind.

### Attach them

This needs `gh` 2.103 or later and write access to the repository. Write the description in `<media>/body.md`, with paths relative to that file:

```markdown
| Before | After |
| --- | --- |
| ![Blue bar](./before.png) | ![Red bar](./after.png) |

![Recording](./run.webm)
```

The text in the brackets is the alt text, so say what the image shows. Leave a blank line above and below the video, which is what makes it a player. `gh` uploads each file and replaces its path:

```
gh pr create --title "<title>" --label <label> --body-file <media>/body.md --attach <media>/before.png --attach <media>/after.png --attach <media>/run.webm
```

- **The PR already exists**: use `gh pr edit <number>` with the same `--body-file` and `--attach` flags. It replaces the whole description, so start from `gh pr view <number> --json body --jq .body`. Without `--body-file`, it adds the files to the end, and alt text goes after a `#`: `--attach '<media>/after.png#Red bar'`.
- **An upload fails**: if `gh` printed a PR URL, the PR exists without some of the files, so finish with `gh pr edit`. If not, fix the cause and create it again.
- **An older `gh`, or no write access**: upgrade `gh` if you can. From 2.99 it has `--attach`, but leaves these paths broken. Otherwise open the PR without the files, say in it that they are missing, and ask a person to drag them into the description in a browser.
- **Too large**: the limit is 10 MB for an image, and for a video on a free plan. Record less, or use a smaller `--size`.
- **Not a format GitHub shows**: it takes `.webm`, `.mp4` and `.mov`. If a video does not play, convert it with `ffmpeg -i run.webm -c:v libx264 -pix_fmt yuv420p run.mp4`.

Then open the PR page and check that every image shows and the video plays.

## CodeSandbox

CodeSandbox blocks automated browsers, so a person has to do this in their own Chrome. Once the branch is pushed, give them `https://codesandbox.io/p/devbox/github/tanem/react-nprogress/tree/<branch>/examples/<example>` and ask whether the preview renders. Until they answer, say in the PR that it has not been checked. The sandbox installs `@tanem/react-nprogress@latest`, so it shows that the example opens there, not that unreleased library code works.
