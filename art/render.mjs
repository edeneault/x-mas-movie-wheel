// Saves the wreath that paint.js draws. Run with: node art/render.mjs (needs Playwright's Chromium).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)('playwright')
const dir = new URL('../src/art/', import.meta.url)
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()
await page.addScriptTag({ content: readFileSync(new URL('paint.js', import.meta.url), 'utf8') })
for (const [name, w, h, draw, quality] of [
  ['wreath.webp', 1400, 1400, 'wreath(c, w)', 0.85],
]) {
  const url = await page.evaluate(
    ([w, h, draw, quality]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
      new Function('c', 'w', 'h', draw)(canvas.getContext('2d'), w, h)
      return canvas.toDataURL('image/webp', quality)
    },
    [w, h, draw, quality],
  )
  writeFileSync(new URL(name, dir), Buffer.from(url.split(',')[1], 'base64'))
}
await browser.close()
