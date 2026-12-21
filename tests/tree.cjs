// Run against a private export created by genesis tree view. No server or fixture.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

async function exercise(browser, url, viewport) {
  const context = await browser.newContext({ viewport, offline: true, reducedMotion: 'reduce' })
  try {
    const errors = []
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', () => errors.push('script'))
    page.on('request', r => {
      if (r.url() !== url && !r.url().startsWith('data:')) errors.push('request')
    })
    await page.goto(url)
    await page.evaluate(() => document.fonts.ready)
    const key = name => page.keyboard.press(name)
    const active = () => page.locator('#readout h2').innerText()
    const story = page.locator('#story')
    const home = await active()
    assert.equal(home, 'Engineering')
    await key('ArrowLeft')
    assert.notEqual(await active(), home)
    await key('Escape')
    await key('Enter')
    assert.equal(await active(), 'Hill climbing')
    await key('/')
    await page.locator('#skyQuery').fill('Writing')
    await key('Enter')
    await page.locator('#tome').waitFor({ state: 'hidden' })
    assert.notEqual(await active(), 'Hill climbing')

    await page.locator('#identity').click()
    await story.waitFor()
    assert.equal(await story.locator('[data-sky=connect]').count(), 0)
    if (await story.locator('.cardLink').count()) {
      await story.locator('.cardLink').first().click()
      await key('Enter')
      await story.getByText('Comparisons', { exact: true }).waitFor()
    }
    await key('Escape')
    const trials = page.getByRole('button', { name: 'Trials', exact: true })
    if (await trials.isVisible()) {
      await trials.click()
      assert.equal(await story.locator('.followup').count(), 0)
      const note = await page.evaluate(() => {
        const active = document.querySelector('#story [data-trial][aria-pressed=true]')
        return JSON.parse(document.getElementById('data').textContent).study.tasks[active.dataset.trial].retrospective
      })
      await story.getByRole('button', { name: 'Reveal scores' }).click()
      await story.getByText('Blind review', { exact: true }).waitFor()
      if (note) {
        assert.equal(await story.locator('.followup h3').textContent(), note.title)
        assert.equal(await story.locator('.followup a[rel~="noreferrer"]').count(), note.sources.length)
      }
    }
    assert.deepEqual(errors, [])
    console.log('Verified offline navigation at ' + viewport.width + ' × ' + viewport.height)
  } finally {
    await context.close()
  }
}

async function main() {
  if (!process.argv[2]) throw Error('Supply the path of a local Genesis HTML export.')
  const url = pathToFileURL(resolve(process.argv[2])).href
  const browser = await chromium.launch({ executablePath: process.env.GENESIS_TEST_CHROMIUM })
  try {
    await exercise(browser, url, { width: 1440, height: 900 })
    await exercise(browser, url, { width: 390, height: 844 })
  } finally { await browser.close() }
}
main().catch(e => { console.error(e.message); process.exitCode = 1 })
