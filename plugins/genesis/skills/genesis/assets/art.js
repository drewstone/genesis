'use strict'
// Original sprites, painted on an integer grid. Everything renders offline.
const Paint = (() => {
  const ink = '#2a1b31', gold = '#ffc665', sun = '#fff2ac'
  function brush(canvas, width, height) {
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false
    const box = (x,y,w,h,color) => {
      ctx.fillStyle = color
      ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
    }
    function oval(x,y,rx,ry,c) {
      for (let j = -ry; j <= ry; j++) {
        const k = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.35)) ** 2))
        box(x-k,y+j,2*k+1,1,c)
      }
    }
    function line(x1,y1,x2,y2,c,w=1) {
      const n = Math.max(1, Math.abs(x1-x2), Math.abs(y1-y2))
      for (let i=0; i<=n; i++) box(x1+(x2-x1)*i/n, y1+(y2-y1)*i/n, w, w, c)
    }
    function poly(points, c) {
      const ys = points.map(p=>p[1])
      for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
        const xs = []
        points.forEach(([x0,y0],i) => {
          const [x1,y1] = points[(i+1)%points.length]
          if ((y0>y)!==(y1>y)) xs.push(x0+(y-y0)*(x1-x0)/(y1-y0))
        })
        xs.sort((a,b)=>a-b)
        for(let i=0; i<xs.length; i+=2) box(Math.round(xs[i]),y,Math.round(xs[i+1])-Math.round(xs[i])+1,1,c)
      }
    }
    function star(x,y,r,c) {
      box(x-r,y,2*r+1,1,c); box(x,y-r,1,2*r+1,c)
      if(r>2) box(x-1,y-1,3,3,c)
    }
    return { ctx, box, oval, line, poly, star }
  }
  function sprout(box, oval, line, x, y) {
    line(x,y,x+1,y-6,ink,2)
    oval(x-3,y-6,4,2,ink); oval(x+5,y-8,4,3,ink)
    oval(x+5,y-8,3,2,'#83ba43'); oval(x-3,y-6,3,1,'#a5d043')
    box(x+5,y-10,3,2,'#d4e952'); line(x+1,y-3,x+6,y-8,'#4d833e')
    box(x,y-4,1,5,'#92bc3d')
  }
  function hero(canvas, gear = 'hood', mood = 'ready', blink = false) {
    const {box,oval,line,poly,star} = brush(canvas,64,66)
    const hood = gear === 'hood', smith = gear === 'apron'
    const [dark,mid,light,rim] = hood ? ['#114442','#187060','#33a978','#8dd771']
      : smith ? ['#632f37','#9e4733','#d57444','#ffa94c']
      : ['#45295e','#653684','#9250a1','#dc8eb1']
    // Satchel and boots
    oval(14,44,9,10,ink); oval(14,43,7,9,'#72383c'); oval(13,40,7,6,'#bd6140')
    box(6,43,15,2,'#452337'); box(9,42,4,5,ink); box(10,43,2,3,gold)
    for(const x of [22,41]) {
      oval(x,59,8,5,ink); oval(x,58,6,4,'#693143')
      box(x-5,56,10,3,'#a95841'); box(x-3,56,3,2,'#e5874b')
      box(x-6,61,12,1,'#381f37')
    }
    // A lumpy, warm golden tuber
    oval(31,37,21,22,ink); oval(29,45,20,14,ink)
    oval(31,37,19,20,'#a45641'); oval(29,44,18,13,'#ae5b42')
    oval(32,36,18,18,'#e4974c'); oval(31,37,17,16,'#ffca6c')
    oval(34,35,14,13,'#ffdb88')
    if(!smith) {
      oval(30,32,22,21,ink)
      oval(30,32,20,19,dark); oval(30,30,19,17,mid)
      oval(29,26,17,12,light); oval(24,21,9,5,rim)
      if(hood) {
        poly([[12,26],[10,14],[18,15],[21,21]],ink)
        poly([[13,23],[12,16],[17,17],[19,21]],mid)
        poly([[41,18],[49,14],[48,28],[43,25]],ink)
        poly([[42,19],[47,17],[46,24]],light)
      }
      oval(34,36,18,14,ink); oval(34,36,16,13,'#ae5942')
      oval(34,35,16,12,'#ea984c'); oval(35,36,15,11,'#ffcd71')
      oval(36,35,13,9,'#ffdf8c')
    }
    // Cape or apron
    poly([[12,45],[24,46],[48,44],[54,56],[41,58],[24,60],[9,55]],ink)
    poly([[14,45],[44,44],[51,54],[39,56],[24,58],[12,54]],dark)
    poly([[16,45],[26,49],[22,56],[14,53]],mid)
    poly([[27,49],[42,45],[42,55],[26,57]],mid)
    line(27,54,42,53,light,2)
    if (smith) {
      box(19,44,5,9,'#532638'); box(43,44,4,8,'#532638')
      box(21,47,3,2,gold); box(43,47,2,2,gold)
      box(28,51,10,5,'#59263b');box(29,52,8,3,'#be6240')
    } else {
      line(16,44,30,49,ink,4); line(18,44,30,48,light,2)
      line(32,49,48,43,ink,3); line(32,48,47,43,light,2)
      oval(32,49,4,3,ink); oval(32,49,3,2,gold); box(31,47,2,2,sun)
      if(!hood) star(41,51,2,gold)
    }
    // Freckles, blush and eyes
    for (const [x,y] of [[24,32],[27,30],[42,29],[45,31],[34,25],[19,38],[38,44]])
      box(x,y,2,1,'#ce7845')
    for (const x of [28,42]) {
      oval(x+(x===28?-4:3),40,3,1,'#f48858')
      if(blink) box(x-2,37,5,1,ink)
      else if (mood==='happy') {
        line(x-2,37,x,35,ink,2); line(x,35,x+2,37,ink,2)
      } else {
        oval(x,36,2,3,ink); box(x-1,34,2,2,'#fff8d9')
        if(mood==='sad') line(x-2,32,x+1,31,ink)
      }
    }
    if(mood==='sad') {
      box(34,41,3,1,ink); box(33,42,1,1,ink); box(37,42,1,1,ink)
      box(26,39,2,3,'#97e5e8')
    } else {
      box(33,40,1,2,ink); box(37,40,1,2,ink); box(34,41,3,mood==='happy'?3:1,ink)
      if(mood==='happy') box(34,43,3,1,'#f88a6e')
    }
    if(smith) {
      box(13,22,37,6,ink); box(13,24,36,2,'#9b5038')
      for(const x of [26,42]) {
        oval(x,23,8,6,ink); oval(x,23,7,5,'#d5723f')
        oval(x,23,6,4,ink); oval(x,22,5,3,'#376179')
        box(x-3,20,4,2,'#9cdecc'); box(x+1,24,3,1,'#5596ac')
      }
    } else if (!hood) {
      poly([[11,25],[18,9],[35,3],[45,8],[35,11],[46,22]],ink)
      poly([[14,24],[20,10],[35,5],[41,8],[32,10],[43,21]],mid)
      poly([[15,22],[21,11],[29,8],[24,13],[23,22]],light)
      oval(30,23,27,5,ink); oval(30,22,25,4,mid)
      line(12,20,42,17,gold,2); star(24,14,2,sun)
      oval(45,10,3,3,ink);oval(45,10,2,2,gold)
    }
    if (hood || smith) sprout(box,oval,line,30,smith?18:14)
    // A hand and a tool distinctive to each class
    oval(17,50,5,5,ink); oval(17,49,4,4,'#d78243'); oval(18,48,3,3,'#ffca6b')
    line(55,36,53,60,ink,4); line(56,36,54,59,'#b1613d',2)
    if (smith) {
      box(48,28,16,10,ink); box(50,30,12,6,'#647184')
      box(50,30,12,2,'#bfc5bd');box(51,32,2,4,'#9fa3ac');box(55,28,4,10,ink);box(56,29,2,8,gold)
    } else if(hood) {
      oval(56,39,6,7,ink);box(52,36,9,9,'#ca7436');box(53,36,7,7,gold);box(55,37,3,6,sun)
      box(51,35,11,2,'#593435');box(54,32,5,3,'#d59b42');box(52,44,9,2,ink)
    } else {
      oval(56,36,6,7,ink);oval(56,36,5,6,gold);oval(56,36,4,5,'#644493')
      oval(57,35,3,3,'#d493e4');star(57,34,2,'#fff4ef')
    }
    oval(52,49,5,4,ink); oval(52,48,4,3,'#ffb459');box(51,46,4,2,'#ffe194')
  }

  function icon(canvas, name) {
    const {box,oval,line,poly,star}=brush(canvas,24,24)
    if(name==='tea') {
      box(8,2,8,8,ink);box(9,3,6,4,'#c67a4c');box(10,5,4,3,'#f5c686')
      oval(12,15,8,8,ink); oval(12,15,6,6,'#accacc')
      oval(12,16,5,5,'#994ca3');box(7,12,11,5,'#e68ad1')
      box(6,7,12,3,ink);box(7,7,10,2,sun);box(8,13,2,4,'#fbe8ff');star(17,5,2,sun)
    } else if(name==='lantern') {
      oval(12,6,5,5,ink);oval(12,6,3,3,gold);oval(12,6,2,2,ink)
      box(5,7,15,14,ink);box(7,8,11,11,'#ef7840')
      oval(12,14,3,4,'#ffce56');box(11,13,3,4,'#fff9c4')
      for(const y of [7,19]) {box(4,y,17,3,ink); box(5,y,15,2,'#d5883d');box(6,y,7,1,gold)}
    } else if(name==='hammer') {
      line(13,7,2,18,ink,5);line(13,8,3,18,'#a95538',3);line(13,9,4,18,'#eeaa5a')
      poly([[6,6],[12,0],[23,11],[17,17]],ink);poly([[8,6],[12,2],[21,11],[17,15]],'#8897a8')
      line(9,6,12,3,'#cfefec',2);line(16,13,19,10,'#5c5e84',2);line(11,8,15,4,ink,2);line(12,9,16,5,'#e2a153',2)
    } else if(name==='mirror') {
      line(7,13,2,18,ink,5);line(8,13,3,18,gold,3)
      oval(14,9,8,8,ink);oval(14,9,7,7,'#e99b43');oval(14,9,6,6,sun)
      oval(14,9,5,5,'#7860bd');oval(15,8,4,4,'#b0a4ff')
      line(11,9,15,5,'#efffff',2);star(20,4,2,sun)
    } else if (name==='eye') {
      oval(12,12,11,7,ink);oval(12,12,9,5,'#fff3c0');oval(12,12,5,5,'#43b7a0')
      oval(12,12,3,4,ink);box(13,9,2,2,'white');star(18,5,3,gold)
    } else if (name==='mail') {
      box(2,5,20,15,ink);box(3,6,18,13,'#f0bb73')
      for(let i=0;i<3;i++) {line(3,6+i,12,13+i,'#a35a3d');line(12,13+i,20,6+i,'#a35a3d')}
      poly([[3,6],[21,6],[12,14]],'#ffe3a3')
      oval(12,14,3,3,ink);oval(12,14,2,2,'#ed6a50')
    } else if (name==='crown') {
      poly([[1,5],[7,10],[11,2],[16,10],[22,5],[19,21],[4,21]],ink)
      poly([[3,8],[8,12],[11,5],[16,12],[20,8],[18,19],[5,19]],gold)
      box(5,16,14,2,'#d67b3d');oval(11,14,2,3,'#e5555c');star(11,4,2,sun)
    } else if (name==='lock') {
      oval(12,9,7,7,ink);oval(12,9,6,6,'#ad92ad');oval(12,9,4,4,ink)
      box(3,9,18,13,ink);box(5,10,14,10,'#82678c');box(6,11,12,2,'#ae91ac');oval(12,14,2,2,ink);box(11,15,3,3,ink)
    } else if (name==='heart') {
      const shape=['01100110','11111111','11111111','11111111','01111110','00111100','00011000']
      shape.forEach((row,i) => [...row].forEach((v,j) => {if(v==='1')box(j*3,2+i*3,3,3,i<4?'#fa736c':'#cf4756')}))
      box(4,5,4,3,'#ffe1ae')
    } else {
      oval(11,15,9,8,ink);oval(11,15,7,6,'#e59644');oval(12,14,6,5,gold)
      sprout(box,oval,line,10,10)
      box(8,13,2,3,ink);box(15,13,2,3,ink);box(11,17,3,1,ink)
    }
  }
  return {hero, icon, brush}
})()
