const $=id=>document.getElementById(id)
const v=$('video')
const token=location.hash.slice(1)||sessionStorage.getItem('link')||''
if(token){sessionStorage.setItem('link',token);history.replaceState(null,'','/')}
const auth=token?{Authorization:'Bearer '+token}:{}
let state,activeId=null,audio=false,notif,closing=false,seq=0,latest=0,sessionTime=null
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
    if(sessionTime&&result.now<sessionTime-3000)activeId=null
    sessionTime=result.now
    render(result)
  }
  return result
}
async function act(op,payload={}){
  try{return await api({op,...payload})}
  catch(err){toast(err.message);return null}
}
function stopPlayback(){
  v.pause()
  if(v.readyState&&v.currentTime>.05)v.currentTime=.01
  window.speechSynthesis?.cancel()
}
function read(e){
  if(!audio||!e||e.gift==='water')return
  const speech=window.speechSynthesis
  const lang=/[ぁ-んァ-ン一-龯]/u.test(e.reply)?'ja':'en'
  const voices=speech?.getVoices().filter(voice=>voice.localService&&voice.lang.startsWith(lang))||[]
  if(!voices.length){toast('端末に対応する音声がありません。テキストで表示します。');return}
  const utterance=new SpeechSynthesisUtterance(e.reply)
  utterance.voice=voices.find(voice=>/Kyoko|Samantha/i.test(voice.name))||voices[0]
  utterance.lang=utterance.voice.lang
  speech.speak(utterance)
}
function play(e,now){
  stopPlayback()
  activeId=e?.id??null
  if(!e)return
  if(e.gift!=='water'){read(e);return}
  v.muted=!audio
  v.currentTime=Math.max(0,(now-e.startedAt)/1000)
  v.play().catch(()=>{v.muted=true;v.play().catch(()=>toast('映像をタップして再生してください'))})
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
  $('mode').textContent=!s.running?'停止中':e?.gift==='water'?'映像再生中':e?'反応中':s.pending?'返答を作成中':'待機中'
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
    $('cue').textContent=s.pending?'返答を作成中…':'待機の演技案　·　'+s.idle
    $('answer').textContent=past?'前の反応　'+past.reply:'コメントかギフトを送ってみてください。待機中は旧試作の静止画です。'
  }else{
    $('cue').textContent='リハーサルの準備ができました'
    $('answer').textContent='「テスト開始」を押すと、ここで返答を確認できます。'
  }
  $('elapsed').style.width=(e?Math.min(100,100*(s.now-e.startedAt)/e.duration):0)+'%'
  if((e?.id??null)!==activeId)play(e,s.now)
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
    if(stop){stopPlayback();activeId=null}
    if(await act(stop?'stop':'start'))toast(stop?'ローカルテストを終了しました':'ローカルテストを開始しました')
  }finally{closing=false}
}
$('mute').onclick=()=>{
  audio=!audio
  v.muted=!audio
  $('mute').textContent=audio?'音声オン':'音声オフ'
  $('mute').setAttribute('aria-pressed',String(audio))
  if(audio){window.speechSynthesis?.getVoices();read(state?.current)}
  else window.speechSynthesis?.cancel()
}
$('full').onclick=()=>v.requestFullscreen?v.requestFullscreen().catch(()=>toast('全画面表示に対応していません')):v.webkitEnterFullscreen?.()
v.onclick=()=>{if(state?.current?.gift==='water'&&v.paused)play(state.current,state.now)}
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
    activeId=null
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
