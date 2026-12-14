// Small illustrations for the control panel. No shared SVG ids or remote assets.
const white = '#fff', milk = '#fff9ea', blue = '#68b0eb', sky = '#a7e3fc'
const aqua = '#5dc4ba', mint = '#acebd5', pink = '#ffabb9', rose = '#ef6583'
const gold = '#ffb839', lemon = '#ffe490', lilac = '#b899ec', grape = '#8970c7'
const cocoa = '#714539', caramel = '#c58454', peach = '#ffc599', green = '#61af81'
const path = (fill, d) => '<path fill="'+fill+'" d="'+d+'"/>'
const line = (stroke, width, d) => '<path fill="none" stroke="'+stroke+'" stroke-width="'+width+'" d="'+d+'"/>'
const oval = (fill, cx, cy, rx, ry=rx) =>
  '<ellipse fill="'+fill+'" cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"/>'
const rect = (fill, x, y, w, h, r=0) =>
  '<rect fill="'+fill+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>'
const group = (transform, content) => '<g transform="'+transform+'">'+content+'</g>'
const mirror = drawing => drawing+group('translate(56 0) scale(-1 1)',drawing)
const shine = (x,y,k=1,color=gold) => group('translate('+x+' '+y+') scale('+k+')',
  path(color,'M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z'))
const drop = (x,y,k,fill=blue) => group('translate('+x+' '+y+') scale('+k+')',
  path(fill,'M0-19C-3-10-15 0-15 9A15 15 0 0 0 15 9C15 1 4-9 0-19Z')+
  path(sky,'M-1-15C-6-7-14 2-14 8Q-12 22 1 19C9 17 13 5-1-15Z')+
  line(white,3.3,'M-9 7q-1 6 5 8'))
const bucket =
  line('#569f9f',3,'M12 22C11 0 45 0 44 22')+
  path('#46aaad','M6 22L12 45Q28 55 44 45L50 22Z')+
  path(aqua,'M7 23L13 44Q23 49 32 47L35 25Z')+
  oval('#348c96',28,22,23,7)+oval(sky,28,21,20,5)+
  path('#d6faff','M9 21Q19 17 27 21T47 21Q41 25 26 25T9 21')+
  line('#abf5e5',3.5,'M15 31l2 9')
const bubble = (x,y,r) => group('translate('+x+' '+y+') scale('+(r/12)+')',
  oval('#b7a6ee',0,0,12)+oval('#a2dfef',-.3,-.7,11.4)+oval('#e7faff',0,0,9.5)+
  path('#ffc4df','M-10 6Q0 12 9 2Q5 17-10 6')+
  line(white,3,'M-7-3q1-4 6-5')+oval(white,5,-5,1.8))
const eyes = mirror(oval('#4c353e',20,28,2,2.7)+oval(white,19.5,27,.65)+oval('#f29287',15,33,3.2,1.8))
const muzzle = oval(milk,28,36,10,7)+oval(cocoa,28,33,3.2,2.2)+
  line(cocoa,1.6,'M28 35v1q-3 5-6 1M28 36q3 5 6 1')
const frosting = (x,y,k=1) => group('translate('+x+' '+y+') scale('+k+')',
  path('#f2d7bd','M-7 4C-12-2 3-2-1-10Q12-1 7 4Q0 8-7 4Z')+
  path(white,'M-7 2Q-8-2 0-8Q7-4 3 2T-7 2'))
const cherry = (x,y) => group('translate('+x+' '+y+')',
  line(green,2.1,'M0 0Q0-7 6-8')+oval('#df4269',0,0,5.8)+oval(rose,-1,-1,4.6)+oval('#ffdbe0',-2,-2,1.7))
const blossom = color => Array.from({length:5},(_,i)=>group('rotate('+72*i+')',oval(color,0,-5,4))).join('')+oval(lemon,0,0,3.8)
const party = line(rose,3,'M22 17q5-5 0-11')+line(aqua,3,'M39 33q5-5 11-1')+
  shine(45,13,1.23)+shine(11,12,.78,lilac)+oval(rose,36,6,2.3)+oval(aqua,13,22,2.2)+oval(lilac,49,23,2.5)
const heart = 'M28 49C21 43 5 33 5 20C5 6 21 3 28 15C35 3 51 6 51 20C51 33 35 43 28 49Z'
const ice = (x,y,angle) => group('translate('+x+' '+y+') rotate('+angle+')',
  rect(blue,-8,-8,16,16,4)+rect('#b9eafe',-8,-8,14,13,4)+line(white,2.4,'M-5-1v-3h5'))
const illustrations = {
  egg: oval('#f2d6b2',29,49,16,2.7)+
    path('#c1865e','M29 5C18 5 10 23 10 33C10 56 46 55 46 33C46 21 38 5 29 5Z')+
    path('#e9ae78','M28 5C17 5 10 23 10 32C10 50 40 51 41 33C42 21 36 5 28 5Z')+
    path('#f7c791','M26 6C16 8 9 27 12 34C16 45 35 41 36 29C37 17 33 5 26 6Z')+
    line('#ffefd7',3.7,'M17 23q2-7 6-10')+oval('#ffefd7',16,29,1.6)+
    oval('#d89a6a',32,36,1)+oval('#d89a6a',35,31,.85)+oval('#d89a6a',36,35,.66),
  water: drop(26,27,1)+drop(46,15,.39)+drop(10,12,.31)+shine(45,40,.76,white),
  bucket:bucket+drop(44,34,.36)+drop(50,45,.24),
  pie:path(caramel,'M5 30H51L44 45Q28 51 12 45Z')+
    path('#efb574','M7 31H48L42 42Q27 48 13 42Z')+
    line('#d59455',2.5,'M15 36l2 6M23 37l1 7M33 37l-1 7M41 36l-2 6')+
    oval('#efad68',28,31,24,6)+oval('#fff4eb',28,28,21,6)+
    frosting(16,27)+frosting(39,26)+frosting(28,22,1.35)+cherry(28,13),
  icewater:bucket+ice(20,18,-14)+ice(37,16,16)+shine(45,8,.8,white)+drop(10,37,.34),
  feather:group('rotate(7 28 28)',
    path(grape,'M15 42Q7 14 41 4Q53 11 43 26L35 28L40 29Q33 41 15 42')+
    path('#d6bbf6','M15 42Q11 33 15 25L19 26L17 21Q24 9 41 4Q49 10 43 21L35 24L40 25Q33 34 15 42')+
    path(lilac,'M15 42L41 5Q44 19 15 42')+line('#8067aa',2.3,'M9 51Q18 33 37 13')+
    line('#faf0ff',1.8,'M18 38Q27 22 38 12'))+shine(9,16,.76),
  bubbles:bubble(20,33,16)+bubble(39,15,11)+bubble(43,40,7)+shine(12,10,1)+shine(35,31,.6,white),
  balloon:line(grape,1.8,'M27 34C37 43 17 45 27 52')+path('#d94e76','M27 34l-4 6h9Z')+
    path('#da4d70','M28 4C4 3 9 32 28 36C45 32 52 4 28 4Z')+
    oval(rose,27,18,14,14.5)+oval('#ff9baa',24,14,9,8)+line(white,3.5,'M19 15q1-4 5-5')+shine(46,32,.85),
  rose:line(green,3.2,'M28 25q5 12-4 25')+
    path(green,'M29 45Q31 30 46 31Q43 44 29 45M28 42Q10 41 9 28Q24 29 28 42')+
    path('#d4466b','M10 13Q11 7 17 9Q28 0 37 9Q47 6 45 14Q45 32 27 32Q11 32 10 13Z')+
    path(rose,'M11 11Q27 11 37 28Q13 32 11 11M18 9Q32 2 37 15L31 19Z')+
    path(pink,'M44 10Q41 27 25 28Q27 16 44 10')+line('#ffd9de',2.2,'M18 10q6-5 12 0')+shine(47,7,.59),
  bear:mirror(oval(caramel,13,15,10)+oval(peach,13,15,6))+
    oval(caramel,28,30,22,19)+oval('#ebb580',28,29,22,18)+eyes+muzzle,
  cake:path('#e7a155','M8 23L34 10L49 23V43Q30 53 8 42Z')+
    path(lemon,'M9 25H47V41Q28 49 9 40Z')+path('#ff9cad','M9 31Q28 38 47 31V36Q28 43 9 36Z')+
    path('#f4d5c3','M7 22L34 10L50 22V27Q29 37 7 27Z')+
    path(white,'M7 22L34 10L50 22Q27 33 7 22')+frosting(19,21,.7)+frosting(39,21,.7)+cherry(29,13),
  icecream:path('#c5864c','M13 23H43L30 51Q28 54 26 51Z')+
    path('#f5bc76','M14 24H39L27 50Z')+
    line('#cf9153',1.5,'M20 28l13 13M26 27l10 10M22 40l12-12M25 45l12-12')+
    oval('#e5859d',28,21,17,11)+oval(pink,28,18,16,13)+
    oval(pink,15,24,6)+oval(pink,39,25,6)+oval(pink,28,26,6)+
    line('#fff0f0',3,'M18 16q1-5 7-6')+line(rose,2.5,'M32 11l3 2M27 18l-3 2')+line(gold,2.6,'M34 18l-2 3'),
  catEars:mirror(path('#665062','M8 30Q2 7 9 6Q16 5 25 21Z')+path(pink,'M11 25Q8 15 11 11Q18 15 20 21Z'))+
    line('#57465b',5.4,'M8 46C-6 8 62 8 48 46')+line('#91758c',1.8,'M7 39C5 12 51 12 49 39')+
    path(rose,'M44 24Q32 13 33 27Q30 36 44 30Q56 41 53 27Q54 16 44 24')+oval(pink,44,27,4),
  bunnyEars:mirror(group('rotate(-12 17 20)',oval('#df9dad',16,19,8,17)+oval('#fff5f5',16,18,7.4,16.4)+oval(pink,16,18,4,12)))+
    line('#e584a3',5,'M9 49C6 21 50 21 47 49')+line('#ffdce5',2,'M9 45C10 23 46 23 47 45')+shine(47,12,.73,gold),
  glasses:line(grape,3,'M4 25L10 11M52 25L46 11M23 27q5-5 10 0')+
    mirror(oval(grape,15,29,12,12.5)+oval('#d8f4ff',15,29,9,9.5)+line(white,3,'M10 30q0-5 5-6'))+shine(46,9),
  shades:line('#3f3756',3.5,'M4 22H52M23 26q5-5 10 0')+
    mirror(path('#3f3756','M4 21Q13 19 26 22Q27 41 14 40Q3 40 4 21')+
      path('#686581','M7 24h16q0 12-9 12Q7 36 7 24')+line('#ada8ca',2.6,'M10 31l5-5'))+shine(46,11),
  dance:oval('#e3bfef',27,50,17,2)+oval(pink,28,9,6)+
    line(rose,4,'M9 10q8 11 19 9Q38 18 46 8M25 32Q16 50 8 39M31 32l6 16')+
    path('#cb538d','M21 16Q28 21 35 16L33 24Q41 28 44 35Q27 42 11 35Q14 28 23 24Z')+
    path(pink,'M23 25h9l6 9q-10 5-21 0Z')+shine(8,25,.83)+shine(47,19,.74,lilac),
  heart:path('#df4269',heart)+path(rose,'M28 45C-19 13 21-2 28 16C41 0 64 18 28 45Z')+
    line('#ffd6df',4,'M12 22q-1-7 6-8')+shine(46,11,.88,lemon),
  song:path(grape,'M17 13L46 6V35H42V17L21 22V41H17Z')+path(lilac,'M17 13l29-7v6l-29 7Z')+
    group('rotate(-20 13 41)',oval(grape,13,41,9,7)+oval(lilac,12,39,7,5))+
    group('rotate(-20 38 35)',oval(grape,38,35,9,7)+oval(lilac,37,33,7,5))+shine(8,17)+shine(48,46,.7,rose),
  confetti:party+path('#e99e3b','M6 50l9-29 20 20Z')+path(lemon,'M6 50l9-29 14 15Z')+
    path(rose,'M11 34l10 10-6 2-6-6ZM15 22l19 18-5 2-16-15Z')+
    group('rotate(45 25 31)',oval('#a95082',25,31,14,5))+
    line(lilac,3,'M23 29Q28 14 35 21T47 19')+line(rose,2.5,'M25 30Q41 32 41 44')+oval(aqua,32,13,3),
  snow:Array.from({length:6},(_,i)=>group('rotate('+60*i+' 28 28)',line(blue,3.7,'M28 28V6M20 11l8 7 8-7')+oval(sky,28,5,2.4))).join('')+
    path(sky,'M28 16l10 6v12l-10 6-10-6V22Z')+oval(white,28,28,5),
  wind:line(blue,4.4,'M6 27H40C58 27 50 7 41 14q-3 2-3 5')+
    line(aqua,4.3,'M10 18H24C34 18 32 5 25 7q-3 1-3 4')+
    line('#80cee8',4.2,'M15 36H33C46 36 42 52 33 48q-3-1-3-4')+shine(8,42,.76,lemon),
  bouquet:path(green,'M28 44Q6 39 3 16Q19 17 28 30Q42 14 54 18Q49 38 28 44')+
    group('translate(27 12)',blossom(pink))+group('translate(15 22)',blossom(rose))+
    group('translate(41 22)',blossom(lilac))+group('translate(28 26)',blossom(lemon))+
    path('#eeab90','M5 25L32 39L24 52Z')+path('#ffddbb','M51 24L23 39L34 52Z')+
    path(rose,'M28 39Q13 24 17 42Q13 50 28 43Q42 53 39 40Q42 28 28 39')+oval(pink,28,41,4),
  puppy:oval('#ffdda9',28,28,19,20)+mirror(path(caramel,'M18 10Q6 5 3 24Q1 42 12 34Q18 28 18 10Z'))+
    path(caramel,'M30 10Q47 13 42 29Q32 36 30 10Z')+eyes+
    rect(rose,24,38,8,12,4)+muzzle,
  cat:mirror(path('#eea15d','M8 24V6Q10 3 23 16Z')+path(pink,'M11 21V11L19 17Z'))+
    oval('#ffcc92',28,30,22,18)+path(caramel,'M21 13l4 10 2-11 3 10 4-9Z')+
    eyes+muzzle+mirror(line(cocoa,1.3,'M12 33l-8-2M13 37l-9 2')),
  crown:path('#ec9e27','M5 13l13 11 10-16 10 16 13-11-6 30H11Z')+
    path(lemon,'M6 14l12 10 10-16 10 16 12-10-6 23H12Z')+
    rect(gold,10,37,36,8,3)+mirror(oval(gold,6,13,4)+oval(white,5,12,1.2)+oval(aqua,17,31,2.7))+
    oval(gold,28,8,4)+path(rose,'M28 21l5 7-5 7-5-7Z')+line('#fff5c0',2,'M15 40h22'),
  foam:oval(aqua,28,41,24,7)+bubble(14,32,10)+bubble(25,22,13)+bubble(43,29,10)+
    bubble(39,12,6)+bubble(32,34,13)+bubble(18,39,8)+shine(10,11,.8)+shine(47,41,.74,white),
  chocolate:group('rotate(17 28 28)', rect(cocoa,13,6,30,44,3)+
    [15,29].map(x=>[8,20].map(y=>rect(caramel,x,y,12,10,2)+rect('#a56543',x+2,y+2,10,8,1)).join('')).join('')+
    path('#f7ede2','M12 24l9 6 13-6 10 1v23H12Z')+rect(rose,12,32,32,18,2)+
    path(pink,'M12 31l9 3 23-7v9l-32 6Z')+group('translate(20 31) scale(.3)',path(milk,heart)))+shine(6,23,.7),
  present:rect(rose,9,22,38,26,4)+rect(pink,9,23,32,22,3)+
    line(gold,4,'M28 19C1 16 18-6 28 19C55 16 38-6 28 19Z')+rect(rose,6,17,44,10,3)+
    rect('#ff94ae',6,17,44,7,3)+rect(lemon,24,17,8,31)+oval(gold,28,16,5,4)+shine(47,9,.65),
  finale:party+path('#e89830','M28 12L35 25L51 26L39 37L42 51L28 44L14 51L17 36L6 26L21 25Z')+
    path(lemon,'M28 12L35 25L49 26L37 35L40 47L28 41L16 47L19 35L8 26L21 25Z')+
    path(gold,'M28 12V32L21 25ZM28 32L49 26L37 35L40 47Z')+shine(26,32,1,white),
}

export function giftIcon(id) {
  const body = Object.hasOwn(illustrations,id) ? illustrations[id] : illustrations.present
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true" focusable="false"><g fill="none" stroke="none" stroke-linejoin="round" stroke-linecap="round">'+body+'</g></svg>'
}
