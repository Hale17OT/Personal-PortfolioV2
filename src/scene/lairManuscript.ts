import * as THREE from 'three';
import { brass, Joinery } from './lairJoinery';
import { canvasMap, seededRandom } from './lairSurfaces';

// The temporary open atlas travels with the CRT dressing on phase 3 cutover.
export function buildAtlas(world: Joinery, parent: THREE.Group) {
  const desk = world.at(0.36, 1.06, -1.92, 0.18);
  const ink = canvasMap(512, ctx => {
    const random = seededRandom(431);
    ctx.fillStyle = '#efcf93';
    ctx.fillRect(0, 0, 512, 512);
    for (let page = 0; page < 2; page++) {
      ctx.save();
      ctx.translate(page * 256, 0);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = '#93411019';
        ctx.fillRect(random() * 256, random() * 512, 1 + random() * 3, 2);
      }
      ctx.strokeStyle = '#90351f';
      ctx.lineWidth = 3;
      ctx.strokeRect(15, 24, 226, 464);
      ctx.strokeRect(21, 31, 214, 450);
      for (let row = 0; row < 25; row++) {
        if (page === 0 && row < 13) continue;
        ctx.fillStyle = row % 8 === 0 ? '#993017' : '#4d2c1e';
        for (let x = 34; x < 210; x += 7 + random() * 9) {
          ctx.fillRect(x, 63 + 16 * row - random() * 4, 7 + random() * 7, 2 + random() * 4);
        }
      }
      if (!page) {
        ctx.translate(128, 156);
        ctx.scale(1, 1.29);
        for (let i = 0; i < 12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath();
          ctx.ellipse(0, 36, 16, 40, 0, 0, 2 * Math.PI);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 81, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    const spine = ctx.createLinearGradient(219, 0, 292, 0);
    spine.addColorStop(0, '#46201100');
    spine.addColorStop(0.5, '#462011bc');
    spine.addColorStop(1, '#46201100');
    ctx.fillStyle = spine;
    ctx.fillRect(219, 0, 73, 512);
  });
  const pages = new THREE.PlaneGeometry(0.45, 0.286, 32, 1).rotateX(-Math.PI / 2);
  const p = pages.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(p.getX(i)) / 0.225;
    p.setY(i, 0.034 + Math.sin(Math.PI * u) * 0.023);
  }
  pages.computeVertexNormals();
  const paper = new THREE.Mesh(pages, new THREE.MeshStandardMaterial({ map: ink, roughness: 0.84 }));
  paper.name = 'Manuscript of planetary orbits';
  const tilt = -0.49;
  const center = new THREE.Vector3(0, 0.092, 0);
  paper.rotation.set(tilt, 0.18, 0, 'YXZ');
  paper.position.copy(center).add(new THREE.Vector3(0.36, 1.06, -1.92));
  paper.receiveShadow = true;
  parent.add(paper);
  desk.plank(0, 0.077, -0.111, 0.341, 0.154, 0.043, 0x83502e, 0.008);
  desk.plank(0, 0.014, 0.15, 0.4, 0.028, 0.028, 0xb49761, 0.006);
  desk.shape(new THREE.BoxGeometry(0.47, 0.018, 0.306).rotateX(tilt), 'leather', 0x691923, 0, center.y, 0);
  for (const sign of [-1, 1]) {
    desk.shape(new THREE.BoxGeometry(0.224, 0.027, 0.284).translate(0, 0.021, 0).rotateX(tilt),
      'paper', 0xddbc8b, sign * 0.112, center.y, 0);
    desk.trim(sign * 0.183, 0.028, 0.15, 0.021, 0.047, 0.019, brass);
  }
}
