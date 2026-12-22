const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const assert = require('node:assert/strict')

// Use the actual production scene, lens and animated props. Only the probe has
// an independent clock, so it can check every frame without changing the room.
async function clearance(browser, url) {
  const { outputFiles } = buildSync({
    stdin: { contents: `export {createBroom} from './cavern/broom'
      export {bankFrog} from './cavern/springlife'`, resolveDir: process.cwd() },
    bundle: true, write: false, globalName: 'motionProbe',
  })
  for (const [width, height] of [[1440,900],[390,844]]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', isMobile: width===390, hasTouch: true })
    try {
      await p.addInitScript(() => {
        window.__THREE_DEVTOOLS__ = new EventTarget()
        window.__THREE_DEVTOOLS__.addEventListener('observe', ({detail}) => {
          if (!detail.isWebGLRenderer) return
          const render = detail.render
          detail.render = function(scene,camera) {
            if (scene.isScene && scene.fog && camera.isPerspectiveCamera) window.roomProbe = {scene,camera}
            return render.apply(this,arguments)
          }
        })
      })
      await p.goto(url)
      await p.locator('canvas[data-camera=room]').waitFor({timeout:60000})
      await p.addScriptTag({content:outputFiles[0].text})
      for (const stop of [0,1]) {
        if (stop) await p.locator('#stop-1').click()
        await p.locator('canvas[data-camera=room][data-stop="'+stop+'"]').waitFor()
        const result = await p.evaluate(measure)
        console.log(width,stop,JSON.stringify(result))
        const id = stop ? 'Relic 8' : 'Relic 1'
        const [l,t,r,b] = result.home[id]
        assert(l>0 && t>0 && r<width && b<height, id+' clipped')
        assert(result.broomGap > 0 && result.frogGap > 0, 'Relic/support crosses a protected silhouette')
        if (stop === 1) {
          // A clear house silhouette can still leave the candle in front of the brass globe.
          const hub = JSON.parse(await p.locator('canvas[data-camera=room]').getAttribute('data-armillary'))
          await p.touchscreen.tap(...hub)
          await p.waitForURL('**/#relic/hstack', { timeout: 5000 })
        }
      }
    } finally { await p.close() }
  }
}

function measure() {
  const {scene,camera} = window.roomProbe
  const names = ['House','Three-legged stool','Bird shelf','Shelf hook','Stone plinth',
    ...Array.from({length:8},(_,i)=>'Relic '+(i+1))]
  const props = names.map(n=>scene.getObjectByName(n))
  if (props.some(o=>!o)) throw Error('Missing obstacle')
  const brush = scene.getObjectByName('Relic 5')
  const trial = brush.clone()
  const group = trial.clone(false)
  group.position.set(0,0,0)
  group.quaternion.identity()
  const broomAt = motionProbe.createBroom(group)
  const broom = group.children[0]
  const perch = scene.getObjectByName('Red-eyed tree frog').position.clone()
  perch.x-=.06
  perch.y+=.007
  perch.z+=.074
  const frogAt = motionProbe.bankFrog(group,perch)
  const frog = group.children[1]
  const view = camera.projectionMatrix.clone(), m=view.clone(), inst=view.clone(), combined=view.clone()

  const halfWidth = innerWidth/2, halfHeight = innerHeight/2
  const empty=()=>[Infinity,Infinity,-Infinity,-Infinity]
  function project(o,bounds=empty()) {
    o.updateWorldMatrix(true,true)
    o.traverseVisible(part=>{
      if (!part.isMesh) return
      const pos=part.geometry.attributes.position
      m.multiplyMatrices(view,part.matrixWorld)
      for(let n=0;n<(part.isInstancedMesh?part.count:1);n++) {
        if(part.isInstancedMesh) {
          part.getMatrixAt(n,inst)
          combined.multiplyMatrices(m,inst)
        } else combined.copy(m)
        // Straight projection in the inner loop (hundreds of millions of vertices).
        const e = combined.elements
        for(let i=0;i<pos.count;i++) {
          const a=pos.getX(i), b=pos.getY(i), c=pos.getZ(i)
          const w=e[3]*a+e[7]*b+e[11]*c+e[15]
          const x=(1+(e[0]*a+e[4]*b+e[8]*c+e[12])/w)*halfWidth
          const y=(1-(e[1]*a+e[5]*b+e[9]*c+e[13])/w)*halfHeight
          bounds[0]=Math.min(bounds[0],x)
          bounds[1]=Math.min(bounds[1],y)
          bounds[2]=Math.max(bounds[2],x)
          bounds[3]=Math.max(bounds[3],y)
        }
      }
    })
    return bounds
  }
  const gap=(a,b)=>Math.max(a[0]-b[2],b[0]-a[2],a[1]-b[3],b[1]-a[3])
  // The space above the eaves is inside the house's rectangle. Check its
  // actual triangles against the swept flight rectangle, including lift.
  function houseGap(flight) {
    const house=scene.getObjectByName('House')
    let nearest=Infinity
    const tri=empty(), v=camera.position.clone()
    house.traverseVisible(part=>{
      if (!part.isMesh) return
      const {index,attributes:{position}}=part.geometry
      for(let i=0;i<(index?.count ?? position.count);i+=3) {
        tri[0]=tri[1]=Infinity
        tri[2]=tri[3]=-Infinity
        for(let j=i;j<i+3;j++) for(const dy of [0,.026]) {
          v.fromBufferAttribute(position,index?index.getX(j):j).applyMatrix4(part.matrixWorld)
          v.y+=dy
          v.applyMatrix4(view)
          const x=(1+v.x)*halfWidth, y=(1-v.y)*halfHeight
          tri[0]=Math.min(tri[0],x)
          tri[1]=Math.min(tri[1],y)
          tri[2]=Math.max(tri[2],x)
          tri[3]=Math.max(tri[3],y)
        }
        nearest=Math.min(nearest,gap(tri,flight))
      }
    })
    return nearest
  }
  let broomGap=Infinity,frogGap=Infinity,closest='',home
  const lens=camera.clone()
  for(const x of [0,-1,1]) for(const y of [0,-1,1]) {
    lens.position.copy(camera.position)
    lens.position.x+=x*.046
    lens.position.y-=y*.022
    lens.quaternion.copy(camera.quaternion)
    lens.rotateY(-x*(innerWidth<=760?.024:.038))
    lens.rotateX(y*.018)
    lens.updateMatrixWorld()
    view.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
    const flight=empty(), bank=empty()
    for(let j=0;j<=720;j++) {
      broomAt(j/60,0)
      project(broom,flight)
      if(j<=540) {
        frogAt(j/60)
        project(frog,bank)
      }
    }
    const obstacles={}
    for(const root of props) {
      if(root===brush) continue
      const bounds = project(root)
      if(root.name==='House' || root.name.startsWith('Relic ')) {
        const lifted = root.clone()
        lifted.position.y += .026
        // House belongs to the imported room hierarchy.
        if (root.parent !== scene) {
          lifted.position.copy(root.position)
          lifted.applyMatrix4(root.parent.matrixWorld)
          lifted.position.y += .026
        }
        project(lifted,bounds)
      }
      obstacles[root.name]=bounds
    }
    const handle=empty(),paint=empty()
    for(const bob of [-.016,.027]) for(let j=0;j<=8;j++) {
      trial.position.y=brush.position.y+bob
      trial.quaternion.copy(brush.quaternion)
      trial.rotateY(-.16+j*.04)
      project(trial.getObjectByName('Brush shaft'),handle)
      project(trial.getObjectByName('Wet stroke'),paint)
    }
    Object.assign(obstacles,{handle,paint})
    for(const [id,bounds] of Object.entries(obstacles)) {
      const separation=id==='House' ? houseGap(flight) : gap(flight,bounds)
      if(separation<broomGap) {broomGap=separation;closest=id}
      frogGap=Math.min(frogGap,gap(bank,bounds))
    }
    if(!x&&!y)home={flight,bank,...obstacles}
  }
  return JSON.parse(JSON.stringify({broomGap,frogGap,closest,home},(_,n)=>typeof n==='number'?+n.toFixed(2):n))
}

module.exports = clearance
if(require.main===module) (async()=>{
  const browser=await chromium.launch({channel:process.env.CAVERN_BROWSER_CHANNEL||'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']})
  try {await clearance(browser,process.env.CAVERN_TEST_URL||'http://127.0.0.1:5197/')}
  finally {await browser.close()}
})()
