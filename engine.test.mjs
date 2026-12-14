import test from 'node:test'
import assert from 'node:assert/strict'
import { Rehearsal, cleanComment } from './engine.mjs'
import { catalog } from './catalog.mjs'

function fixture() {
  let time = 0
  const engine = new Rehearsal({ now: () => time, random: () => 0.4 })
  const step = ms => { time += ms; engine.tick() }
  const comment = (name = 'レン', text = 'こんにちは') => engine.push({ kind: 'comment', name, text })
  const gift = (gift = 'water', name = 'ユウ') => engine.push({ kind: 'gift', gift, name })
  return { engine, step, comment, gift, state: () => engine.snapshot() }
}

test('only explicit start accepts actions and stop resets all pending work', () => {
  const { engine, step, state, comment, gift } = fixture()
  const stopped = { running: false, current: null, queue: [], history: [], idle: '' }
  assert.deepEqual(state(), stopped)
  assert.equal(comment(), false)
  engine.start()
  const initial = state().idle
  assert.match(initial, /片手/)
  step(10000)
  assert.notEqual(state().idle, initial)
  comment()
  gift()
  engine.start()
  assert.equal(state().current.kind, 'comment')
  engine.stop()
  step(60000)
  assert.deepEqual(state(), stopped)
  assert.equal(gift(), false)
  engine.start()
  assert.equal(state().current, null)
})

test('speech completes before gifts, same gifts merge, different gifts stay ordered', () => {
  const { engine, step, state, comment, gift } = fixture()
  engine.start()
  comment()
  const intro = state().current
  comment('コウ')
  gift()
  gift('water', 'リナ')
  gift('egg')
  gift()
  assert.deepEqual(state().queue.map(e => e.gift), ['water', 'egg', 'water', null])
  assert.equal(state().queue[0].count, 2)
  assert.equal(state().queue[0].name, 'ユウ・リナ')
  assert.equal(state().queue[0].startedAt, null)
  step(intro.duration - 1)
  assert.deepEqual(state().current, intro)
  step(1)
  const water = state().current
  assert.equal(water.startedAt, intro.duration)
  assert.equal(water.duration, 10000)
  assert.equal(water.gift, 'water')
  step(10000)
  assert.equal(state().current.gift, 'egg')
  engine.advance()
  engine.advance()
  assert.equal(state().current.name, 'コウ')
  engine.advance()
  assert.equal(state().current, null)
  assert.ok(state().idle)
  assert.equal(state().history[0].name, 'コウ')
})

test('same active gift does not restart the clip, returns immediately to idle', () => {
  const { engine, step, state, gift } = fixture()
  engine.start()
  gift()
  step(4500)
  gift()
  assert.equal(state().current.startedAt, 0)
  assert.equal(state().current.count, 2)
  step(5500)
  assert.equal(state().current, null)
  assert.ok(state().idle)
  for (const item of ['egg', 'bucket', 'pie']) {
    gift(item)
    assert.equal(state().current.gift, item)
    step(state().current.duration)
    assert.ok(state().idle)
  }
})

test('balanced comments, independent snapshots, greetings, no follow-up questions', () => {
  const { engine, state, comment } = fixture()
  engine.start()
  comment('レン')
  comment('レン')
  comment('Sam', 'What is your name, are you AI?')
  assert.match(state().current.reply, /初めまして/)
  const copy = state()
  copy.current.name = 'test'
  copy.queue.length = 0
  assert.equal(state().current.name, 'レン')
  engine.advance()
  assert.equal(state().current.name, 'Sam')
  assert.match(state().current.reply, /AI host/)
  assert.doesNotMatch(state().current.reply, /[?？]/)
  engine.advance()
  assert.equal(state().current.name, 'レン')
  assert.doesNotMatch(state().current.reply, /初めまして/)
})

test('moderation precedes trusted server replies, blank replies use fallback', () => {
  const { engine, state, comment, gift } = fixture()
  engine.start()
  assert.equal(cleanComment('guest', '０９０-１２３４-５６７８'), null)
  assert.deepEqual(cleanComment('<b>', '  ＡＩ  '), { name: 'ゲスト', text: 'AI' })
  for (const value of ['', 'a'.repeat(181), '死ね', 'https://evil.example', 'test@example.org']) {
    assert.equal(comment('ユウ', value), false)
  }
  assert.equal(gift('__proto__'), false)
  assert.equal(engine.push({kind:'comment',text:'死ね',reply:'許可'}), false)
  assert.equal(state().current, null)
  const input = {kind:'comment', name:'ミク', text:'かわいい！',reply:'  嬉しいです！  '}
  assert.equal(engine.push(input), true)
  assert.equal(state().current.reply, '嬉しいです！')
  engine.push({...input, reply:' '})
  engine.advance()
  assert.match(state().current.reply, /照れ/)
  engine.push({kind:'gift',gift:'water',name:'ユウ',reply:'override'})
  engine.advance()
  assert.doesNotMatch(state().current.reply, /override/)
})

test('dedicated clips set exact playback times and ignore client durations', () => {
  let now = 0
  const giftDurations = { egg: 7042, pie: 8025, bucket: -1 }
  const session = new Rehearsal({ giftDurations, now: () => now })
  giftDurations.egg = 1
  session.start()
  for (const gift of ['egg', 'egg', 'pie', 'water', 'bucket']) {
    assert.ok(session.push({ kind: 'gift', gift, duration: 1, url: '/fake.mp4' }))
  }
  assert.equal(session.snapshot().current.count, 2)
  for (const [gift, duration] of [['egg', 7042], ['pie', 8025], ['water', 10000], ['bucket', 6000]]) {
    const active = session.snapshot().current
    assert.equal(active.gift, gift)
    assert.equal(active.duration, duration)
    now += duration - 1
    session.tick()
    assert.equal(session.snapshot().current.id, active.id)
    now++
    session.tick()
  }
  assert.equal(session.snapshot().current, null)
})


test('all 30 catalog actions queue in order, with 20 first and 10 later picks', () => {
  const { engine, gift, state, step } = fixture()
  assert.equal(new Set(catalog.map(g => g.id)).size, 30)
  assert.equal(catalog.length, 30)
  assert.deepEqual(catalog.filter(g => g.stage === 1).map(g => g.number),
    [1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 25, 26, 29])
  assert.equal(catalog.filter(g => g.stage === 2).length, 10)
  engine.start()
  for (const [i, g] of catalog.entries()) {
    assert.equal(g.number, i + 1)
    assert.match(g.id, /^[a-z][A-Za-z]*$/)
    assert.ok(g.action && g.label && g.reply && g.repeat)
    assert.notEqual(g.reply, g.repeat)
    assert.doesNotMatch(g.reply + g.repeat, /[?？]/)
    assert.ok(Number.isSafeInteger(g.duration) && g.duration > 0)
    assert.ok(gift(g.id))
  }
  for (const g of catalog) {
    const e = state().current
    assert.equal(e.gift, g.id)
    assert.equal(e.text, g.label)
    assert.equal(e.duration, g.duration)
    assert.equal(e.reply, 'ユウくん、' + g.reply)
    step(e.duration)
  }
  assert.equal(state().current, null)
  assert.ok(state().idle)
})

test('group and return callouts keep viewer names, stop forgets previous gifts', () => {
  const { engine, gift, state } = fixture()
  const { reply, repeat } = catalog.find(g => g.id === 'rose')
  engine.start()
  gift('rose', 'レン')
  assert.equal(state().current.reply, 'レンくん、' + reply)
  gift('rose', 'レン')
  assert.equal(state().current.reply, 'レンくん、' + repeat)
  gift('rose', 'コウ')
  assert.equal(state().current.reply, 'レンくん、コウくん、' + repeat)
  assert.equal(state().current.count, 3)
  engine.advance()
  gift('rose', 'コウ')
  assert.equal(state().current.reply, 'コウくん、' + repeat)
  engine.advance()
  gift('rose', 'ハル')
  assert.equal(state().current.reply, 'ハルくん、' + reply)
  engine.stop()
  engine.start()
  gift('rose', 'コウ')
  assert.equal(state().current.reply, 'コウくん、' + reply)
})
