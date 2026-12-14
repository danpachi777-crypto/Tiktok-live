'use strict'
const assert = require('node:assert/strict')
const { createServer } = require('node:net')
const { once } = require('node:events')
const { spawn } = require('node:child_process')
const { setTimeout: sleep } = require('node:timers/promises')
const { chromium } = require('playwright')
const cwd = __dirname
const mobile = process.argv.includes('--mobile')
const fast = process.argv.includes('--fast')
const host = '127.0.0.1'
async function freePort(){
  const probe = createServer()
  probe.listen(0,host)
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise(done => probe.close(done))
  return port === 47831 ? freePort() : port
}
async function main(){
  const port = await freePort(), root='http://'+host+':'+port
  const child = spawn(process.execPath,['server.mjs'], {cwd, env:{...process.env,PORT:String(port),NO_LOCAL_MODEL:'1'}, stdio:['ignore','pipe','inherit']})
  const exited=once(child,'exit')
  const kill=()=>child.kill('SIGTERM')
  process.once('exit',kill)
  let browser
  try{
    const ready = await Promise.race([once(child.stdout,'data',{signal:AbortSignal.timeout(10000)}),exited.then(()=>null)])
    assert(ready && String(ready[0]).includes(root),'Test server did not start on its private port')
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-networking']})
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1366,height:900}})
    await page.route('**/*',r=>r.request().url().startsWith(root+'/')?r.continue():r.abort())
    const failures=[]
    page.on('pageerror',e=>failures.push(e.message))
    page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url())})
    page.setDefaultTimeout(9000)
    await page.goto(root)
    await page.waitForFunction(()=>!document.querySelector('#toggle')?.disabled && document.querySelector('.preview')?.offsetHeight>0)
    const preview=page.locator('.preview')
    async function waitFor(which,timeout=13500){
      const end=Date.now()+timeout
      while(Date.now()<end){
        const s=await (await page.request.get(root+'/state')).json()
        const mode=!s.running?'stopped':s.current?.gift||s.current?.kind||(s.pending?'pending':'idle')
        if(mode===which)return s
        await sleep(125)
      }
      throw Error('No transition to '+which)
    }
    async function measure(label,shouldMove=true){
      const n=7
      const frames=[]
      for(let i=0;i<n;i++){
        if(i)await sleep(143)
        frames.push((await preview.screenshot({timeout:3500})).toString('base64'))
      }
      const stats=await page.evaluate(async frames=>{
        const canvas=document.createElement('canvas')
        const w=canvas.width=90,h=canvas.height=160
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const samples=[]
        for(const f of frames){
          const image=await createImageBitmap(new Blob([Uint8Array.from(atob(f),c=>c.charCodeAt(0))],{type:'image/png'}))
          ctx.drawImage(image,0,0,w,h)
          image.close()
          samples.push(ctx.getImageData(0,0,w,h).data)
        }
        let transitions=0, peak=0
        for(let n=1;n<samples.length;n++){
          let changed=0
          const a=samples[n-1],b=samples[n]
          for(let i=0;i<a.length;i+=4) if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>=15) changed++
          if(changed>8)transitions++
          peak=Math.max(changed,peak)
        }
        return {transitions, peak: (100*peak/(w*h)).toFixed(2)}
      },frames)
      const unique=new Set(frames).size
      const pass=shouldMove ? unique>=3&&stats.transitions>=2 : unique===1
      const result=label+': '+unique+'/'+n+' distinct preview frames, '+stats.transitions+' transitions, peak changed pixels '+stats.peak+'%'
      console.log(pass?'PASS':'FAIL',result)
      if(!pass)failures.push(result)
    }
    await waitFor('stopped')
    await page.click('#toggle')
    await waitFor('idle')
    await sleep(420)
    await measure('idle')
    for(const kind of ['comment','water','egg','pie','bucket']){
      if(kind==='comment'){
        await page.fill('#comment','お部屋の雰囲気がかわいいです！')
        await page.click('#sendButton')
      } else await page.click('[data-gift="'+kind+'"]')
      const s=await waitFor(kind)
      await sleep(320)
      await measure(kind)
      const active=await (await page.request.get(root+'/state')).json()
      if(active.current?.id!==s.current.id)failures.push(kind+' expired while sampling')
      if(fast&&kind!=='bucket'&&active.current)await page.click('#skip')
      await waitFor('idle')
      await sleep(550)
    }
    await measure('returned to idle')
    await page.click('#toggle')
    await waitFor('stopped')
    await sleep(700)
    await measure('after stop',false)
    assert.deepEqual(failures,[])
    console.log('Motion QA passed',mobile?'mobile':'desktop',fast?'manual skip / last gift auto':'auto')
  }finally{
    kill()
    const force=setTimeout(()=>child.kill('SIGKILL'),2000)
    try{await exited}finally{clearTimeout(force);process.off('exit',kill);await browser?.close()}
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
