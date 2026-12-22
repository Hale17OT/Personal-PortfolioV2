import * as THREE from 'three'

const noise = `
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.103,.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x+a.y)*a.z);
  }
  float grain(vec2 p) {
    vec2 i = floor(p), f = smoothstep(0.,1.,fract(p));
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }`

// Derive the surface from world coordinates, independent of Blender's packed UVs.
export function simmer() {
  const time = { value: 0 }
  const amber = { value: 0 }
  const elixir = { value: new THREE.Color('#ffa334') }
  const film = { value: null as THREE.VideoTexture | null }
  const recipe = { value: 0 }
  const reveal = { value: 0 }
  const material = new THREE.ShaderMaterial({
    uniforms: { time, amber, elixir, film, reveal, recipe },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float time, amber, reveal, recipe;
      uniform vec3 elixir;
      uniform sampler2D film;
      varying vec3 world;
      ${noise}
      vec3 surface(vec2 p) {
        float r = length(p);
        float a = r*1.73 - time*.34;
        vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        float haze = grain(4.*q + time*.12);
        float plume = grain(9.*q + 2.*haze) + .36*grain(q*25.+haze);
        float wave = sin(34.*r - 3.*time + 3.*haze);
        float height = .008*wave + .021*plume + .05*smoothstep(.94,1.,r);
        float fleck = 0.;
        for (int i=0; i<12; i++) {
          float k = float(i);
          float age = fract(time*(.38+.12*sin(k))+k*.618);
          vec2 center = vec2(cos(2.4*k),sin(2.4*k)) * sqrt(.065*k+.015);
          vec2 delta = p-center;
          float d = length(delta);
          float radius = .04 + .021*sin(17.*k) + .02*age;
          float bulb = 1. - smoothstep(0.,radius,d);
          height += .095*bulb*(1.-smoothstep(.42,.49,age));
          float ridge = d-max(0.,age-.44)*.51;
          height += .018*exp(-450.*ridge*ridge)*sin(72.*ridge)*(1.-age);
          fleck += (1.-smoothstep(.002,.012,length(delta+.32*radius)))*(1.-smoothstep(.33,.48,age));
        }
        return vec3(height,plume,fleck);
      }
      void main() {
        vec2 p = (world.xz - vec2(1.53,.38)) / .49;
        float r = length(p);
        vec3 sampleAtP = surface(p);
        float plume = sampleAtP.y, fleck = sampleAtP.z;
        // Sample the slope in liquid space to avoid 2x2 screen derivative blocks.
        vec2 h = vec2(.009,0.);
        vec2 slope = vec2(surface(p+h).x-surface(p-h).x,
                          surface(p+h.yx).x-surface(p-h.yx).x)/(2.*h.x);
        vec3 n = normalize(vec3(-.22*slope.x,1.,-.22*slope.y));
        vec3 eye = normalize(cameraPosition - world);
        vec3 ray = reflect(-eye,n);
        float fresnel = pow(1.-clamp(dot(n,eye),0.,1.),3.);
        vec3 pearl = mix(vec3(.011,.026,.035),vec3(.34,.39,.35),plume*plume*.23);
        // Amber eddies, leaf veins, crossing wave fronts, salt facets,
        // refracted rays, branching pigment, then individual stellar points.
        float current = plume;
        if (amber > .001) {
          float angle = atan(p.y,p.x+.00001);
          float phase = time*.8;
          if (recipe < .5) current = .75*plume+.24*sin(3.*angle+10.*r-phase)+.14;
          else if (recipe < 1.5) current = .59*plume + .52*pow(abs(cos(6.*angle+4.*r+phase)),5.);
          else if (recipe < 2.5) current = .46*plume+.26+.22*sin(35.*r-4.*phase+plume*4.)+.16*cos(26.*p.x+phase);
          else if (recipe < 3.5) current = .52*plume+.45*abs(fract(4.*p.x+phase*.21)+fract(5.*p.y-phase*.27)-1.);
          else if (recipe < 4.5) current = .5*plume+.44*abs(sin(13.*angle+phase+plume));
          else if (recipe < 5.5) current = .36*plume+.62*exp(-8.*abs(plume-.62));
          else if (recipe < 6.5) {
            vec2 sky = p * 31. + phase*.36;
            float star = step(.925,hash(floor(sky)))*exp(-43.*dot(fract(sky)-.5,fract(sky)-.5));
            current = .74*plume + 1.5*star;
          }
          else if (recipe < 7.5) current = .54*plume + .57*pow(abs(sin((p.x+.24*sin(8.*p.y))*26.-phase)),7.);
          else current = .58*plume + .55*exp(-7.*abs(sin(27.*r-2.*angle-phase)));
        }
        vec3 gold = elixir*(.05 + 1.6*pow(clamp(current,0.,1.35),4.));
        vec3 color = mix(pearl,gold,amber)*(1.-smoothstep(.69,1.,r)*.91);
        color += vec3(.63,.8,.88)*fresnel*(.022+.12*grain(ray.xz*6.));
        color += vec3(1.,.72,.37)*(fleck + .21*smoothstep(.932,1.,r)
          + 1.05*pow(max(0.,dot(ray,normalize(vec3(.42,.84,-.44)))),45.));
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (reveal > .001) {
          // Let the last few percent curl into the meniscus. Keep text in
          // the centre pixel-stable, with the source film's own display RGB.
          vec2 uv = p * vec2(.543,-.96533);
          uv.x *= 1. + .16*smoothstep(.23,.5,abs(uv.y))*smoothstep(.23,.435,abs(uv.x));
          float lip = max(abs(uv.x),abs(uv.y));
          // Dye rolls over the perimeter while the centre stays readable.
          float fringe = smoothstep(.345,.535,lip);
          float wave = sin(14.*p.x+4.*p.y+time*1.8+plume*3.);
          float edge = lip + fringe*(.048*(plume-.63)+.017*wave+.011*sin(28.*r-time*2.));
          float gate = (1.-smoothstep(.428,.55,edge))*(1.-smoothstep(.931,.991,r));
          vec2 bend = ((1.-reveal)*.06 + fringe*.022)*clamp(slope,-1.,1.);
          bend.y += fringe*.009*wave;
          vec3 picture = texture2D(film,clamp(uv+.5+bend,.0005,.9995)).rgb;
          picture = mix(picture, picture*.65 + elixir*.44, fringe*.48);
          gl_FragColor.rgb *= 1.-.39*reveal;
          gl_FragColor.rgb += elixir*.37*exp(-52.*abs(edge-.508))*plume*reveal;
          float ring = exp(-110.*abs(r-.93*reveal));
          gl_FragColor.rgb += elixir * ring * (1.-reveal);
          gl_FragColor.rgb = mix(gl_FragColor.rgb,picture,gate*reveal);
        }
      }`,
  })
  return { material, time, amber, elixir, film, reveal, recipe }
}

// Staggered tongues around the sloping ring of split charcoal.
export function kindle(scene: THREE.Scene, time: { value: number }) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { time },
    vertexShader: `
      varying vec2 v;
      varying float seed;
      void main() {
        v = uv;
        seed = float(gl_InstanceID)*13.15;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float seed;
      uniform float time;
      ${noise}
      void main() {
        vec2 p = vec2(v.x*2.-1.,v.y);
        vec2 drift = vec2(p.x*1.7+seed,p.y*3.-time*3.);
        float eddy = grain(drift)*.71 + grain(drift*2.73)*.29;
        float body = 1.-abs(p.x+(eddy-.5)*p.y*1.6) - p.y*1.43 + (eddy-.5)*1.2;
        float heat = smoothstep(.0,.84,body);
        vec3 glow = mix(vec3(1.,.049,.003),vec3(1.,.62,.12),heat*heat);
        gl_FragColor = vec4(glow,heat*smoothstep(0.,.15,v.y)*(1.-smoothstep(.66,.98,v.y)));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  const tongues = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1), material, 42)
  const pivot = new THREE.Object3D()
  for (let i = 0; i < tongues.count; i++) {
    const angle = 2.4*i
    const radius = .29 + .31*((i*.317)%1)
    const height = .18 + .26*((i*.73)%1)
    pivot.position.set(1.53+radius*Math.cos(angle), .25-radius*.17+height*.5, .38+radius*Math.sin(angle))
    pivot.rotation.set(-.19*Math.sin(angle), angle, .23*Math.cos(angle))
    pivot.scale.set(.12+.07*Math.sin(i), height, 1)
    pivot.updateMatrix()
    tongues.setMatrixAt(i, pivot.matrix)
  }
  scene.add(tongues)
}
