// Run through `npm run verify`, which builds the examples these tests open.
import { expect, type Locator, type Page, test as base } from '@playwright/test'
import fs from 'fs'
import path from 'path'

import { serveExample } from '../scripts/serve-example.mjs'

interface Context {
  open: () => Promise<void>
  page: Page
}

// Loads the example, then asserts what it exists to show. Each check ends part
// way through a second run, so that its screenshot has a bar in it.
type Check = (context: Context) => Promise<void>

// The bar only moves when a test moves the page's clock, which `open` stops.
// That clock paints a frame every 16ms, and the library acts on the first frame
// after its delay, then starts the next delay on the frame after that. So this
// is the time in which a delay of `duration` always ends exactly once.
const cycle = (duration: number) => (Math.floor(duration / 16) + 2) * 16

const hidden = { opacity: 0 }
const finishing = { opacity: 1, position: 1000 }
const finished = { opacity: 0, position: 1000 }
const at = (position: number) => ({ opacity: 1, position })

// Where the bar's leading edge is painted and how visible it is, once its
// transitions have run. Those run in real time, whatever the page's clock says.
const readBar = (bar: Locator) =>
  bar.evaluate(async (element) => {
    let opacity = 1
    for (let node: Element | null = element; node; node = node.parentElement) {
      await Promise.allSettled(
        node.getAnimations().map((animation) => animation.finished),
      )
      opacity *= Number(getComputedStyle(node).opacity)
    }
    const position = Math.round(element.getBoundingClientRect().right)
    return { opacity, position }
  })

const expectBar = (bar: Locator, expected: Partial<ReturnType<typeof at>>) =>
  expect.poll(() => readBar(bar)).toMatchObject(expected)

const inlineStyledBar = (parent: Locator | Page) =>
  parent.locator('[style*="margin-left"]')

// Starts a run, and follows the bar as it appears and moves forward.
const startRun = async (
  page: Page,
  bar: Locator,
  start: Locator,
  { easing = 'linear', incrementDuration = 200, positions = [180, 280] } = {},
) => {
  await expectBar(bar, hidden)
  const previousBar = await bar.elementHandle()
  await start.click()
  await expectBar(bar, at(80))
  // A bar that was kept would be seen sliding back from where it last was.
  expect(await previousBar!.evaluate((node) => node.isConnected)).toBe(false)
  await expect(bar).toBeVisible()
  await expect(bar).toBeInViewport()
  await expect(bar).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(bar).toHaveCSS('transition-duration', '0.2s')
  await expect(bar).toHaveCSS('transition-timing-function', easing)
  for (const position of positions) {
    await page.clock.runFor(cycle(incrementDuration))
    await expectBar(bar, at(position))
  }
}

// Follows the bar as it fills, then goes away.
const expectFinish = async (page: Page, bar: Locator) => {
  await expectBar(bar, finishing)
  await page.clock.runFor(cycle(200))
  await expectBar(bar, finished)
}

const checkButton = async (
  { open, page }: Context,
  bar: Locator,
  pace?: Parameters<typeof startRun>[3],
) => {
  await open()
  const start = page.getByRole('button', { name: 'Start' })
  await startRun(page, bar, start, pace)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expectFinish(page, bar)
  await startRun(page, bar, start, pace)
}

const checkOriginalDesign =
  (pace?: Parameters<typeof startRun>[3]): Check =>
  async (context) => {
    await checkButton(context, inlineStyledBar(context.page), pace)
    const spinner = context.page.locator('[style*="spinner"]')
    await expect(spinner).toBeVisible()
    // None, if the keyframes are missing.
    expect(await spinner.evaluate((node) => node.getAnimations().length)).toBe(
      1,
    )
  }

// Holds back whatever the browser requests for a route, until released.
const holdRoute = async (page: Page, name: string) => {
  const { promise, resolve } = Promise.withResolvers<void>()
  await page.route(
    ({ pathname }) => pathname.includes(name),
    async (route) => {
      await promise
      await route.continue()
    },
  )
  return resolve
}

const checkNext =
  (findBar: (page: Page) => Locator): Check =>
  async ({ open, page }) => {
    await open()
    const bar = findBar(page)
    // The server renders the idle bar.
    const html = await (await page.request.get(page.url())).text()
    expect(html).toMatch(/margin-left:\s*-100%/)

    const about = page.getByRole('link', { name: 'About' })
    // Until React has hydrated the link, clicking it would load a new page.
    await expect
      .poll(() =>
        about.evaluate((node) =>
          Object.keys(node).some((key) => key.startsWith('__reactProps')),
        ),
      )
      .toBe(true)

    const release = await holdRoute(page, 'about')
    await startRun(page, bar, about)
    await expect(page.getByText('Hello Next.js!')).toBeVisible()
    release()
    await expect(page.getByText('This is about Next.js!')).toBeVisible()
    await expect(page).toHaveURL(/\/about$/)
    await expectFinish(page, bar)

    await holdRoute(page, 'forever')
    await startRun(page, bar, page.getByRole('link', { name: 'Forever' }))
  }

const examples: Record<string, Check> = {
  'classic-020': async (context) => {
    // Its steps are random, up to 2%. This makes each one 1%.
    await context.page.addInitScript(() => (Math.random = () => 0.5))
    await checkOriginalDesign({
      easing: 'ease',
      incrementDuration: 800,
      positions: [90, 100],
    })(context)
  },
  'material-ui': async (context) => {
    const progressbar = context.page.getByRole('progressbar')
    await checkButton(context, progressbar.locator('.MuiLinearProgress-bar'))
    await expect(progressbar).toHaveAttribute('aria-valuenow', '28')
  },
  'multiple-instances': async ({ open, page }) => {
    await open()
    await expect(inlineStyledBar(page)).toHaveCount(2)
    const barA = inlineStyledBar(page).first()
    const barB = inlineStyledBar(page).last()
    const startA = page.getByRole('button', { name: 'Start A' })
    const startB = page.getByRole('button', { name: 'Start B' })

    await startRun(page, barA, startA)
    await expectBar(barB, hidden)
    await startRun(page, barB, startB)
    await expectBar(barA, at(360))

    await page.getByRole('button', { name: 'Stop A' }).click()
    await expectFinish(page, barA)
    await expectBar(barB, at(320))
    await startRun(page, barA, startA)
    await expectBar(barB, at(400))
  },
  'next-app-router': checkNext(inlineStyledBar),
  'next-pages-router': checkNext((page) => page.locator('.bar')),
  'original-design': checkOriginalDesign(),
  'plain-js': checkOriginalDesign(),
  'react-router': async ({ open, page }) => {
    await open()
    const bar = inlineStyledBar(page)
    const incomingRoute = page.locator('.fade-enter-active')
    const expectFadeIn = async (text: string) => {
      await expect(incomingRoute).toHaveCSS('transition-duration', '1s')
      await expect(incomingRoute).toHaveCSS('opacity', '1')
      // Fails if the outgoing route is on top, which would hide the fade.
      await incomingRoute.getByText(text).click({ trial: true })
    }

    await startRun(page, bar, page.getByRole('link', { name: 'Green' }))
    await expect(page).toHaveURL(/\/hsl\/120\/100\/40$/)
    await expectFadeIn('120, 100')

    // The bar runs until the route has finished entering, after 1200ms.
    await page.clock.runFor(1200 - 2 * cycle(200))
    await expect(incomingRoute).toHaveCount(0)
    await expectFinish(page, bar)

    await startRun(page, bar, page.getByRole('link', { name: 'Blue' }))
    await expect(page).toHaveURL(/\/rgb\/33\/150\/243$/)
    await expectFadeIn('33, 150, 243')
  },
  'render-props': checkOriginalDesign(),
}

const preparedDir = process.env.VERIFY_EXAMPLES_DIR
if (!preparedDir) {
  throw new Error('Run these with `npm run verify`, which builds the examples')
}

const test = base.extend<{ server: Awaited<ReturnType<typeof serveExample>> }>({
  // A fixture, so that the server is also stopped when a test times out. Each
  // example's test is titled with its name.
  // eslint-disable-next-line no-empty-pattern
  server: async ({}, provide, { title }) => {
    const server = await serveExample(path.join(preparedDir, title))
    await provide(server)
    await server.stop()
  },
})

test('every example has a check', () => {
  const directories = fs
    .readdirSync(path.join(__dirname, '..', 'examples'), {
      withFileTypes: true,
    })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  expect(Object.keys(examples).sort()).toEqual(directories.sort())
})

for (const name of fs.readdirSync(preparedDir)) {
  const check = examples[name]
  if (!check) {
    continue
  }

  test(name, async ({ page, server }, testInfo) => {
    const pathOf = (url: string) => url.replace(server.url, '/')
    const problems: string[] = []

    page.on('console', (message) => {
      if (message.type() === 'error') {
        const source = pathOf(message.location().url)
        problems.push(`console error: ${message.text()} ${source}`)
      }
    })
    page.on('pageerror', (error) => problems.push(`page error: ${error}`))
    page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText
      problems.push(`request failed: ${pathOf(request.url())} ${reason}`)
    })
    page.on('response', (response) => {
      if (response.status() >= 400) {
        problems.push(`${response.status()}: ${pathOf(response.url())}`)
      }
    })

    const open = async () => {
      await page.clock.install()
      await page.goto(server.url, { waitUntil: 'networkidle' })
      await page.clock.pauseAt(Date.now() + 1000)
    }

    try {
      await check({ open, page })
    } finally {
      // Soft, so that a failed check is reported along with these, which often
      // explain it.
      expect.soft(problems).toEqual([])
      const screenshot = `verify-results/screenshots/${name}.png`
      await testInfo.attach(name, {
        body: await page.screenshot({ path: screenshot }),
        contentType: 'image/png',
      })
    }
  })
}
