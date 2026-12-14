import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'

async function localServer(t, cwd = new URL('.', import.meta.url)) {
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  await new Promise(resolve => probe.close(resolve))

  const child = spawn(process.execPath, ['server.mjs'], {
    cwd,
    env: { ...process.env, NO_LOCAL_MODEL: '1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exit = once(child, 'exit')
  t.after(async () => {
    child.kill('SIGTERM')
    const force = setTimeout(() => child.kill('SIGKILL'), 2000)
    try { await exit } finally { clearTimeout(force) }
  })
  const base = 'http://127.0.0.1:' + port
  const ready = once(child.stdout, 'data', { signal: AbortSignal.timeout(15000) })
  const line = await Promise.race([ready, exit.then(() => null)])
  assert.ok(line && String(line[0]).includes(base), 'local server did not start')
  return base
}

test('local rehearsal HTTP interface', { timeout: 60000 }, async t => {
  const base = await localServer(t)
  const request = (path, options = {}) => fetch(base + path, {
    // On macOS a cold iCloud file may need to be downloaded on first read.
    signal: AbortSignal.timeout(15000), redirect: 'error', ...options,
  })
  const control = async (data, expected = 200, headers = {}) => {
    const response = await request('/control', {
      method: 'POST', headers: { origin: base, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(data),
    })
    assert.equal(response.status, expected)
    return response.json()
  }
  const state = async () => {
    const response = await request('/state')
    assert.equal(response.status, 200)
    return response.json()
  }

  await t.test('manual startup and settings only', async () => {
    const initial = await state()
    assert.equal(initial.running, false)
    assert.equal(initial.sharing, false)
    assert.equal(initial.mobile, false)
    assert.equal(initial.ai, 'unavailable')
    assert.equal(initial.current, null)
    await control({ op: 'comment', text: '初見です' }, 409)
    await control({ op: 'gift', gift: 'water' }, 409)
    await control({ op: 'save', title: ' ', localAI: true }, 400)
    await control({ op: 'save', title: 'テスト', localAI: 'yes' }, 400)
    const saved = await control({ op: 'save', title: ' リハーサル ', localAI: false, running: true, sharing: true })
    assert.deepEqual(saved.settings, { title: 'リハーサル', localAI: false })
    assert.deepEqual((await state()).settings, saved.settings)
    assert.equal(saved.running, false)
    assert.equal(saved.sharing, false)
  })

  await t.test('rejects cross-site changes and arbitrary files', async () => {
    await control({ op: 'start' }, 403, { origin: 'https://example.invalid' })
    await control({ op: 'start' }, 415, { 'content-type': 'text/plain' })
    assert.equal((await state()).running, false)
    for (const path of ['/server.mjs', '/.git/config', '/Reply.swift', '/public/../engine.mjs', '/README.md']) {
      const response = await request(path)
      assert.equal(response.status, 404, path)
      await response.text()
    }
  })

  await t.test('all preview clips are served without the lens overlay', async () => {
    const page = await (await request('/')).text()
    assert.match(page, /src="\/idle\.mp4"/)
    assert.doesNotMatch(page, /canvas id="fx"/)
    assert.equal((await request('/gift-fx.js')).status, 404)
    const icons = await request('/gift-icons.js')
    assert.equal(icons.status, 200)
    assert.match(icons.headers.get('content-type'), /javascript/)
    assert.match(await icons.text(), /export .*giftIcon/)
    const module = await request('/catalog.mjs')
    assert.equal(module.status, 200)
    assert.match(module.headers.get('content-type'), /^text\/javascript/)
    assert.equal(await module.text(), readFileSync(new URL('catalog.mjs', import.meta.url), 'utf8'))
    for (const clip of ['idle', 'glance', 'smile', 'wave', 'surprise']) {
      const r = await request('/' + clip + '.mp4', { headers: { range: 'bytes=0-23' } })
      assert.equal(r.status, 206, clip)
      assert.equal(r.headers.get('content-type'), 'video/mp4')
      const bytes = Buffer.from(await r.arrayBuffer())
      assert.equal(bytes.subarray(4,8).toString(), 'ftyp')
    }
  })

  await t.test('video ranges return exact local bytes', async () => {
    const video = readFileSync(new URL('videos/ai-water-reaction.mp4', import.meta.url))
    const read = range => request('/reaction.mp4', { headers: { range } })
    const part = await read('bytes=3-23')
    assert.equal(part.status, 206)
    assert.equal(part.headers.get('content-type'), 'video/mp4')
    assert.equal(part.headers.get('content-range'), 'bytes 3-23/' + video.length)
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), video.subarray(3, 24))
    const invalid = await read('bytes=' + video.length + '-')
    assert.equal(invalid.status, 416)
    assert.equal(invalid.headers.get('content-range'), 'bytes */' + video.length)
  })

  await t.test('only server replies, gift scheduling, stop resets playback and history', async () => {
    const active = await control({ op: 'start' })
    assert.equal(active.running, true)
    assert.ok(active.idle)
    await control({ op: 'comment', text: 'https://example.invalid' }, 400)
    const { current } = await control({ op: 'comment', name: 'ユウ', text: '何歳？', reply: 'fake' })
    assert.match(current.reply, /20歳/)
    assert.equal(current.source, '定型応答')
    const queued = await control({ op: 'gift', name: 'レン', gift: 'water' })
    assert.equal(queued.current.id, current.id)
    assert.equal(queued.queue[0].gift, 'water')
    const next = await control({ op: 'next' })
    assert.equal(next.current.gift, 'water')
    assert.equal(next.history[0].id, current.id)
    await control({ op: 'gift', name: 'レン', gift: 'pie' })
    await control({ op: 'stop' })
    const stopped = await state()
    assert.equal(stopped.running, false)
    assert.equal(stopped.current, null)
    assert.equal(stopped.pending, 0)
    assert.deepEqual(stopped.queue, [])
    assert.deepEqual(stopped.history, [])
    assert.equal(stopped.settings.title, 'リハーサル')
    assert.equal(stopped.sharing, false)
  })
})

test('only valid dedicated gift clips are listed, scheduled, and served', async t => {
  if (spawnSync('ffprobe', ['-version']).error?.code === 'ENOENT') {
    t.skip('ffprobe unavailable')
    return
  }
  // Isolate the simulated approved clip from actual footage and running sessions.
  const dir = mkdtempSync(join(tmpdir(), 'rehearsal-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['catalog.mjs', 'engine.mjs', 'server.mjs']) {
    copyFileSync(new URL(name, import.meta.url), join(dir, name))
  }
  const clips = join(dir, 'videos', 'gifts')
  mkdirSync(clips, { recursive: true })
  const source = new URL('videos/ai-water-reaction.mp4', import.meta.url)
  copyFileSync(source, join(clips, 'egg.mp4'))
  copyFileSync(source, join(clips, 'catEars.mp4'))
  writeFileSync(join(clips, 'pie.mp4'), 'invalid file')
  writeFileSync(join(clips, 'extra.mp4'), 'private')
  const base = await localServer(t, dir)
  const request = data => fetch(base + '/control', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
  }).then(response => response.json())
  const { giftClips } = await (await fetch(base + '/state')).json()
  assert.deepEqual(giftClips, {
    egg: { url: '/gifts/egg.mp4', duration: 10000 },
    catEars: { url: '/gifts/catEars.mp4', duration: 10000 },
  })
  const part = await fetch(base + giftClips.egg.url, { headers: { range: 'bytes=4-19' } })
  assert.equal(part.status, 206)
  assert.equal(part.headers.get('content-type'), 'video/mp4')
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), readFileSync(source).subarray(4, 20))
  for (const name of ['extra', 'pie', 'water', 'bucket']) {
    const res = await fetch(base + '/gifts/' + name + '.mp4')
    assert.equal(res.status, 404)
    await res.text()
  }
  await request({ op: 'start' })
  const active = await request({ op: 'gift', gift: 'egg', duration: 1, url: '/fake.mp4' })
  assert.equal(active.current.duration, 10000)
  assert.deepEqual(active.giftClips, giftClips)
  const queued = await request({ op: 'gift', gift: 'pie', duration: 1 })
  assert.equal(queued.queue[0].duration, 5200)
  const extras = await request({ op: 'gift', gift: 'catEars' })
  assert.equal(extras.queue[1].duration, 10000)
  const candidate = await request({ op: 'gift', gift: 'finale' })
  assert.equal(candidate.queue[2].text, 'スペシャル')
})

test('preview requires both local stills and only exposes the two sample paths', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'rehearsal-stills-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['catalog.mjs', 'engine.mjs', 'server.mjs']) {
    copyFileSync(new URL(name, import.meta.url), join(dir, name))
  }
  mkdirSync(join(dir, '.local'))
  writeFileSync(join(dir, '.local', 'dry.png'), 'dry')
  const single = await localServer(t, dir)
  assert.equal((await (await fetch(single + '/state')).json()).hasSample, false)
  assert.equal((await fetch(single + '/sample/dry.png')).status, 404)
  writeFileSync(join(dir, '.local', 'wet.png'), 'wet')
  writeFileSync(join(dir, '.local', 'other.png'), 'private')
  const both = await localServer(t, dir)
  assert.equal((await (await fetch(both + '/state')).json()).hasSample, true)
  for (const stem of ['dry', 'wet']) {
    const sample = await fetch(both + '/sample/' + stem + '.png')
    assert.equal(sample.headers.get('content-type'), 'image/png')
    assert.equal(sample.headers.get('cross-origin-resource-policy'), 'same-origin')
    assert.equal(await sample.text(), stem)
  }
  assert.equal((await fetch(both + '/.local/wet.png')).status, 404)
  assert.equal((await fetch(both + '/sample/other.png')).status, 404)
  assert.equal((await fetch(both + '/sample/wet.png', { headers: { origin: 'https://example.invalid' } })).status, 403)
})
