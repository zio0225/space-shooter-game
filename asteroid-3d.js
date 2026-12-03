"use strict";

import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js")
  .then(THREE => {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera();
    camera.position.z = 200;
    scene.add(new THREE.HemisphereLight(0xd6d5ff, 0x685593, 1.5));
    const key = new THREE.DirectionalLight(0xc1b4ff, 3);
    key.position.set(-3, 5, 6);
    scene.add(key);

    const geometry = new THREE.IcosahedronGeometry(1, 2);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
      const radius = 0.92 + 0.14 * Math.sin(9 * x + 7 * y) * Math.cos(8 * z - 4 * y);
      vertices.setXYZ(i, x * radius, y * radius, z * radius);
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ color: 0x817192, roughness: 1, flatShading: true });
    const meshes = [];

    drawAsteroids3D = (objects, width, height, pixelRatio, context) => {
      if (renderer.getContext().isContextLost()) return false;
      if (renderer.domElement.width !== Math.floor(width * pixelRatio) ||
          renderer.domElement.height !== Math.floor(height * pixelRatio)) {
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        Object.assign(camera, { left: 0, right: width, top: 0, bottom: -height });
        camera.updateProjectionMatrix();
      }

      for (let i = 0; i < objects.length; i++) {
        const asteroid = objects[i];
        if (!meshes[i]) {
          meshes[i] = new THREE.Mesh(geometry, material);
          scene.add(meshes[i]);
        }
        const mesh = meshes[i];
        mesh.visible = true;
        mesh.position.set(asteroid.x, -asteroid.y, 0);
        mesh.rotation.set(asteroid.angle * 0.75, asteroid.angle * 0.52, -asteroid.angle);
        mesh.scale.setScalar(asteroid.radius);
      }
      for (let i = objects.length; i < meshes.length; i++) meshes[i].visible = false;

      renderer.render(scene, camera);
      context.drawImage(renderer.domElement, 0, 0, width, height);
      return true;
    };
  })
  .catch(error => console.warn("Three.js 운석 렌더러를 시작할 수 없습니다.", error));
