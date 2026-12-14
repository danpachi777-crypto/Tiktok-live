import {catalog} from '/catalog.mjs'
import {giftIcon} from '/gift-icons.js'
const $=id=>document.getElementById(id)
const v=$('video')
const token=location.hash.slice(1)||sessionStorage.getItem('link')||''
if(token){sessionStorage.setItem('link',token);history.replaceState(null,'','/')}
const auth=token?{Authorization:'Bearer '+token}:{}
let state,audio=false,notif,closing=false,seq=0,latest=0,sessionTime=null
function toast(message) {
  clearTimeout(notif)
  $('toast').textContent=message
  $('toast').hidden=false
  notif=setTimeout(()=>$('toast').hidden=true,3500)
}
async function api(data){
  const order=++seq
  const res=await fetch(data?'/control':'/state',{
    method:data?'POST':'GET',headers:{...auth,...(data?{'Content-Type':'application/json'}:{})},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(data?.op==='pair'?30000:4000)
  })
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'操作できませんでした')
  if(result.settings&&order>latest){
    latest=order
    if(sessionTime&&result.now<sessionTime-3000)playingKey="reset"
    sessionTime=result.now
    render(result)
  }
  return result
}
async function act(op,payload={}){
  try{return await api({op,...payload})}
  catch(err){toast(err.message);return null}
}
const byGift=new Map(catalog.map(g=>[g.id,g]))
let collection=1,focusGift='egg'
function clipStatus(id){
  return state?.giftClips?.[id]?'専用動画':id==='water'?'旧試作':'仮の動き'
}
function tile(g,quick=false){
  const b=document.createElement('button')
  b.type='button'
  b.dataset[quick?'gift':'pick']=g.id
  b.innerHTML=giftIcon(g.id)
  const label=document.createElement('span')
  label.textContent=g.label
  const small=document.createElement('small')
  small.textContent=clipStatus(g.id)
  b.append(label,small)
  if(!quick){
    b.title=g.action
    b.setAttribute('aria-pressed',String(focusGift===g.id))
    b.onclick=()=>pick(g.id)
  }
  return b
}
$('favorites').replaceChildren(...['water','egg','bucket','pie'].map(id=>tile(byGift.get(id),true)))
function pick(id){
  focusGift=id
  const g=byGift.get(id)
  for (const b of $('options').children)b.setAttribute('aria-pressed',String(b.dataset.pick===id))
  $('sceneName').textContent=String(g.number).padStart(2,'0')+'　'+g.label
  $('sceneStatus').textContent=clipStatus(id)
  $('sceneAction').textContent=g.action
  $('sceneReply').textContent='「'+g.reply+'」'
  $('sendGift').disabled=!state?.running
  $('sendGift').textContent=state?.running?'テスト送信':'テスト開始後に送信できます'
  $('seeScene').hidden=!state?.hasSample||!['water','bucket','icewater'].includes(id)
}
function showOptions(){
  const items=catalog.filter(g=>g.stage===collection)
  if(!items.some(g=>g.id===focusGift))focusGift=items[0].id
  for(const b of document.querySelectorAll('[data-stage]'))b.setAttribute('aria-pressed',String(+b.dataset.stage===collection))
  $('options').replaceChildren(...items.map(g=>tile(g)))
  $('options').scrollTop=0
  pick(focusGift)
}
for(const b of document.querySelectorAll('[data-stage]')){
  b.onclick=()=>{collection=+b.dataset.stage;showOptions()}
}
$('allGifts').onclick=()=>{showOptions();$('catalog').showModal()}
$('sendGift').onclick=async()=>{
  if(!state?.running)return
  const sent=await act('gift',{gift:focusGift,name:$('name').value})
  if(sent)$('catalog').close()
}
function compare(){
  if(!state?.hasSample)return
  for(const img of $('compare').querySelectorAll('img'))if(!img.getAttribute('src'))img.src=img.dataset.url
  $('compare').showModal()
}
$('sample').onclick=compare
$('seeScene').onclick=compare

const preview=v.parentElement
const usesClipSound=name=>name==='reaction'||name.startsWith('/gifts/')
const footage={
  water:['reaction',10], egg:['surprise',105/24], bucket:['wave',106/24], pie:['smile',106/24],
  comment:['smile',106/24],
}
let playingKey='off', clip='idle', generation=0
function stopPlayback(){
  generation++
  window.speechSynthesis?.cancel()
  v.pause()
  v.loop=false
  v.muted=true
  $('resume').hidden=true
  playingKey='off'
}
async function runVideo(){
  const request=generation
  try{await v.play()}catch{
    if(request!==generation)return
    v.muted=true
    try{await v.play()}catch{
      if(request===generation)$('resume').hidden=false
    }
  }
}
function switchVideo(name,offset=0,rate=1,loop=false){
  generation++
  $('resume').hidden=true
  v.muted=!usesClipSound(name)||!audio
  v.loop=loop
  if(clip!==name){
    clip=name
    v.src=name.startsWith('/gifts/')?name:'/'+name+'.mp4'
  }
  v.defaultPlaybackRate=v.playbackRate=rate
  v.currentTime=Math.max(0,offset)
  void runVideo()
}
function play(s){
  const e=s.current
  const key=!s.running?'off':e?'event-'+e.id:'idle'
  if(key===playingKey)return
  const last=clip
  stopPlayback()
  playingKey=key
  if(!s.running){
    if(clip!=='idle'){clip='idle';v.src='/idle.mp4'}
    v.currentTime=0
    return
  }
  if(!e){
    // The three short takes meet at the same final pose, facing the phone.
    switchVideo(usesClipSound(last)||last==='idle'?'idle':'glance',0,1,true)
    return
  }
  const dedicated=s.giftClips?.[e.gift]
  const elapsed=Math.max(0,(s.now-e.startedAt)/1000)
  if(dedicated){
    // Original timing and audio only. Never paint on the clip or play a second voice.
    switchVideo(dedicated.url,elapsed)
    return
  }
  const fallback=['balloon','wind','icewater','confetti','foam','chocolate','snow'].includes(e.gift)?'egg':'comment'
  const [name,length]=Object.hasOwn(footage,e.gift)?footage[e.gift]:footage[fallback]
  const rate=e.gift==='water'?1:Math.min(1.16,Math.max(.78,length/(e.duration/1000)))
  if(elapsed*rate>=length)switchVideo('glance',0,1,true)
  else switchVideo(name,elapsed*rate,rate)
  read(e)
}
v.onended=()=>{
  if(state?.running&&playingKey!=='off'&&!v.loop&&!usesClipSound(clip))switchVideo('glance',0,1,true)
}
v.onplaying=()=>{$('resume').hidden=true}
v.onerror=()=>{if(state?.running)$('resume').hidden=false}
$('resume').onclick=()=>{
  v.load()
  void runVideo()
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&state?.running&&v.paused&&!v.ended)void runVideo()
})
function read(e){
  if(!audio||!e||usesClipSound(clip))return
  const speech=window.speechSynthesis
  const lang=/[ぁ-んァ-ン一-龯]/u.test(e.reply)?'ja':'en'
  const voices=speech?.getVoices().filter(voice=>voice.localService&&voice.lang.startsWith(lang))||[]
  if(!voices.length){toast('端末に対応する音声がありません。テキストで表示します。');return}
  const utterance=new SpeechSynthesisUtterance(e.reply)
  utterance.voice=voices.find(voice=>/Kyoko|Samantha/i.test(voice.name))||voices[0]
  utterance.lang=utterance.voice.lang
  speech.speak(utterance)
}
function log(){
  const entries=$('entries')
  entries.replaceChildren()
  const row=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;entries.append(node)}
  for(const [group,events] of [['待ち列',state.queue],['現在の反応',[state.current].filter(Boolean)],['完了した反応',state.history]]){
    row('b',group+'　'+events.length+'件')
    for(const e of events)row('p',e.name+'　'+e.text+(e.count>1?' ×'+e.count:'')+'　／　'+e.reply)
  }
  row('p','テストを終了すると待ち列と履歴が消えます。')
}
function render(s){
  const previous=state
  state=s
  const e=s.current
  document.body.classList.toggle('running',s.running)
  $('mode').textContent=!s.running?'停止中':e?.gift?'ギフト再生中':e?'返答中':s.pending?'返答を作成中':'待機中'
  $('model').textContent=!s.settings.localAI||s.ai==='unavailable'?'定型応答':s.ai==='ready'?'Mac内のAI':'AIを準備中'
  $('toggle').disabled=false
  $('toggle').querySelector('span').textContent=s.running?'テスト終了':'テスト開始'
  $('toggle').querySelector('use').setAttribute('href',s.running?'#stop':'#play')
  $('queue').textContent=(s.pending?'返答作成 '+s.pending+' 件　':'')+'待ち '+s.queue.length+' 件'
  $('skip').disabled=!e
  $('pair').hidden=s.mobile
  if(!s.sharing&&previous?.sharing)resetPair()
  if(e){
    $('cue').textContent=e.name+'　·　'+e.text+(e.count>1?' × '+e.count:'')+'　／　'+e.source
    $('answer').textContent=e.reply
  }else if(s.running){
    const past=s.history[0]
    $('cue').textContent=s.pending?'返答を作成中…':'待機映像を再生中'
    $('answer').textContent=past?'前の反応　'+past.reply:'コメントかギフトを送ると、反応の映像に切り替わります。'
  }else{
    $('cue').textContent='リハーサルの準備ができました'
    $('answer').textContent='「テスト開始」を押すと、ここで返答を確認できます。'
  }
  $('elapsed').style.width=(e?Math.min(100,100*(s.now-e.startedAt)/e.duration):0)+'%'
  play(s)
  $('sample').hidden=!s.hasSample
  if(!previous||previous.running!==s.running)if($('catalog').open)pick(focusGift)
  if(!previous || JSON.stringify(previous.giftClips)!==JSON.stringify(s.giftClips)){
    $('clipCount').textContent='専用動画 '+Object.keys(s.giftClips||{}).length+' / '+catalog.length
    if($('catalog').open)showOptions()
    for(const b of document.querySelectorAll('[data-gift]')){
      const gift=b.dataset.gift
      b.querySelector('small').textContent=clipStatus(gift)
    }
  }
  $('clipNote').textContent=!s.running?'ローカルで動作確認':s.giftClips?.[e?.gift]?e.text+'・専用動画':e?.gift==='water'?'旧試作・水鉄砲 第4版':e?.gift?'仮の動き・専用動画は準備中':e?'表情の映像・口の同期なし':'待機ループ・旧素材の仮編集'
  if($('log').open&&(e?.id!==previous?.current?.id||s.queue.length!==previous?.queue.length||s.running!==previous?.running||e?.count!==previous?.current?.count))log()
}
function requestStart(){
  if(state?.running)return true
  toast('まず「テスト開始」を押してください。TikTokには配信されません。')
  $('toggle').focus()
  return false
}
$('toggle').onclick=async()=>{
  if(closing)return
  closing=true
  try{
    const stop=state?.running
    if(stop){window.speechSynthesis?.cancel()}
    if(await act(stop?'stop':'start'))toast(stop?'ローカルテストを終了しました':'ローカルテストを開始しました')
  }finally{closing=false}
}
$('mute').onclick=()=>{
  audio=!audio
  v.muted=!usesClipSound(clip)||!audio
  $('mute').textContent=audio?'音声オン':'音声オフ'
  $('mute').setAttribute('aria-pressed',String(audio))
  if(audio){window.speechSynthesis?.getVoices();read(state?.current)}
  else window.speechSynthesis?.cancel()
}
$('full').onclick=()=>preview.requestFullscreen?preview.requestFullscreen().catch(()=>toast('全画面表示に対応していません')):v.webkitEnterFullscreen?.()
v.onclick=()=>{if(state?.running&&v.paused)void runVideo()}
$('message').onsubmit=async evt=>{
  evt.preventDefault()
  if(!requestStart())return
  const text=$('comment').value
  if(await act('comment',{text,name:$('name').value})&&$('comment').value===text)$('comment').value=''
}
for(const btn of document.querySelectorAll('#samples button'))btn.onclick=()=>{
  $('comment').value=btn.textContent
  $('comment').focus()
}
for(const btn of document.querySelectorAll('[data-gift]'))btn.onclick=()=>{
  if(requestStart())act('gift',{gift:btn.dataset.gift,name:$('name').value})
}
$('skip').onclick=()=>act('next')
$('setup').onclick=()=>{
  if(!state)return
  $('title').value=state.settings.title
  $('useAI').checked=state.settings.localAI
  $('settings').showModal()
}
$('save').onsubmit=async evt=>{
  evt.preventDefault()
  const title=$('title').value.trim()
  if(!title){$('title').focus();return}
  const ok=await act('save',{title,localAI:$('useAI').checked})
  if(ok){$('settings').close();toast('テスト設定を保存しました')}
}
$('copy').onclick=async()=>{
  const b=$('copy')
  try{await navigator.clipboard.writeText($('title').value);b.textContent='コピーしました'}
  catch{$('title').select();b.textContent='選択したタイトルをコピーしてください'}
  setTimeout(()=>b.textContent='タイトルをコピー',2400)
}
$('history').onclick=()=>{if(state){log();$('log').showModal()}}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
function resetPair(){
  $('url').value=''
  $('qr').removeAttribute('src')
  $('qr').hidden=$('pairing').hidden=true
  $('share').textContent='接続を有効にする'
}
async function showCode(){
  const btn=$('share')
  btn.disabled=true
  btn.textContent='接続情報を準備中…'
  const r=await act('pair')
  if(r?.link){
    $('pairing').hidden=false
    $('url').value=r.link
    if(r.qr){$('qr').src=r.qr;$('qr').hidden=false}
    btn.textContent='スマホ接続を終了'
  }else{resetPair();btn.textContent='Wi-Fiを確認して再試行'}
  btn.disabled=false
}
$('pair').onclick=()=>{
  $('connect').showModal()
  if(state?.sharing)void showCode()
}
$('share').onclick=async()=>{
  if($('pairing').hidden)return showCode()
  if(await act('unpair'))resetPair()
}
$('url').onclick=()=>$('url').select()
async function poll(){
  try{await api()}catch{
    stopPlayback()
    $('toggle').disabled=true
    document.body.classList.remove('running')
    $('mode').textContent='未接続'
    $('cue').textContent='テスト画面に接続できません'
    $('answer').textContent=token?'Macから新しいQRコードを読み取ってください。':'Macのローカルサーバーを確認してください。'
    state=null
  }
  setTimeout(poll,state?.running?350:1100)
}
window.speechSynthesis?.getVoices()
void poll()
