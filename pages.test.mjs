import {readFileSync, statSync} from 'node:fs'
import {expect, test} from 'vitest'

// Pages uploads the checked-in site directly, so test the actual bundle graph.
test('Pages serves the app, inference worker and model assets under /VisionAI/', () => {
  const base = new URL('https://srivachan-2.github.io/VisionAI/')
  function asset(path) {
    const url = new URL(path, base)
    expect(url.href.startsWith(base.href), url.href).toBe(true)
    const file = 'site/' + url.pathname.slice(base.pathname.length)
    expect(statSync(file).size).toBeGreaterThan(0)
    return file
  }
  function reference(source, pattern) {
    const match = source.match(pattern)
    expect(match, String(pattern)).toBeTruthy()
    return match[1]
  }

  const html = readFileSync('site/index.html', 'utf8')
  asset(reference(html, /href="([^"]+\.css)"/))
  const entry = new URL(reference(html, /src="([^"]+\.js)"/), base)
  const app = readFileSync(asset(entry), 'utf8')
  const workerPath = reference(app, /new Worker\(new URL\("([^"]+\.js)"/)
  const worker = readFileSync(asset(new URL(workerPath, entry)), 'utf8')
  for (const pattern of [/"([^"]*assets\/[^"]+\.wasm)"/, /"([^"]*yolox_nano\.onnx)"/]) {
    const path = reference(worker, pattern)
    expect(path).toMatch(/^\/VisionAI\//)
    asset(path)
  }
  const prefix = reference(worker, /fetch\("([^"]*everyday-)"\+[^+]+\+"\.bin"/)
  expect(prefix).toBe('/VisionAI/everyday-')
  for (let i = 0; i < 8; i++) asset(prefix + i + '.bin')
})
