import { PointLight, ShaderChunk, type Scene } from 'three'

// Three r186 normally unrolls all 28 lights into each lit fragment shader.
// This scene uses a spot shadow only. Dynamic indexing would be invalid for
// a point shadow sampler array, so check the complete scene on every mount.
const loop = `for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
  pointLight = pointLights[ i ];
  vec3 reach = pointLight.position - geometryPosition;
  if ( pointLight.distance == 0.0 || dot( reach, reach ) < pointLight.distance * pointLight.distance ) {
    getPointLightInfo( pointLight, geometryPosition, directLight );
    if ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}`

export function prepareLighting(scene: Scene) {
  scene.traverse(object => {
    if (object instanceof PointLight && object.castShadow) {
      throw new Error('Cavern lighting does not support point light shadows')
    }
  })
  const chunks = ShaderChunk as Record<string, string>
  const source = chunks.lights_fragment_begin
  if (source.includes(loop)) return
  const original = /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS; i \+\+ \) \{\s+pointLight = pointLights\[ i \];[^{}]*?\}\s*#pragma unroll_loop_end/
  if (!original.test(source)) throw new Error('Three.js point light shader loop changed')
  chunks.lights_fragment_begin = source.replace(original, loop)
}
