const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const assert = require('node:assert/strict')

// Use the actual production scene, lens and animated props. Only the probe has
// an independent clock, so it can check every frame without changing the room.
async function clearance(browser, url) {
  const { outputFiles } = buildSync({
    stdin: { contents: `export {createBroom} from './cavern/broom'
      export {bankFrog} from './cavern/springlife'
      export {Box3, Matrix4, Raycaster, Triangle, Vector2, Vector3} from 'three'`, resolveDir: process.cwd() },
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
            if (scene.isScene && scene.fog && camera.isPerspectiveCamera) {
              window.roomProbe = {scene,camera}
              window.sampleHouseLift?.(scene)
            }
            return render.apply(this,arguments)
          }
        })
      })
      await p.goto(url)
      await p.locator('canvas[data-camera=room]').waitFor({timeout:60000})
      await p.addScriptTag({content:outputFiles[0].text})
      for (const stop of [0,1,2]) {
        if (stop) await p.locator('#stop-'+stop).click()
        await p.locator('canvas[data-camera=room][data-stop="'+stop+'"]').waitFor()
        if (stop < 2) {
          const result = await p.evaluate(measure)
          console.log(width,stop,JSON.stringify(result))
          const [l,t,r,b] = result.home[stop ? 'Relic 8' : 'Relic 1']
          assert(l>0 && t>0 && r<width && b<height, 'Relic clipped at its focus stop')
          assert(result.broomGap > 0 && result.frogGap > 0, 'Relic/support crosses a protected silhouette')
        }
        const placement = await p.evaluate(placements, stop)
        console.log(width,stop,JSON.stringify(placement))
        assert(!placement.stool && !placement.trail, 'The stool and paint trail were removed')
        assert(Math.abs(placement.floorGap) < .012, 'Purse shell does not meet the rock bed')
        assert(placement.handleInPot, 'Brush handle is outside the pot opening')
        assert(placement.doorwayClear, 'A relocated relic crosses the waterfall doorway')
        for (const [relic,hash] of [['brush','#relic/power-canvas'],['purse','#relic/shoptr']]) {
          // The panorama turns the pot out of frame at the phone's Stone arch,
          // and crops the edge of the hearth at the Writing desk.
          if (width === 390 && (stop === 2 && relic === 'brush' || stop === 1 && relic === 'purse')) continue
          const {bounds,visible} = placement[relic]
          const [left,top,right,bottom] = bounds
          assert(left >= 0 && right <= width && top >= 0 && bottom <= height, relic + ' clipped at stop ' + stop)
          assert(visible, relic + ' has no visible surface at stop ' + stop)
          await p.touchscreen.tap(...visible)
          await p.waitForURL(url=>url.hash===hash,{timeout:5000})
          if (relic === 'purse') {
            assert.equal(await p.evaluate(()=>roomProbe.scene.getObjectByName('Purse floor contact').visible),false)
          }
          await p.keyboard.press('Escape')
          await p.locator('canvas[data-camera=room][data-stop="'+stop+'"]').waitFor()
        }
        if (!stop) {
          assert(placement.fox, 'No visible fox surface near the purse touch target')
          await p.touchscreen.tap(...placement.fox)
          await p.waitForTimeout(150)
          assert.equal(new URL(p.url()).hash,'','A tap on the fox opened a relic')
          assert.equal(await p.evaluate(()=>roomProbe.scene.getObjectByName('Purse floor contact').visible),true)
        }
        if (stop === 1) {
          // A clear house silhouette can still leave the candle in front of the brass globe.
          const hub = JSON.parse(await p.locator('canvas[data-camera=room]').getAttribute('data-armillary'))
          await p.touchscreen.tap(...hub)
          await p.waitForURL(url => url.hash === '#relic/hstack', { timeout: 5000 })
          await p.keyboard.press('Escape')
          await p.locator('canvas[data-camera=room][data-stop="1"]').waitFor()
        }
      }
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.locator('.tools.still').waitFor({state:'hidden'})
      await p.locator('#stop-1').click()
      const desk = p.locator('canvas[data-camera=room][data-stop="1"]')
      await desk.waitFor()
      await p.evaluate(sampleHouseSweep)
      await p.touchscreen.tap(...JSON.parse(await desk.getAttribute('data-house')))
      await p.waitForURL(url=>url.hash==='#house',{timeout:5000})
      await p.locator('canvas[data-camera=relic]').waitFor()
      await p.keyboard.press('Escape')
      await desk.waitFor()
      const sweep = await p.evaluate(()=>window.houseSweep)
      console.log(width,'house sweep',sweep)
      assert(sweep.frames > 8, 'The test did not sample the animated lift and return')
      assert.equal(sweep.contact, null, 'The house crossed the seated brush')
    } finally { await p.close() }
  }
}

function sampleHouseSweep() {
  const {Box3, Matrix4, Triangle, Vector3} = motionProbe
  const shaft = roomProbe.scene.getObjectByName('Brush shaft')
  const house = roomProbe.scene.getObjectByName('House')
  const transform = new Matrix4(), bounds = new Box3(), triangle = new Triangle()
  const toShaft = shaft.matrixWorld.clone().invert()
  // Test house triangles in brush space. The house's overall bounding box
  // includes the air between its brass legs and can overlap without contact.
  const sections = [[-.365,-.218,.054],[-.219,-.104,.043],[-.115,.07,.036],
    [.069,.26,.033],[.26,.358,.023]].map(([bottom,top,radius])=>
      new Box3(new Vector3(-radius,bottom,-radius),new Vector3(radius,top,radius)))
  const moving = new Box3(), brush = new Box3().setFromObject(shaft)
  const sweep = window.houseSweep = {frames:0,contact:null}
  window.sampleHouseLift = () => {
    sweep.frames++
    house.updateWorldMatrix(true,true)
    if (sweep.contact || !moving.setFromObject(house).intersectsBox(brush)) return
    house.traverseVisible(part=>{
      if (sweep.contact || !part.isMesh || !part.material.colorWrite) return
      const {geometry} = part
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      transform.multiplyMatrices(toShaft,part.matrixWorld)
      bounds.copy(geometry.boundingBox).applyMatrix4(transform)
      const close = sections.filter(section=>section.intersectsBox(bounds))
      if (!close.length) return
      const {index,attributes:{position}} = geometry
      for (let i=0;i<(index?.count ?? position.count);i+=3) {
        for (const [j,vertex] of [triangle.a,triangle.b,triangle.c].entries())
          vertex.fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(transform)
        if (!close.some(section=>section.intersectsTriangle(triangle))) continue
        sweep.contact = {part:part.name,position:house.position.toArray()}
        break
      }
    })
  }
}

function placements(stop) {
  const {scene,camera} = window.roomProbe
  const {Raycaster, Vector2, Vector3} = motionProbe
  const purse = scene.getObjectByName('Relic 1')
  const brush = scene.getObjectByName('Relic 5')
  const fox = scene.getObjectByName('Blind fox')
  const bed = scene.getObjectByName('Bed')
  const shaft = brush.getObjectByName('Brush shaft')
  const ray = new Raycaster()
  const ndc = new Vector2()
  const vector = new Vector3()
  const canvas = document.querySelector('canvas[data-camera=room]')
  const meshes = []
  scene.traverseVisible(part=>{
    if (part.isMesh && !part.isInstancedMesh && part.material.depthWrite !== false) meshes.push(part)
  })
  function belongs(part, root) {
    for (;part;part=part.parent) if(part===root) return true
    return false
  }
  function pixels(root) {
    const bounds=[Infinity,Infinity,-Infinity,-Infinity]
    root.traverseVisible(part=>{
      if (!part.isMesh || !part.material.colorWrite) return
      const vertices=part.geometry.attributes.position
      for(let i=0;i<vertices.count;i++) {
        vector.fromBufferAttribute(vertices,i).applyMatrix4(part.matrixWorld).project(camera)
        const x=(1+vector.x)*innerWidth/2, y=(1-vector.y)*innerHeight/2
        bounds[0]=Math.min(bounds[0],x)
        bounds[1]=Math.min(bounds[1],y)
        bounds[2]=Math.max(bounds[2],x)
        bounds[3]=Math.max(bounds[3],y)
      }
    })
    return bounds
  }
  function hit(x,y) {
    if (document.elementFromPoint(x,y)!==canvas) return
    ndc.set(x*2/innerWidth-1,1-y*2/innerHeight)
    ray.setFromCamera(ndc,camera)
    return ray.intersectObjects(meshes,false)[0]?.object
  }
  function surface(root, point) {
    const nearby = [0,-4,4,-8,8,-13,13,-19,19,22]
    const offsets = root === fox ? [...nearby,27,32,40,48] : nearby
    for (const dy of offsets) for (const dx of offsets) {
      const x=point[0]+dx, y=point[1]+dy
      if (belongs(hit(x,y),root)) return [x,y]
    }
  }
  const bottom = purse.localToWorld(new Vector3(0,-.0028,0))
  ray.set(vector.copy(bottom).add(new Vector3(0,.12,0)),new Vector3(0,-1,0))
  const floorGap = bottom.y-ray.intersectObject(bed)[0]?.point.y
  // The measured interior of the brass cup at the lip. Sample the hidden
  // handle, including its radius, from the tip through the lip.
  const center = new Vector2(-.674,.715)
  const handleInPot = [.357,.32,.28].every(y=>{
    const p=shaft.localToWorld(new Vector3(0,y,0))
    return Math.hypot(p.x-center.x,p.z-center.y)+.014 < .055 && p.y>.98 && p.y<1.045
  })
  const purseAnchor = JSON.parse(canvas.dataset.relic1)
  const purseBounds = pixels(purse), brushBounds = pixels(brush)
  const doorwayClear = [.1,.6,1.1].every(x=>[1.15,2.25,3.35].every(y=>{
    vector.set(x,y,-12).project(camera)
    const px=(1+vector.x)*innerWidth/2, py=(1-vector.y)*innerHeight/2
    return [purseBounds,brushBounds].every(([l,t,r,b])=>px+6<l || px-6>r || py+6<t || py-6>b)
  }))
  return {
    stool: !!scene.getObjectByName('Three-legged stool'), trail: !!scene.getObjectByName('Wet stroke'),
    floorGap, handleInPot, doorwayClear,
    purse:{bounds:purseBounds,visible:surface(purse,purseAnchor)},
    brush:{bounds:brushBounds,visible:surface(brush,JSON.parse(canvas.dataset.relic5))},
    fox: stop === 0 ? surface(fox,purseAnchor) : undefined,
  }
}

function measure() {
  const {scene,camera} = window.roomProbe
  const names = ['House','Desk brush companions','Bird shelf','Shelf hook','Stone plinth',
    ...Array.from({length:8},(_,i)=>'Relic '+(i+1))]
  const props = names.map(n=>scene.getObjectByName(n))
  if (props.some(o=>!o)) throw Error('Missing obstacle')
  const brush = scene.getObjectByName('Relic 5')
  const group = new scene.constructor()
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
      const bounds = project(root)
      if(root.name==='House' || (root.name.startsWith('Relic ') && root!==brush && root.name!=='Relic 1')) {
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
  try {await clearance(browser,require('./cavern-test-helpers.cjs').cavernUrl(process.env.CAVERN_TEST_URL||'http://127.0.0.1:5197/'))}
  finally {await browser.close()}
})()
