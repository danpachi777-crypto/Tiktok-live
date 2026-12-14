// Rehearsal effects in a 360 × 640 lens plane. Every sample is a function of
// elapsed time, so two viewers and a seek into the clip see the same splash.
const seconds={egg:4.6,pie:5.2,bucket:6}
const tau=2*Math.PI
const unit=x=>Math.max(0,Math.min(1,x))
const ease=x=>1-(1-unit(x))**3
const rand=i=>{const x=Math.sin(i*71.349+13.78)*14291.17;return x-Math.floor(x)}
function ellipse(c,x,y,rx,ry,fill,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fillStyle=fill;c.fill()
}
function stops(g,colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function radial(c,x,y,r,...colors){
  return stops(c.createRadialGradient(x,y,0,x,y,r),colors)
}
function trail(c,x,y,w,h,fill){
  c.beginPath();c.moveTo(x-w,y)
  c.bezierCurveTo(x-w*.23,y+h*.56,x-w*.22,y+h*.83,x-w*.53,y+h)
  c.bezierCurveTo(x-w*.7,y+h+w,x+w*.7,y+h+w,x+w*.53,y+h)
  c.bezierCurveTo(x+w*.22,y+h*.83,x+w*.23,y+h*.56,x+w,y)
  c.fillStyle=fill;c.fill()
}
function bead(c,x,y,r,stretch=1){
  c.save();c.translate(x,y);c.scale(r,r*stretch)
  ellipse(c,.06,.12,1,1,'rgba(26,52,62,.16)')
  ellipse(c,0,0,1,1,radial(c,-.24,-.32,1.42,'#f4ffff25','#f5ffff0c','#7dafbe55','#d9f8ffe6'))
  ellipse(c,-.35,-.53,.31,.12,'#ffffffed',-.59)
  ellipse(c,.4,.67,.23,.09,'#ffffffcc',-.42)
  c.restore()
}
function shell(c,side=0){
  // Irregular crack through the middle separates the two falling pieces.
  c.save()
  if(side){
    c.beginPath();c.moveTo(-33,-3)
    for(let i=0;i<10;i++)c.lineTo(-27+6*i,rand(i+2)*13-6)
    c.lineTo(35,side*46);c.lineTo(-35,side*46);c.closePath();c.clip()
  }
  c.beginPath();c.moveTo(0,-38)
  c.bezierCurveTo(16,-38,29,-9,29,8)
  c.bezierCurveTo(29,46,-29,46,-29,8)
  c.bezierCurveTo(-29,-9,-16,-38,0,-38)
  c.fillStyle=radial(c,-12,-17,57,'#fffef4','#ffe9c9','#eabd8e','#b57856','#fff1d9')
  c.fill();c.lineWidth=.7;c.strokeStyle='#a0715055';c.stroke();c.clip()
  for(let i=0;i<74;i++)ellipse(c,rand(51+i)*60-30,rand(i+400)*76-38,.25+rand(i)*.55,.44,'#99512b38')
  ellipse(c,-13,-16,4,10,'#ffffff5e',.5)
  c.restore()
}
function cream(c,x,y,r){
  ellipse(c,x,y,r,r*.93,radial(c,x-r*.27,y-r*.4,r*1.42,'#ffffff','#fffdf7','#fbf1df','#dbbd9f'))
}
function pie(c){
  ellipse(c,0,6,58,57,'#873e21')
  for(let i=0;i<32;i++){
    const a=tau*i/32, x=53*Math.cos(a), y=53*Math.sin(a)
    ellipse(c,x,y,7,7,radial(c,x-3,y-3,11,'#ffdf91','#e5a34f','#9c471e'))
  }
  ellipse(c,0,0,49,49,'#d1a579')
  for(let i=0;i<29;i++){
    const a=i*2.4,r=41-i*1.34
    cream(c,Math.cos(a)*r,Math.sin(a)*r,12+rand(i)*5)
  }
  cream(c,0,0,17)
  ellipse(c,1,-7,10,10,radial(c,-3,-12,16,'#ffadb0','#e63246','#940f2b','#6c0d24'))
  ellipse(c,-3,-12,2.5,1.5,'#ffedea',-.42)
}
function incoming(c,egg,x,y,t){
  const u=unit(t/.45),s=(egg ? .36 : .3)+.73*u*u
  c.save()
  c.translate(x+(egg?-1:1)*(x+70)*(1-u),y+(1-u)*(300-209*u))
  c.scale(s,s);c.rotate((egg?-1:1)*(.3+(1-u)*2.45))
  if(egg)shell(c);else pie(c)
  c.restore()
}
function splat(c,egg,x,y,t){
  if(t>=2.45)return
  const spread=.45+.55*ease(t/.19)
  c.save()
  c.globalAlpha=1-ease((t-1.45)/1)
  c.translate(x,y+18*t*t)
  c.scale(spread,spread*(1+.15*t))
  const base=egg?'#fffae43b':'#fffaf1'
  for(let i=0;i<6;i++){
    const dx=-57+i*22, l=(12+47*rand(i))*Math.min(1.5,t**1.65)
    trail(c,dx,20,5+rand(i+31)*10,l+18,base)
  }
  // Surface tension stretches the perimeter into uneven fingers.
  c.beginPath()
  for(let i=0;i<=156;i++){
    const a=tau*i/156
    const lobe=Math.max(0,Math.sin(11*a+.7*Math.sin(a*7)))**5
    const r=61+8*Math.sin(a*7)+6*Math.sin(a*3)+lobe*(23+15*Math.cos(3*a))*(1-ease(t/1.2))
    c.lineTo(r*Math.cos(a)*1.15,r*Math.sin(a)*.84)
  }
  c.closePath()
  c.fillStyle=egg?radial(c,0,6,78,'#fff5ca8a','#ffefbc50','#fffde13b','#ffffe79c')
                  :radial(c,-8,-14,90,'#fffcf7','#fffdf9','#fffaf1','#e3cbb2')
  c.fill()
  c.lineWidth=1.4;c.strokeStyle=egg?'#ffffffe0':'#fffbecb0';c.stroke()
  if(egg){
    c.translate(0,t*t*24)
    const yolk=radial(c,-9,-13,53,'#fff39e','#ffcc33','#ff9408','#ed6305')
    trail(c,5,10,11,15+22*t*t,'#ffa00bdf')
    ellipse(c,0,0,32,29+t*3,yolk,.2)
    ellipse(c,-10,-15,9.5,3.8,'#ffffffaa',-.48)
    ellipse(c,-20,-7,2.4,2.4,'#fffdf2')
  }else{
    for(let i=0;i<46;i++){
      const a=i*2.4,r=63*Math.sqrt(rand(i+72))
      cream(c,Math.cos(a)*r,Math.sin(a)*r*.75,3+12*rand(i))
    }
  }
  c.restore()
  if(egg&&t<1.1){
    for(const d of [-1,1]){
      c.save();c.translate(x+d*154*t,y+24*d+t*(-194+d*64)+615*t*t)
      c.rotate(d*(.1+t*6));shell(c,d);c.restore()
    }
  }
}
function spray(c,gift,x,y,t){
  if(t>1.5)return
  const water=gift==='bucket'
  c.save();c.globalAlpha=1-ease((t-.73)/.77)
  for(let i=0;i<(water?75:52);i++){
    const a=i*2.4,v=135+rand(i+9)*362,dx=v*Math.cos(a),dy=v*Math.sin(a)
    const xx=x+dx*(t+.11),yy=y+dy*(t+.09)+445*t*t
    if(xx< -16||xx>376||yy< -16||yy>656)continue
    const r=1+rand(i+16)**2*6
    if(water||gift==='egg'&&i%3!==0)bead(c,xx,yy,r,1.25)
    else ellipse(c,xx,yy,r*(2.15-ease(t/.5)),r,gift==='egg'?'#ffb71a':'#fffdf6',Math.atan2(dy+890*t,dx))
  }
  c.restore()
}
function pour(c,t){
  if(t<0||t>1.29)return
  c.save();c.globalAlpha=1-ease((t-.79)/.5)
  // A thick front followed by thinner, separately accelerating rivulets.
  for(let i=0;i<22;i++){
    const u=t-rand(i)*.15,w=4+rand(i+22)*15
    if(u<=0)continue
    const head=-20+373*u+984*u*u
    const lag=Math.max(0,u-.26-rand(i+55)*.28)
    const tail=-30+373*lag+984*lag*lag
    const x=74+i*10+Math.sin(19*u+i)*3
    const slope=(i-10)*.023
    const flow=stops(c.createLinearGradient(x-w,w*slope,x+w,-w*slope),['#f0ffff85','#d8faff36','#ffffff0b','#74bad042','#e9ffff8f'])
    c.beginPath()
    for(const d of [-1,1])for(let k=0;k<=20;k++){
      const f=d===-1?k/20:1-k/20,y=tail+f*(head-tail)
      const arc=slope*y+Math.sin(13*f+i+14*u)*4+3*Math.cos(21*f-i-12*u)
      const width=w*(.57+f*.48+.19*Math.sin(f*11+i+u*13))*ease(3*f)
      c.lineTo(x+arc+d*width,y)
    }
    c.closePath();c.fillStyle=flow;c.fill()
    if(head<655){
      const center=x+slope*head
      bead(c,center,head,w*.84,1.31)
      for(let j=1;j<=3;j++)bead(c,center+(rand(i*37+j)-.5)*65,head+rand(i*23+j)*69,rand(i*17+j)*3+.6,1.7)
    }
  }
  c.restore()
}
function drips(c,gift,t){
  const water=gift==='bucket'
  for(let i=0;i<(water?49:18);i++){
    const start=.03+rand(200+i)*.28
    if(t<start)continue
    const d=t-start, r=1.2+rand(i+27)**2*5, x=10+340*rand(145+i)
    const y=88+rand(i+35)*242+d*d*(8+rand(i+56)*45)
    if(y>640||y<159&&Math.abs(x-180)<57)continue
    c.save();c.globalAlpha=1-ease((d-1.48)/1.72)
    if(gift==='pie')cream(c,x,y,r)
    else bead(c,x,y,r,1.01+d*.32)
    c.restore()
  }
}
export function drawGift(canvas,gift,progress){
  const c=canvas.getContext('2d')
  if(!c)return
  c.clearRect(0,0,canvas.width,canvas.height)
  if(!Object.hasOwn(seconds,gift)||!Number.isFinite(progress))return
  const t=progress*seconds[gift]
  if(t<0||t>=4)return
  const w=Math.min(1080,Math.max(1,Math.round(canvas.clientWidth*(globalThis.devicePixelRatio||1))))
  if(canvas.width!==w||canvas.height!==Math.round(w*16/9)){
    canvas.width=w;canvas.height=Math.round(w*16/9)
  }
  c.save()
  c.scale(canvas.width/360,canvas.height/640)
  const egg=gift==='egg',water=gift==='bucket',x=egg?140:water?180:209,y=egg?179:water?156:205
  if(water)pour(c,t-.11)
  else if(t<.45)incoming(c,egg,x,y,t)
  else splat(c,egg,x,y,t-.45)
  if(t>=.45){spray(c,gift,x,y,t-.45);drips(c,gift,t-.45)}
  c.restore()
}
