'use strict'
// Each valley shares a horizon and a path. Pixel details use a stable seed so
// reopening a saved quest restores the same landscape.
function valley(canvas, chapter) {
  const {box,oval,line,poly,star,ctx} = Paint.brush(canvas,400,230)
  let seed=737+chapter
  const rnd=(n)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/2**32)}
  const pick=a=>a[rnd(a.length)]
  const palette=[
    ['#7984bd','#f6af8c','#ffe6a4','#fff3bb','#bd7896','#89638b','#57416f',
      '#3b3557','#c47549','#e7a83d','#f9cd59','#a84d46','#642d49','#291b38'],
    ['#3e578e','#76b6b0','#f4df99','#fff7cc','#78a1a8','#567d95','#41436e',
      '#263958','#659258','#97b943','#cfdb65','#33765a','#255161','#1d1c3a'],
    ['#262457','#795792','#ef9f99','#fef0d3','#925e91','#614980','#423560',
      '#2a2956','#8062a2','#be74a1','#f59a88','#734383','#462961','#201a3c']
  ][chapter]
  const [sky,dawn,haze,light,hill,middle,pine,base,moss,leaf,tip,red,redDark,shadow]=palette
  const grad=ctx.createLinearGradient(0,0,0,150)
  grad.addColorStop(0,sky);grad.addColorStop(.52,dawn);grad.addColorStop(.94,haze)
  box(0,0,400,165,grad)
  if(chapter===2) for(let i=0;i<100;i++)star(rnd(400),rnd(75),rnd(2),'#fff4d5')
  const sx=chapter===1?137:245, sy=chapter===2?48:66
  const glow=ctx.createRadialGradient(sx,sy,0,sx,sy,73)
  glow.addColorStop(0,'#fff4bd8a');glow.addColorStop(1,'#ffe3a700'); box(0,0,400,151,glow)
  oval(sx,sy,22,22,light)
  if(chapter===2)oval(sx-7,sy-5,19,19,'#8f628e')
  for(let i=0;i<16;i++){
    const x=rnd(420)-10,y=27+rnd(66),w=10+rnd(48)
    const color=pick(['#fff0be65','#fff5d553','#ffceb480'])
    box(x,y,w,2,color);box(x+5,y-3,w*.62,4,color);box(x-10,y+3,w*.8,1,color)
  }
  for(let i=0;i<5;i++){
    const x=140+rnd(82),y=37+rnd(26)
    line(x-3,y,x,y+1,middle);line(x,y+1,x+3,y-1,middle)
  }

  function ridge(y,depth,c,detail){
    let prev=0
    for(let x=0;x<400;x++) {
      prev=Math.max(-4,Math.min(4,prev+(rnd(3)-1)*.65))
      const a=y+Math.abs(Math.sin((x+detail)*.021))*depth+Math.sin((x+detail)*.056)*6+prev
      box(x,a,1,157-a,c)
      if(rnd(6)===1)box(x,a,1,rnd(5),light+'46')
    }
  }
  ridge(78,25,hill,75)
  ridge(98,16,middle,20)
  function tower(x,y,w,h) {
    box(x,y,w,h,pine);box(x+w*.55,y,w*.45,h,middle)
    box(x-2,y,w+4,4,base);box(x,y,w,2,redDark)
    poly([[x-3,y],[x+w/2,y-w-6],[x+w+2,y]],shadow)
    poly([[x+w/2,y-w-7],[x+w+1,y],[x+w*.6,y]],red)
    box(x+w*.5,y-w-16,1,11,shadow)
    poly([[x+w/2+1,y-w-15],[x+w/2+12,y-w-13],[x+w/2+1,y-w-10]],'#d75241')
    for(let i=0;i<Math.floor(h/10);i++)box(x+w*.61,y+7+i*10,2,4,light)
  }
  box(83,96,56,40,pine);box(92,95,29,36,middle)
  for(let i=0;i<6;i++)box(89+i*7,92,4,6,pine)
  tower(102,73,15,58);tower(121,90,11,44);tower(85,85,11,45)
  function spruce(x,y,h,c) {
    box(x-1,y-h,2,h,c)
    for(let i=0;i<4;i++) {
      const w=Math.ceil(h*(.085+.03*i)),a=Math.round(y-h+i*.16*h)
      poly([[x,a],[x+w,a+.42*h],[x-w,a+.42*h]],c)
    }
  }
  ridge(119,18,pine,116)
  for(let i=0;i<92;i++){
    const x=rnd(420),y=128+rnd(16)
    spruce(x,y,8+rnd(20),pine)
  }
  box(0,138,400,24,chapter===1?'#7cc4ba':'#f4bd98')
  for(let i=0;i<165;i++) box(rnd(400),139+rnd(21),2+rnd(17),1,pick([light,middle,dawn]))
  for(let i=0;i<55;i++) {
    const x=rnd(2)?290+rnd(110):rnd(108)
    spruce(x,159,18+rnd(54),base)
  }

  // A lantern-lit cottage in the middle distance
  function inn(x,y) {
    box(x-12,y-24,34,24,redDark);box(x-10,y-23,24,22,'#bf8060')
    box(x+12,y-31,5,15,base)
    poly([[x-18,y-17],[x-4,y-38],[x+16,y-38],[x+27,y-17]],shadow)
    poly([[x-3,y-36],[x+14,y-36],[x+24,y-19],[x+10,y-19]],red)
    poly([[x-13,y-15],[x-4,y-31],[x+6,y-15]],'#c27854')
    for(let j=0;j<3;j++)line(x+1+j*3,y-32+j*5,x+15+j*3,y-32+j*5,leaf)
    box(x-8,y-13,8,13,shadow);box(x-7,y-11,6,11,'#7b4140')
    for (const w of [x+4,x+15]){box(w-1,y-12,6,9,shadow);box(w,y-11,4,6,light);box(w+1,y-11,1,6,redDark)}
    box(x-5,y-24,4,4,light);box(x-4,y-24,1,4,redDark)
    for(let i=0;i<5;i++)oval(x+16+i*3,y-34-i*5,2+i,2+i,'#fcecce77')
  }
  inn(293,149)
  oval(200,202,263,51,moss)
  oval(170,205,183,49,leaf)
  for(let i=0;i<1900;i++){
    const x=rnd(420), y=155+rnd(82)
    if(Math.abs(x-203)>72+2*(y-155))continue
    box(x,y,1+rnd(4),1,pick([tip,moss,moss,leaf]))
  }
  poly([[264,153],[293,151],[229,172],[314,215],[381,230],[106,230],[165,205],[199,174]],'#df905c')
  poly([[270,153],[292,151],[223,172],[308,214],[348,230],[124,230],[171,205],[204,174]],'#f5b970')
  for(let i=0;i<160;i++) {
    const y=157+rnd(74),x=y<175?272-(y-155)*3+rnd(11):201+rnd((y-165)*3)-(y-175)
    box(x,y,1+rnd(8),1,pick(['#e39a5e','#ffe190','#edab67']))
  }
  oval(199,188,65,10,'#79385661');oval(197,188,42,6,'#59294696')

  function cluster(x,y,rx,ry,c1,c2,c3) {
    oval(x,y,rx,ry,c1)
    for(let i=0;i<42;i++){
      const u=rnd(rx*2)-rx,v=rnd(ry*2)-ry
      if (u*u/(rx*rx)+v*v/(ry*ry)>1) continue
      const col= v>ry*.3?c1:pick([c1,c2,c2,c2,c3])
      oval(x+u,y+v,3+rnd(6),2+rnd(4),col)
      box(x+u+2,y+v-3,2,1,c3)
    }
  }
  function tree(sign) {
    const xx=x=>sign===1?x:399-x
    const branch=(a,b,x,y,w,c)=>line(xx(a)-(sign<0?w-1:0),b,xx(x)-(sign<0?w-1:0),y,c,w)
    const bark='#55304a'
    branch(18,-28,25,149,27,shadow);branch(24,141,5,178,17,shadow)
    branch(30,124,66,178,14,shadow);branch(29,69,102,5,13,shadow)
    branch(21,77,94,58,6,shadow);branch(53,68,66,42,6,shadow)
    branch(42,146,31,77,5,bark);branch(42,77,81,30,4,bark)
    branch(21,99,28,135,2,bark);branch(33,91,23,38,4,bark)
    for (let i=0;i<21;i++) {
      const x=rnd(112), y=rnd(27)-9 + Math.floor((104-x)*.23)
      cluster(xx(x),y,23,17,redDark,red,leaf)
    }
    for(let i=0;i<8;i++) cluster(xx(rnd(155)),-3+rnd(16),25,12,red,leaf,tip)
    for(let i=0;i<22;i++) {
      const x=xx(37+rnd(101)),y=rnd(60)+18
      box(x,y,3,2,pick([leaf,red,tip]));box(x+2,y-1,2,1,leaf)
    }
    for(let i=0;i<10;i++)cluster(xx(rnd(100)),175+rnd(34),25,14,base,redDark,red)
  }
  tree(1);tree(-1)
  function lamp(x,y) {
    const halo=ctx.createRadialGradient(x,y,3,x,y,23)
    halo.addColorStop(0,'#ffbf5077');halo.addColorStop(1,'#ffcd6000')
    box(x-25,y-25,50,50,halo);box(x-6,y-9,13,19,shadow)
    box(x-4,y-7,9,14,'#ff8b3e');box(x-3,y-6,7,11,'#ffdc50');box(x-1,y-5,3,10,light)
    box(x-8,y-10,17,3,shadow);box(x-5,y-12,11,2,shadow);box(x-7,y+7,15,3,shadow);box(x-2,y+10,5,3,shadow)
  }
  box(69,62,1,25,shadow);lamp(69,98)
  box(335,62,1,20,shadow);lamp(335,93)
  // A crooked trail sign, stone steps and wildflowers
  line(106,140,103,185,shadow,6);line(107,141,104,181,'#99543b',3)
  poly([[86,144],[121,143],[129,150],[120,157],[86,158]],shadow)
  poly([[88,146],[120,145],[126,150],[119,155],[88,156]],'#a7603e')
  line(89,146,119,145,'#ebae52',2);box(98,150,17,2,light);line(112,148,116,150,light,2);line(116,150,112,153,light,2)
  for(let i=0;i<22;i++) {
    const x=rnd(2)?rnd(122):298+rnd(108),y=190+rnd(51)
    cluster(x,y,24,10,shadow,base,redDark)
  }
  for (let i=0;i<100;i++) {
    const x=rnd(2)?rnd(136):266+rnd(136),y=181+rnd(53)
    const height=3+rnd(10)
    const col=pick([red,redDark,leaf,base])
    line(x,y,x-3,y-height,col,2);line(x,y,x+4,y-height+3,col)
    if(i%4===0)star(x-3,y-height,2,pick([light,tip,'#fa8972']))
  }
  for(const [x,y,k] of [[81,201,7],[64,210,5],[309,201,9],[328,206,5],[359,179,4],[121,182,4]]){
    box(x-2,y-k,4,k+4,light);oval(x,y-k,k+1,k-2,shadow)
    oval(x,y-k-1,k,k-3,'#dc5543');box(x-3,y-k-3,3,2,light);box(x+2,y-k-1,2,2,light)
  }
  for(let i=0;i<23;i++)star(21+rnd(352),66+rnd(162),rnd(3),'#ffed9e')
}
