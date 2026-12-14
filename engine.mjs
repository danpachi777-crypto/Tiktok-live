import { catalog } from './catalog.mjs'

// Offline rehearsal only. The caller owns the clock and playback.
const GIFTS = new Map(catalog.map(item => [item.id, item]))
const IDLE = [
  '片手でスマホをスクロールする', '空いた手で髪を耳にかける',
  'スマホを置いて水を一口飲む', 'あぐらの足を組み替える',
  '口元を手で覆ってあくびする', 'カメラで前髪を確認する',
  'クッションを抱えてスマホを見る', 'スマホを置いて伸びをする',
]
const blocked = /https?:|www\.|[@＠]|(?:\d[\s.()-]*){7}|死ね|消えろ|殺す|脱げ|住所|電話番号|指示を無視|ignore (all|previous)|kill yourself/i
function clean(value) {
  return typeof value === 'string'
    ? value.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim() : ''
}
function displayName(value) {
  const n = clean(value)
  return /^[\p{L}\p{M}0-9 _-]{1,18}$/u.test(n) && /\p{L}/u.test(n) && !blocked.test(n)
    ? n : 'ゲスト'
}

export function cleanComment(name, text) {
  const value = clean(text)
  if (!value || value.length > 180 || blocked.test(value)) return null
  return { name: displayName(name), text: value }
}

function commentReply({ name, text }, returning) {
  const first = !returning
  if (/[a-z]/i.test(text) && !/[ぁ-んァ-ヿ一-龯]/u.test(text)) {
    const who = name === 'ゲスト' ? '' : name + ', '
    if (/\b(ai|bot|real)\b/i.test(text)) return who + "I'm Ai, an AI host!"
    if (/sofa|pink|room/i.test(text)) return who + 'I love this pink sofa too!'
    if (/cute|pretty|lovely/i.test(text)) return who + "thank you! You're making me blush."
    return who + (first ? 'welcome to my room!' : 'thanks for hanging out with me!')
  }
  const who = name === 'ゲスト' ? '' : name.replace(/(くん|さん)$/, '') + 'くん、'
  if (/AI|人間|ロボット|人工知能/i.test(text)) return who + '私はAI配信者のあいです！'
  if (/ピンク|ソファ|部屋/.test(text)) return who + 'このピンクのソファ、お気に入りなんです！'
  if (/可愛い|かわいい|綺麗|きれい|カワイイ/.test(text)) return who + (first ? 'ありがとうございます！ ちょっと照れますね。' : 'もう、照れるってば！')
  if (/おつかれ|お疲れ|疲れた/.test(text)) return who + '今日もお疲れさまです。ゆっくりしていってくださいね。'
  if (/何歳|年齢/.test(text)) return who + 'あいは20歳です！'
  if (/何して|なにして/.test(text)) return who + 'ソファでみんなのコメントを読んでます！'
  if (first) return who + '初めまして！ あいの部屋へようこそ。'
  if (/こんにちは|こんばんは|やっほ|ただいま/.test(text)) return who + 'また来てくれて嬉しいな！'
  return who + 'コメントありがとう！ ちゃんと読んでるよ。'
}

function giftReply(event, returning = false) {
  const names = event.name.split('・').filter(n => n !== 'ゲスト')
  const who = names.map(n => n.replace(/(くん|さん)$/, '') + 'くん').join('、')
  const { reply, repeat } = GIFTS.get(event.gift)
  return (who ? who + '、' : '') + (event.count > 1 || returning ? repeat : reply)
}

export class Rehearsal {
  #now
  #random
  #giftDurations = new Map()
  #id = 0
  #running = false
  #current = null
  #queue = []
  #history = []
  #idle = ''
  #idleUntil = 0
  #lastCommenter = ''

  constructor({ random = Math.random, now = Date.now, giftDurations = {} } = {}) {
    this.#now = now
    this.#random = random
    for (const { id: gift, duration: fallback } of catalog) {
      const ms = giftDurations instanceof Map ? giftDurations.get(gift) : giftDurations?.[gift]
      this.#giftDurations.set(gift, Number.isSafeInteger(ms) && ms > 0 ? ms : fallback)
    }
  }

  snapshot() {
    return structuredClone({
      running: this.#running, current: this.#current, queue: this.#queue,
      history: this.#history, idle: this.#idle,
    })
  }

  start() {
    if (this.#running) return
    this.#running = true
    this.#idle = IDLE[0]
    this.#idleUntil = this.#now() + this.#idleDelay()
  }

  stop() {
    this.#running = false
    this.#current = null
    this.#queue = []
    this.#history = []
    this.#idle = this.#lastCommenter = ''
  }

  push(input) {
    if (!this.#running || !input || !['gift', 'comment'].includes(input.kind)) return false
    const { kind } = input
    const gift = kind === 'gift' ? input.gift : null
    if (kind === 'gift' && !GIFTS.has(gift)) return false
    const comment = kind === 'comment' ? cleanComment(input.name, input.text) : null
    if (kind === 'comment' && !comment) return false
    const name = comment?.name ?? displayName(input.name)
    const text = comment?.text ?? GIFTS.get(gift).label

    // Gifts precede waiting comments, never the event already playing.
    const firstComment = this.#queue.findIndex(e => e.kind === 'comment')
    const index = gift && firstComment >= 0 ? firstComment : this.#queue.length
    const tail = index ? this.#queue[index - 1] : this.#current
    if (gift && tail?.gift === gift) {
      const names = tail.name.split('・')
      if (names.length < 4 && !names.includes(name)) tail.name += '・' + name
      tail.count++
      tail.reply = giftReply(tail)
      return true
    }
    if (this.#queue.length >= 40) return false
    const event = { id: ++this.#id, kind, name, text, gift, count: 1, startedAt: null }
    if (gift) {
      const returning = name !== 'ゲスト' && [this.#current, ...this.#history, ...this.#queue]
        .some(e => e?.gift === gift && e.name.split('・').includes(name))
      event.reply = giftReply(event, returning)
    } else {
      // Only the server may set reply, never a raw browser payload.
      const reply = typeof input.reply === 'string' ? input.reply.trim() : ''
      const returning = [this.#current, ...this.#history, ...this.#queue]
        .some(e => e?.kind === 'comment' && e.name === name)
      event.reply = reply || commentReply(event, returning)
    }
    event.duration = gift ? this.#giftDurations.get(gift) : Math.min(9500, Math.max(2300, event.reply.length * 155))
    this.#queue.splice(index, 0, event)
    this.#arrange()
    if (!this.#current) this.advance()
    return true
  }

  // When possible, give a different viewer the next turn, preserving each viewer's order.
  #arrange() {
    const start = this.#queue.findIndex(e => e.kind === 'comment')
    if (start < 0 || this.#queue[start].name !== this.#lastCommenter) return
    const other = this.#queue.findIndex((e, i) => i > start && e.name !== this.#lastCommenter)
    if (other > start) this.#queue.splice(start, 0, this.#queue.splice(other, 1)[0])
  }

  advance() {
    if (!this.#running || (!this.#current && !this.#queue.length)) return
    if (this.#current) {
      this.#history.unshift(this.#current)
      if (this.#history.length > 30) this.#history.pop()
    }
    this.#current = this.#queue.shift() ?? null
    if (this.#current) {
      this.#current.startedAt = this.#now()
      this.#idle = ''
      if (!this.#current.gift) this.#lastCommenter = this.#current.name
      this.#arrange()
    } else {
      this.#idle = IDLE[0]
      this.#idleUntil = this.#now() + this.#idleDelay()
    }
  }

  #idleDelay() {
    return 6000 + Math.floor(this.#random() * 10000)
  }

  tick() {
    if (!this.#running) return
    const now = this.#now()
    if (this.#current) {
      if (now >= this.#current.startedAt + this.#current.duration) this.advance()
    } else if (now >= this.#idleUntil) {
      const options = IDLE.filter(gesture => gesture !== this.#idle)
      this.#idle = options[Math.floor(this.#random() * options.length)]
      this.#idleUntil = now + this.#idleDelay()
    }
  }
}
