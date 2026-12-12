const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1000, height: 800 });

  // HTML page that loads three.js and GLTFLoader and displays the model
  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>body { margin: 0; background: #111; overflow: hidden; }</style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="info" style="position:absolute;top:10px;left:10px;color:white;font-family:monospace;z-index:10;">Loading...</div>
  <script type="module">
    import * as THREE from 'three';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222225);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 3.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    document.body.appendChild(renderer.domElement);

    const ambLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambLight);

    const dirLight = new THREE.DirectionalLight(0xffeedd, 2.0);
    dirLight.position.set(3, 4, 5);
    scene.add(dirLight);

    const dirLight2 = new THREE.DirectionalLight(0xaaccff, 1.0);
    dirLight2.position.set(-3, -2, -3);
    scene.add(dirLight2);

    const loader = new GLTFLoader();
    loader.load('http://localhost:5174/models/tv_1987.glb', (gltf) => {
      const model = gltf.scene;
      
      // Center and inspect model
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      model.position.sub(center);
      scene.add(model);

      document.getElementById('info').innerText = 'Size: ' + size.x.toFixed(2) + ' x ' + size.y.toFixed(2) + ' x ' + size.z.toFixed(2) + ' Meshes: ' + model.children.length;

      // Render multiple angles
      window.__modelLoaded = true;
      renderer.render(scene, camera);
    }, undefined, (err) => {
      document.getElementById('info').innerText = 'Error: ' + err.message;
    });

    window.__rotate = (ry) => {
      scene.children.forEach(c => {
        if (c.type === 'Group') c.rotation.y = ry;
      });
      renderer.render(scene, camera);
    };
  </script>
</body>
</html>
  `;

  fs.writeFileSync('output/inspect-tv.html', htmlContent);

  // Serve via static or route
  await page.setContent(htmlContent);
  // Wait for model load
  await page.waitForFunction(() => window.__modelLoaded === true, { timeout: 15000 }).catch(e => console.log('Wait error:', e.message));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'output/inspect-tv-front.png' });
  console.log('Saved inspect-tv-front.png');

  await page.evaluate(() => window.__rotate(0.5));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'output/inspect-tv-angle.png' });
  console.log('Saved inspect-tv-angle.png');

  await browser.close();
})();
