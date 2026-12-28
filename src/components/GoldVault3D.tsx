import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface GoldVault3DProps {
  className?: string;
}

function createBrushedGoldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5b84b';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 2) {
      const shade = 200 + Math.floor(Math.sin(y * 0.37) * 16 + (Math.random() - 0.5) * 18);
      const green = Math.floor(shade * 0.8);
      const blue = Math.floor(shade * 0.32);
      ctx.fillStyle = `rgb(${shade}, ${green}, ${blue})`;
      ctx.fillRect(0, y, 512, 1.5);
    }
    // Crisp engraved hallmark frame on top face
    ctx.strokeStyle = 'rgba(92, 62, 10, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 72, 416, 368);
    ctx.fillStyle = 'rgba(72, 48, 8, 0.65)';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('999.9', 256, 225);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('FINE GOLD', 256, 285);
    ctx.font = '24px sans-serif';
    ctx.fillText('ZARBAN · 1000g', 256, 345);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoinFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
    grad.addColorStop(0, '#f4cf6a');
    grad.addColorStop(0.75, '#d4a135');
    grad.addColorStop(1, '#9f7017');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(85, 56, 8, 0.65)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 212, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 186, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(72, 48, 8, 0.72)';
    ctx.font = 'bold 64px serif';
    ctx.textAlign = 'center';
    ctx.fillText('24K', 256, 245);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('ZARBAN', 256, 305);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function GoldVault3D({ className = '' }: GoldVault3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 180);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0.3, 2.25, 5.4);
    camera.lookAt(0, 0.42, 0);

    // Warm key + cool fill + rim lighting rig
    const keyLight = new THREE.DirectionalLight(0xffe6b0, 2.6);
    keyLight.position.set(4.5, 6.2, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x9ec5fe, 0x2c2010, 0.9);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xfff0c2, 1.4);
    rimLight.position.set(-4.2, 2.4, -3.5);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const brushedGoldTex = createBrushedGoldTexture();
    brushedGoldTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const coinTex = createCoinFaceTexture();
    coinTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // 1. Matte dark obsidian cylindrical plinth + chamfered brass bezel ring
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      metalness: 0.18,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.02, 0.24, 48), plinthMat);
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    heroGroup.add(plinth);

    const bezelMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4a135,
      metalness: 0.96,
      roughness: 0.22,
      clearcoat: 0.6,
    });
    const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.04, 16, 64), bezelMat);
    bezelRing.rotation.x = Math.PI / 2;
    bezelRing.position.y = 0.0;
    heroGroup.add(bezelRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.018, 12, 64), bezelMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.015;
    heroGroup.add(innerRing);

    // 2. Trapezoidal Beveled 24K Gold Bullion Ingot (composite: body + brushed engraved top plate + corner bevel rim)
    const ingotShape = new THREE.Shape();
    ingotShape.moveTo(-1.05, -0.48);
    ingotShape.lineTo(1.05, -0.48);
    ingotShape.lineTo(1.05, 0.48);
    ingotShape.lineTo(-1.05, 0.48);
    ingotShape.closePath();

    const ingotGeo = new THREE.ExtrudeGeometry(ingotShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.12,
    });
    ingotGeo.center();

    const goldMirrorMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c44e,
      metalness: 0.98,
      roughness: 0.14,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      anisotropy: 0.65,
    });
    const ingotGroup = new THREE.Group();
    const ingotBody = new THREE.Mesh(ingotGeo, goldMirrorMat);
    ingotBody.rotation.x = -Math.PI / 2;
    ingotBody.position.y = 0.32;
    ingotBody.castShadow = true;
    ingotGroup.add(ingotBody);

    const topPlateMat = new THREE.MeshStandardMaterial({
      map: brushedGoldTex,
      metalness: 0.9,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const topPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.86), topPlateMat);
    topPlate.rotation.x = -Math.PI / 2;
    topPlate.position.y = 0.625;
    ingotGroup.add(topPlate);

    // Secondary stacked ingot leaning diagonally for architectural 2026 silhouette
    const smallIngot = ingotBody.clone();
    smallIngot.scale.set(0.62, 0.72, 0.78);
    smallIngot.position.set(-0.68, 0.76, -0.35);
    smallIngot.rotation.set(-Math.PI / 2 + 0.12, 0.1, 0.55);
    ingotGroup.add(smallIngot);

    heroGroup.add(ingotGroup);

    // 3. Standing Minted Gold Medallion Coin (composite: milled rim + embossed front/back discs)
    const coinGroup = new THREE.Group();
    const coinRimMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b43c,
      metalness: 0.96,
      roughness: 0.2,
    });
    const coinRim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.085, 48), coinRimMat);
    coinRim.rotation.x = Math.PI / 2;
    coinGroup.add(coinRim);

    const coinFaceMat = new THREE.MeshStandardMaterial({
      map: coinTex,
      metalness: 0.88,
      roughness: 0.28,
    });
    const frontDisc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), coinFaceMat);
    frontDisc.position.z = 0.045;
    coinGroup.add(frontDisc);

    const backDisc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 48), coinFaceMat);
    backDisc.rotation.y = Math.PI;
    backDisc.position.z = -0.045;
    coinGroup.add(backDisc);

    coinGroup.position.set(1.08, 0.62, 0.58);
    coinGroup.rotation.y = -0.52;
    heroGroup.add(coinGroup);

    // 4. Orbital precision ring (subtle architectural halo framing the bullion)
    const orbitRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.92,
      roughness: 0.35,
      transparent: true,
      opacity: 0.48,
    });
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.012, 8, 96), orbitRingMat);
    orbitRing.position.y = 0.55;
    orbitRing.rotation.x = Math.PI / 2 + 0.34;
    orbitRing.rotation.y = 0.22;
    heroGroup.add(orbitRing);

    // Interactive pointer drag rotation
    let targetRotY = -0.35;
    let currentRotY = -0.35;
    let targetRotX = 0;
    let currentRotX = 0;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let frameId = 0;
    let disposed = false;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.01;
      targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.005, -0.3, 0.35);
      if (isSoftwareGl || prefersReducedMotion) {
        requestRender();
      }
    };
    const onPointerUp = () => {
      isDragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let renderBusy = false;
    let renderDirty = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        heroGroup.rotation.y = targetRotY;
        heroGroup.rotation.x = targetRotX;
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    let lastTs = performance.now();
    const startTs = lastTs;
    function tick(now: number) {
      if (disposed) return;
      const delta = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const elapsed = (now - startTs) / 1000;
      if (!isDragging) {
        targetRotY += delta * 0.28;
      }
      currentRotY = THREE.MathUtils.damp(currentRotY, targetRotY, 6, delta);
      currentRotX = THREE.MathUtils.damp(currentRotX, targetRotX, 6, delta);
      heroGroup.rotation.y = currentRotY;
      heroGroup.rotation.x = currentRotX;
      coinGroup.position.y = 0.62 + Math.sin(elapsed * 1.4) * 0.06;
      orbitRing.rotation.z = elapsed * 0.16;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    }

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 120);
      const h = Math.max(container.clientHeight, 120);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      heroGroup.rotation.y = targetRotY;
      heroGroup.rotation.x = targetRotX;
      renderer.render(scene, camera);
      if (isSoftwareGl || prefersReducedMotion) requestRender();
    });
    resizeObserver.observe(container);

    // Paint initial frame synchronously so the canvas is never blank on mount or resize
    heroGroup.rotation.y = targetRotY;
    heroGroup.rotation.x = targetRotX;
    renderer.render(scene, camera);

    // Render on demand for software WebGL / reduced motion; smooth continuous animation on GPU
    if (isSoftwareGl || prefersReducedMotion) {
      requestRender();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      brushedGoldTex.dispose();
      coinTex.dispose();
      envTex.dispose();
      ingotGeo.dispose();
      plinthMat.dispose();
      bezelMat.dispose();
      goldMirrorMat.dispose();
      topPlateMat.dispose();
      coinRimMat.dispose();
      coinFaceMat.dispose();
      orbitRingMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src="/src/assets/images/jewelry_bullion_bar_1798394212019.jpg"
          alt="شمش طلای ۲۴ عیار زربان"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover rounded-xl opacity-90"
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative select-none ${className}`}
      aria-label="نمای سه‌بعدی تعاملی شمش و سکه طلای زربان"
      title="برای چرخاندن نمای سه‌بعدی بکشید"
    />
  );
}
