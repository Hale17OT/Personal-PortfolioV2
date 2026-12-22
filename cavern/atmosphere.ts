import * as THREE from 'three'

// Each plume has a physical source in the room. Two offset layers give the
// cauldron depth during the camera move, and fade as we look down at the brew.
export function addVapour(scene: THREE.Scene, clock: { value: number }) {
  const geometry = new THREE.PlaneGeometry(1, 1)
  function plume(x: number, y: number, z: number, width: number, height: number,
    color: number, density: number, seed: number, tilt: number) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        clock, tone: { value: new THREE.Color(color) }, density: { value: density }, seed: { value: seed },
      },
      depthWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: `
        varying vec2 at;
        varying float facing;
        void main() {
          at = uv;
          vec4 view = modelViewMatrix * vec4(position, 1.);
          facing = smoothstep(.24, .75, abs(dot(normalize(-view.xyz), normalize(normalMatrix * normal))));
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec2 at;
        varying float facing;
        uniform vec3 tone;
        uniform float density, clock, seed;
        float hash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * .1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        float grain(vec2 p) {
          vec2 i = floor(p), f = smoothstep(0., 1., fract(p));
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
        }
        float mist(vec2 p) {
          mat2 twist = mat2(1.61,1.24,-1.24,1.61);
          float sum = 0., a = .5;
          for (int i = 0; i < 5; i++) {
            sum += a * grain(p);
            p = twist * p + 5.;
            a *= .5;
          }
          return sum;
        }
        void main() {
          vec2 p = at * vec2(4., 3.) + vec2(seed, -.41 * clock);
          float drift = mist(p * .63 + vec2(.07 * clock, seed));
          float eddy = mist(p + 2.6 * drift);
          float cloud = mist(p * 1.7 + vec2(eddy * 2.9, drift));
          float mask = smoothstep(.0, .14, at.y) * (1. - smoothstep(.38, 1., at.y));
          mask *= 1. - smoothstep(.08, .47, abs(at.x - .5 + (drift-.5)*.29));
          float alpha = density * mask * smoothstep(.25, .8, cloud) * facing;
          gl_FragColor = vec4(tone, alpha);
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y + height / 2, z)
    mesh.rotation.y = tilt
    mesh.scale.set(width, height, 1)
    scene.add(mesh)
    return mesh
  }
  const steam = plume(1.5, 1.18, .41, 1.14, 1.35, 0xe2cbb7, .56, 1, -.42)
  const curl = plume(1.65, 1.205, .31, .71, .97, 0xdecfc5, .38, 15, -.15)
  const spray = plume(.52, .045, -8.93, 3, .75, 0x96c8df, .7, 11, 0)
  const haze = plume(.46, -.13, -7.1, 6.7, 5.7, 0x558698, .2, 6, 0)
  return (lightweight: boolean, brew: number) => {
    steam.visible = curl.visible = !lightweight && brew < 1
    spray.visible = haze.visible = !lightweight
  }
}
