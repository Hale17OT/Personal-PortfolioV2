// Original silent motion diagrams. No product UI, screenshots or recordings are simulated.
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const fs = require('node:fs/promises')
const films = [
  ['movn','Movn Platform','#ffb962','Intake & quotes','Move operations','Stripe payments'],
  ['shoptr','ShopTR','#5ceed0','Inventory by tenant','Stock history','Low-stock alerts'],
  ['checklist-app','Safety Checklist','#8bddff','Ethiopian Airlines','Mobile checklists','Built with Flutter'],
  ['power-platform','Power Platform','#c8a1ff','Power Apps','Automated flows','Power BI dashboards'],
  ['folder-icon-generator','Folder Icon Generator','#ff9871','Choose an image','Create a folder icon','Export for Mac or PC'],
  ['power-canvas','PowerCanvas','#ff97c9','Project files','Declarative inputs','Delivery plans'],
  ['ninth','NINTH','#a6a5ff','Live sports data','Statistical analysis','Patterns in play'],
]

function paint({film,i,frame}) {
  const [id,title,c,...phrases] = film
  const t = frame / 24, a = t*Math.PI/6, tau = Math.PI*2
  const {sin,cos} = Math
  const canvas = document.createElement('canvas')
  canvas.width=960;canvas.height=540
  const g=canvas.getContext('2d')
  g.fillStyle='#0c1118'
  g.fillRect(0,0,960,540)
  const grad=g.createRadialGradient(480,265,30,480,265,490)
  grad.addColorStop(0,c+'30');grad.addColorStop(1,c+'00')
  g.fillStyle=grad;g.fillRect(0,0,960,540)
  g.translate(480,263)
  g.lineCap='round';g.lineJoin='round'
  function line(points,w=3,color=c) {
    g.strokeStyle=color;g.lineWidth=w;g.beginPath()
    for(const [x,y] of points) g.lineTo(x,y)
    g.stroke()
  }
  function dot(x,y,r,fill=c) {
    g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,tau);g.fill()
  }
  function ring(x,y,r,color=c,w=2) {
    g.beginPath();g.arc(x,y,r,0,tau);g.strokeStyle=color;g.lineWidth=w;g.stroke()
  }
  function box(x,y,w,h,color=c) {
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  for(let k=0;k<122;k++){
    const b=k*2.4+a*.21, r=130+(k*89%420)
    dot(r*cos(b),r*sin(b)*.52,1.5+.55*sin(k+a*4),c+'66')
  }
  for(let k=0;k<80;k++){
    const b=k*tau/80+a*.25
    const r=119+4*sin(4*b-a*3)
    line([[r*cos(b),r*sin(b)],[(r+(k%5?4:11))*cos(b),(r+(k%5?4:11))*sin(b)]],2,c+'72')
  }
  const phase = Math.floor(t/4)
  const f=(t%4)/4
  const pulse=(1-cos(a*6))*.5
  const warm='#ffebc8'
  g.save()
  if(id==='movn'){
    line([[-300,58],[-184,58],[-122,21],[145,21],[190,-28],[300,-28]],3,c+'aa')
    for(const x of [-300,-184,190,300]){ring(x,x<0?58:-28,7);dot(x,x<0?58:-28,3,warm)}
    g.translate(25*sin(a*2),-12+2*sin(a*12))
    line([[-67,29],[-67,-37],[17,-37],[17,29],[-67,29]],5)
    line([[17,-16],[47,-16],[69,9],[69,29],[17,29]],5,warm)
    for(const x of [-41,45]){dot(x,32,14,'#14202a');ring(x,32,13,warm,4);dot(x,32,5)}
    line([[-94,-18],[-80,-18]],4);line([[-104,1],[-80,1]],3)
  }else if(id==='shoptr'){
    for(let j=0;j<3;j++){
      const x=j*53-53
      for(let k=0;k<3;k++){
        const y=45-47*k
        if(k===2&&j===phase)g.globalAlpha=.25+.75*pulse
        box(x-20,y-17,40,35,c+'36')
        line([[x-20,y+18],[x-20,y-17],[x+20,y-17],[x+20,y+18],[x-20,y+18]])
        line([[x-6,y-6],[x+6,y-6]],4,warm);g.globalAlpha=1
      }
    }
    line([[-232,66],[232,66]],2,c+'88')
  }else if(id==='checklist-app'){
    g.rotate(-.08+.08*cos(a))
    g.strokeStyle=c;g.lineWidth=5;g.beginPath();g.roundRect(-55,-91,110,182,14);g.stroke()
    for(let j=0;j<3;j++){
      const y=-39+j*39
      ring(-27,y,10,c+'88');line([[-4,y],[33,y]],4,warm)
      if(j<phase||j===phase&&f>.13)line([[-35,y],[-29,y+6],[-16,y-8]],5)
    }
    line([[-12,77],[12,77]],4)
  }else if(id==='power-platform'){
    for(let j=0;j<3;j++){
      const angle=a+j*tau/3
      const x=66*cos(angle),y=66*sin(angle)
      line([[0,0],[x,y]],3,c+'88')
      dot(x,y,26,'#20202e');ring(x,y,26,j===phase?warm:c,4)
      for(let k=0;k<3;k++)box(x-12+k*9,y+9,6,-(k+1)*7)
    }
    dot(0,0,12,warm)
  }else if(id==='folder-icon-generator'){
    g.rotate(-.09*sin(a*2))
    line([[-78,53],[-78,-52],[-27,-52],[-9,-32],[78,-32],[78,53],[-78,53]],6)
    g.translate(0,14-25*pulse)
    box(-57,-37,114,78,'#24212b')
    line([[-57,-37],[57,-37],[57,41],[-57,41],[-57,-37]],3,warm)
    line([[-51,34],[-13,-5],[12,20],[30,2],[51,23]],5)
    dot(27,-17,9,warm)
  }else if(id==='power-canvas'){
    for(let j=0;j<3;j++){
      const y=j*54-54
      line([[-52,0],[-20,0],[-20,y],[32,y]],3,c+'99')
      box(32,y-15,44,30,c+'38');line([[32,y-15],[76,y-15],[76,y+15],[32,y+15],[32,y-15]],3)
      if(j===phase)dot(54,y,7+3*pulse,warm)
    }
    ring(-64,0,17,warm,4)
  }else{
    for(let j=-2;j<=2;j++)line([[-245,j*28],[245,j*28]],1,c+'48')
    const series=Array.from({length:15},(_,k)=>[k*32-224,30*sin(k*1.7+a*3)-k*6+40])
    line(series,5)
    series.forEach(([x,y],k)=>dot(x,y,k===Math.floor(t*15/12)?11:4,warm))
  }
  g.restore()
  g.textAlign='center';g.fillStyle=warm;g.font='54px Georgia';g.fillText(title,0,-162)
  g.globalAlpha=Math.min(1,f*9+.16,(1-f)*9)
  g.font='italic 41px Georgia';g.fillStyle=c;g.fillText(phrases[phase],0,192+10*(1-g.globalAlpha))
  g.globalAlpha=1
  for(let j=0;j<3;j++)box(-52+j*37,224,30,3,j===phase?warm:c+'66')
  return canvas.toDataURL('image/jpeg',.94).split(',')[1]
}
async function render(){
  await fs.mkdir('output/scry/explainers',{recursive:true})
  const b=await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL})
  try {
    const page=await b.newPage()
    for(const [i,film] of films.entries()){
      const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-threads','4','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','output/scry/explainers/'+film[0]+'.mp4'],{stdio:['pipe','ignore','inherit']})
      const done=once(enc,'close')
      for(let frame=0;frame<288;frame++){
        const bytes=Buffer.from(await page.evaluate(paint,{film,i,frame}),'base64')
        if(!enc.stdin.write(bytes)) await once(enc.stdin,'drain')
      }
      enc.stdin.end()
      if ((await done)[0]) throw Error('Render failed: '+film[0])
      console.log(film[0])
    }
  } finally {await b.close()}
}
render().catch(e=>{console.error(e);process.exitCode=1})
