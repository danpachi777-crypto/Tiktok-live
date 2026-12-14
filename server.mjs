import { createServer } from 'node:http'
import { readFileSync, existsSync, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { execFile, execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { tmpdir, networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Rehearsal, cleanComment } from './engine.mjs'
import { catalog } from './catalog.mjs'

const file = name => fileURLToPath(new URL(name,import.meta.url))
const port = Number(process.env.PORT || 47831)
const work = mkdtempSync(tmpdir()+'/ai-room-')
const binary = work+'/Reply'
let ai = process.platform === 'darwin' && existsSync(file('Reply.swift')) && !process.env.NO_LOCAL_MODEL ? 'preparing' : 'unavailable'
if (ai==='preparing') {
  execFile('xcrun',['swiftc','-parse-as-library',file('Reply.swift'),'-o',binary],{timeout:90000}, err => { ai=err?'unavailable':'ready' })
}
process.on('exit',()=>rmSync(work,{recursive:true,force:true}))
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>process.exit(0))
const settings = { title:'あいの部屋 ｜ AIとおしゃべり', localAI:true }
// Private local references are never sent to the paired phone or added to the public file list.
const samples = new Map([['/sample/dry.png',file('.local/dry.png')],['/sample/wet.png',file('.local/wet.png')]])
const hasSample = [...samples.values()].every(p=>existsSync(p)&&lstatSync(p).isFile())
const assets = new Map([
  ['/', ['public/index.html','text/html; charset=utf-8']],
  ['/style.css',['public/style.css','text/css; charset=utf-8']],
  ['/app.js',['public/app.js','text/javascript; charset=utf-8']],
  ['/gift-icons.js',['public/gift-icons.js','text/javascript; charset=utf-8']],
  ['/catalog.mjs',['catalog.mjs','text/javascript; charset=utf-8']],
  ...['idle','glance','smile','wave','surprise'].map(name=>['/'+name+'.mp4',['videos/'+name+'.mp4','video/mp4']]),
  ['/reaction.mp4',['videos/ai-water-reaction.mp4','video/mp4']],
])
// Only approved filenames on disk can change the playback schedule. Probe once at startup.
const giftClips = {}
const giftDurations = {}
for (const { id: gift } of catalog) {
  const url = '/gifts/' + gift + '.mp4'
  const name = 'videos' + url
  const path = file(name)
  if (!existsSync(path)) continue
  try {
    if (!lstatSync(path).isFile()) continue
    const info = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov', '-select_streams', 'v:0',
      '-show_entries', 'stream=duration:format=duration', '-of', 'json', path,
    ], { encoding: 'utf8', timeout: 5000, stdio: ['ignore','pipe','pipe'] }))
    const video = info.streams?.[0]
    const duration = Math.round(Number(video?.duration || info.format?.duration) * 1000)
    if (!video || !Number.isSafeInteger(duration) || duration <= 0) throw Error('invalid video')
    assets.set(url, [name, 'video/mp4'])
    giftClips[gift] = { url, duration }
    giftDurations[gift] = duration
  } catch {
    console.warn(name + ' の映像尺を確認できません。ファイルとffprobeを確認してください。')
  }
}
const session = new Rehearsal({ giftDurations })
// Cache the small UI assets just like the clips so iCloud eviction cannot stall a live session.
const resources = new Map()
function readAsset(name) {
  if (!resources.has(name)) resources.set(name, readFileSync(file(name)))
  return resources.get(name)
}
function media(req,res,name) {
  const video=readAsset(name)
  res.setHeader('Cache-Control',name.startsWith('videos/gifts/')?'private, no-cache':'private, max-age=600')
  const range=req.headers.range
  res.setHeader('Accept-Ranges','bytes')
  if(!range) {
    res.writeHead(200,{'Content-Length':video.length})
    return res.end(video)
  }
  const match=/^bytes=(\d+)-(\d*)$/.exec(range)
  const start=Number(match?.[1]), end=Math.min(Number(match?.[2]||video.length-1),video.length-1)
  if(!match||start>end){res.writeHead(416,{'Content-Range':'bytes */'+video.length});return res.end()}
  res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+video.length,'Content-Length':end-start+1})
  res.end(video.subarray(start,end+1))
}

let share = null
function unpair(){
  if(!share)return
  const old=share
  share=null
  clearTimeout(old.timer)
  old.server.close()
  old.server.closeAllConnections()
}
function helper(program,args,input,timeout,signal) {
  return new Promise(resolve=>{
    const child=execFile(program,args,{timeout,maxBuffer:256*1024,encoding:'buffer',signal},(err,output)=>resolve(err?null:output))
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
  })
}
async function pair() {
  if(share) return
  const lan=Object.entries(networkInterfaces()).filter(([key])=>/^en\d+$/.test(key))
    .flatMap(([,v])=>v).find(v=>v.family==='IPv4'&&!v.internal&&/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(v.address))
  if(!lan) throw Error('no private Wi-Fi')
  const key=randomBytes(24).toString('hex')
  const server=createServer((req,res)=>handle(req,res,key))
  const s=share={server,link:'',qr:'',key,host:'',timer:null}
  try {
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,lan.address,ok))
    if(share!==s){server.close();return}
    s.host=lan.address+':'+server.address().port
    s.link='http://'+s.host+'/#'+key
    s.timer=setTimeout(unpair,60*60*1000)
    const out=await helper('xcrun',['swift',file('Pair.swift')],s.link,25000)
    if(out)s.qr='data:image/png;base64,'+out.toString('base64')
  }catch(err){ if(share===s)unpair();throw err }
}

let pending=[],busy=null
const origins=new Map()
function flush(){
  pending=[]
  const old=busy
  busy=null
  old?.abort()
  origins.clear()
  session.stop()
}
async function answer(){
  if(busy || !pending.length)return
  const signal=busy=new AbortController()
  const input=pending.shift()
  const state=session.snapshot()
  let reply
  if(settings.localAI&&ai==='ready'){
    const previous=[state.current,...state.history].filter(e=>e?.kind==='comment'&&e.name===input.name).slice(0,3).reverse().map(({name,text,reply})=>({name,text,reply}))
    const buf=await helper(binary,[],JSON.stringify({...input,previous}),6500,signal.signal)
    const candidate=buf?.toString('utf8').trim()
    if(candidate&&candidate.length<=152&&!/[?？]|https?:|[<>@＠]|(?:\d[ .-]*){7}/.test(candidate))reply=candidate
  }
  if(busy!==signal)return
  if(session.push({kind:'comment',...input,reply})){
    const s=session.snapshot()
    const last=[s.current,...s.queue].filter(Boolean).sort((a,b)=>b.id-a.id)[0]
    origins.set(last.id,reply?'Mac内のAI':'定型応答')
    if(origins.size>80)origins.delete(origins.keys().next().value)
  }
  busy=null
  void answer()
}
function snapshot(mobile){
  session.tick()
  const state=session.snapshot()
  for(const e of [state.current,...state.queue,...state.history])if(e)e.source=e.gift?'ギフト':origins.get(e.id)||'定型応答'
  return {...state,now:Date.now(),settings,ai,giftClips,hasSample:hasSample&&!mobile,pending:pending.length+Number(!!busy),mobile,sharing:!!share}
}
async function handle(req,res,key) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  const fail=(code,error)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify({error}))}
  const mobile=!!key
  const host=req.headers.host
  if(mobile ? share?.key!==key||host!==share?.host : !['127.0.0.1:'+port,'localhost:'+port].includes(host)) return fail(403,'接続先を確認してください')
  if(req.headers.origin && req.headers.origin!=='http://'+host)return fail(403,'別のサイトからは操作できません')
  try {
    const path=req.url.split('?')[0]
    if(!mobile && hasSample && samples.has(path) && req.method==='GET'){
      res.setHeader('Cross-Origin-Resource-Policy','same-origin')
      res.setHeader('Content-Type','image/png')
      return res.end(readFileSync(samples.get(path)))
    }
    if(assets.has(path)&&['GET','HEAD'].includes(req.method)){
      const [name,type]=assets.get(path)
      res.setHeader('Content-Type',type)
      if(type==='video/mp4')return media(req,res,name)
      return res.end(readAsset(name))
    }
    if(mobile&&req.headers.authorization!=='Bearer '+key)return fail(403,'Macで新しい接続コードを表示してください')
    res.setHeader('Content-Type','application/json; charset=utf-8')
    if(req.method==='GET'&&path==='/state')return res.end(JSON.stringify(snapshot(mobile)))
    if(path!=='/control'||req.method!=='POST')return fail(404,'見つかりません')
    if(req.headers['content-type']!=='application/json')return fail(415,'形式を確認してください')
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part;if(raw.length>4096)return fail(413,'入力が長すぎます')}
    const data=JSON.parse(raw)
    if(mobile&&share?.key!==key)return fail(403,'接続は終了しました')
    session.tick()
    const s=session.snapshot()
    switch(data.op){
      case 'start':session.start();break
      case 'stop':flush();break
      case 'next':session.advance();break
      case 'save':
        if(typeof data.title!=='string'||!data.title.trim()||data.title.length>80||typeof data.localAI!=='boolean')return fail(400,'タイトルを1〜80文字で入力してください')
        settings.title=data.title.trim()
        settings.localAI=data.localAI
        break
      case 'comment':{
        if(!s.running)return fail(409,'先にテストを開始してください')
        const clean=cleanComment(data.name,data.text)
        if(!clean)return fail(400,'このコメントは読み上げ対象外です')
        if(pending.length+Number(!!busy)>=8||s.queue.length+pending.length>=35)return fail(429,'少し待ってから送信してください')
        pending.push(clean)
        void answer()
        break
      }
      case 'gift':
        if(!session.push({kind:'gift',gift:data.gift,name:data.name}))return fail(409,'テスト開始後に、待ち件数を確認してください')
        break
      case 'pair':
        if(mobile)return fail(403,'Macで操作してください')
        try{await pair()}catch{return fail(409,'MacをプライベートWi-Fiに接続してください')}
        return res.end(JSON.stringify({link:share?.link,qr:share?.qr}))
      case 'unpair':
        if(mobile)return fail(403,'Macで操作してください')
        unpair()
        break
      default:return fail(400,'不明な操作です')
    }
    res.end(JSON.stringify(snapshot(mobile)))
  }catch{if(!res.headersSent)fail(400,'入力を確認してください')}
}
setInterval(()=>session.tick(),200).unref()
const local=createServer((req,res)=>handle(req,res,null))
local.on('error',e=>{console.error(e.code==='EADDRINUSE'?'このポートは使用中です。':'起動できませんでした。');process.exit(1)})
local.listen(port,'127.0.0.1',()=>console.log('あいの部屋 · ローカルのリハーサル専用  http://127.0.0.1:'+port+'/'))
