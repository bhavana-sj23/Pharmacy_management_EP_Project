import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface FloatingCapsuleItem {
  mesh: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  phase: number;
  floatSpeed: number;
  floatAmp: number;
  rotSpeed: THREE.Vector3;
  radialAmp: number;
  radialSpeed: number;
  parallaxFactor: number;
}

interface OrbitalTraveler {
  group: THREE.Group;
  trail: THREE.Mesh[];
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  spinSpeed: THREE.Vector3;
}

/**
 * Create a 2D medical cross shape centered at (0, 0) for 3D extrusion with bevels.
 */
function createCrossShape(armLength: number, armWidth: number): THREE.Shape {
  const halfL = armLength / 2;
  const halfW = armWidth / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-halfW, halfL);
  shape.lineTo(halfW, halfL);
  shape.lineTo(halfW, halfW);
  shape.lineTo(halfL, halfW);
  shape.lineTo(halfL, -halfW);
  shape.lineTo(halfW, -halfW);
  shape.lineTo(halfW, -halfL);
  shape.lineTo(-halfW, -halfL);
  shape.lineTo(-halfW, -halfW);
  shape.lineTo(-halfL, -halfW);
  shape.lineTo(-halfL, halfW);
  shape.lineTo(-halfW, halfW);
  shape.closePath();

  return shape;
}

/**
 * Interactive 3D Pharmacy Core visualization:
 *  - Bevelled 3D emerald & pearl medical cross with breathing & subtle glow
 *  - Independently animated glossy capsules with smooth easing & parallax
 *  - Dynamic elliptical 3D orbital rings with capsules/nodes & fading trails
 *  - Multi-layer depth-based emerald & cyan particle field
 */
export const HomePharmacy3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 8.6);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // -------------------------------------------------------------------------
    // Materials (glassy clearcoat & subtle emissive accents)
    // -------------------------------------------------------------------------
    const emeraldCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      roughness: 0.16,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      emissive: 0x059669,
      emissiveIntensity: 0.32,
    });

    const pearlInlayMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      metalness: 0.1,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    });

    const cyanGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
    });

    const emeraldCapMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      emissive: 0x047857,
      emissiveIntensity: 0.25,
    });

    const emeraldRingMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
      metalness: 0.6,
    });

    const cyanRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.5,
      roughness: 0.2,
      metalness: 0.6,
    });

    // -------------------------------------------------------------------------
    // 1. Central 3D Bevelled Medical Cross Core
    // -------------------------------------------------------------------------
    const crossGroup = new THREE.Group();

    const outerCrossShape = createCrossShape(1.95, 0.64);
    const outerCrossGeo = new THREE.ExtrudeGeometry(outerCrossShape, {
      depth: 0.3,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 4,
    });
    outerCrossGeo.center();

    const innerCrossShape = createCrossShape(1.5, 0.28);
    const innerCrossGeo = new THREE.ExtrudeGeometry(innerCrossShape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 3,
    });
    innerCrossGeo.center();

    const outerCrossMesh = new THREE.Mesh(outerCrossGeo, emeraldCoreMat);
    const innerCrossMesh = new THREE.Mesh(innerCrossGeo, pearlInlayMat);
    crossGroup.add(outerCrossMesh, innerCrossMesh);

    // Subtle glowing halo ring hugging the core
    const coreHaloGeo = new THREE.TorusGeometry(1.42, 0.02, 16, 80);
    const coreHaloMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.45,
    });
    const coreHalo = new THREE.Mesh(coreHaloGeo, coreHaloMat);
    coreHalo.rotation.x = Math.PI / 2.3;
    crossGroup.add(coreHalo);

    rootGroup.add(crossGroup);

    // -------------------------------------------------------------------------
    // Shared Mini-Capsule Factory
    // -------------------------------------------------------------------------
    const miniCylGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.22, 24);
    const miniCapTopGeo = new THREE.SphereGeometry(0.135, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const miniCapBotGeo = new THREE.SphereGeometry(
      0.135,
      24,
      14,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2
    );
    const miniBandGeo = new THREE.TorusGeometry(0.138, 0.012, 10, 32);

    const createMiniCapsule = (topMat: THREE.Material, botMat: THREE.Material, scale = 1) => {
      const cap = new THREE.Group();
      const tCyl = new THREE.Mesh(miniCylGeo, topMat);
      tCyl.position.y = 0.11;
      const tDome = new THREE.Mesh(miniCapTopGeo, topMat);
      tDome.position.y = 0.22;

      const bCyl = new THREE.Mesh(miniCylGeo, botMat);
      bCyl.position.y = -0.11;
      const bDome = new THREE.Mesh(miniCapBotGeo, botMat);
      bDome.position.y = -0.22;

      const band = new THREE.Mesh(miniBandGeo, cyanRingMat);
      band.rotation.x = Math.PI / 2;

      cap.add(tCyl, tDome, bCyl, bDome, band);
      cap.scale.setScalar(scale);
      return cap;
    };

    // -------------------------------------------------------------------------
    // 2. Independently Floating Medicine Capsules (smooth easing + separation)
    // -------------------------------------------------------------------------
    const floatingCapsules: FloatingCapsuleItem[] = [];
    const capsuleSpecs = [
      { r: 2.55, angle: 0.35, y: 1.35, scale: 1.05, top: emeraldCapMat, radAmp: 0.28, parallax: 0.22 },
      { r: 2.85, angle: 1.45, y: -1.15, scale: 0.92, top: cyanGlassMat, radAmp: 0.22, parallax: 0.32 },
      { r: 2.45, angle: 2.65, y: 0.85, scale: 0.98, top: emeraldCapMat, radAmp: 0.32, parallax: 0.18 },
      { r: 2.95, angle: 3.75, y: -0.65, scale: 1.1, top: cyanGlassMat, radAmp: 0.2, parallax: 0.28 },
      { r: 2.65, angle: 4.85, y: 1.55, scale: 0.86, top: emeraldCapMat, radAmp: 0.26, parallax: 0.35 },
      { r: 2.75, angle: 5.7, y: -1.45, scale: 0.95, top: cyanGlassMat, radAmp: 0.24, parallax: 0.24 },
      { r: 3.15, angle: 0.95, y: -0.15, scale: 0.82, top: emeraldCapMat, radAmp: 0.18, parallax: 0.38 },
      { r: 3.05, angle: 4.2, y: 0.3, scale: 0.88, top: cyanGlassMat, radAmp: 0.2, parallax: 0.3 },
    ];

    capsuleSpecs.forEach((spec, idx) => {
      const mesh = createMiniCapsule(spec.top, pearlInlayMat, spec.scale);
      const basePos = new THREE.Vector3(
        Math.cos(spec.angle) * spec.r,
        spec.y,
        Math.sin(spec.angle) * spec.r
      );
      const baseRot = new THREE.Euler(idx * 0.6, idx * 0.9, idx * 0.4);
      mesh.position.copy(basePos);
      mesh.rotation.copy(baseRot);
      rootGroup.add(mesh);

      floatingCapsules.push({
        mesh,
        basePos,
        baseRot,
        phase: idx * 1.17,
        floatSpeed: 0.75 + (idx % 4) * 0.18,
        floatAmp: 0.16 + (idx % 3) * 0.05,
        rotSpeed: new THREE.Vector3(
          0.22 + (idx % 3) * 0.08,
          0.32 + ((idx + 1) % 3) * 0.1,
          0.18 + ((idx + 2) % 3) * 0.07
        ),
        radialAmp: spec.radAmp,
        radialSpeed: 0.55 + (idx % 3) * 0.15,
        parallaxFactor: spec.parallax,
      });
    });

    // -------------------------------------------------------------------------
    // 3. Dynamic Elliptical 3D Orbital System + Glowing Trails
    // -------------------------------------------------------------------------
    const orbitGroup1 = new THREE.Group();
    orbitGroup1.rotation.set(Math.PI / 3.1, Math.PI / 6, 0.15);
    rootGroup.add(orbitGroup1);

    const orbitRing1Geo = new THREE.TorusGeometry(2.15, 0.018, 16, 110);
    const orbitRing1 = new THREE.Mesh(orbitRing1Geo, emeraldRingMat);
    orbitRing1.scale.set(1.18, 0.84, 1); // Elliptical 3D path
    orbitGroup1.add(orbitRing1);

    const orbitGroup2 = new THREE.Group();
    orbitGroup2.rotation.set(-Math.PI / 3.4, -Math.PI / 7, Math.PI / 4.2);
    rootGroup.add(orbitGroup2);

    const orbitRing2Geo = new THREE.TorusGeometry(2.55, 0.015, 16, 110);
    const orbitRing2 = new THREE.Mesh(orbitRing2Geo, cyanRingMat);
    orbitRing2.scale.set(1.24, 0.8, 1); // Distinct elliptical 3D path
    orbitGroup2.add(orbitRing2);

    const orbitalTravelers: OrbitalTraveler[] = [];
    const trailSphereGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const nodeSphereGeo = new THREE.SphereGeometry(0.14, 20, 20);

    const addOrbitalTraveler = (
      parentGroup: THREE.Group,
      radiusX: number,
      radiusY: number,
      speed: number,
      phase: number,
      isCapsule: boolean,
      trailColor: number
    ) => {
      const traveler = isCapsule
        ? createMiniCapsule(emeraldCapMat, pearlInlayMat, 0.72)
        : new THREE.Group();
      if (!isCapsule) {
        traveler.add(new THREE.Mesh(nodeSphereGeo, cyanGlassMat));
      }
      parentGroup.add(traveler);

      const trail: THREE.Mesh[] = [];
      const trailCount = 7;
      for (let i = 0; i < trailCount; i++) {
        const opacity = 0.55 * (1 - i / trailCount);
        const tMat = new THREE.MeshBasicMaterial({
          color: trailColor,
          transparent: true,
          opacity,
        });
        const tMesh = new THREE.Mesh(trailSphereGeo, tMat);
        tMesh.scale.setScalar(1 - i * 0.1);
        parentGroup.add(tMesh);
        trail.push(tMesh);
      }

      orbitalTravelers.push({
        group: traveler,
        trail,
        radiusX,
        radiusY,
        speed,
        phase,
        spinSpeed: new THREE.Vector3(0.7, 1.0, 0.5),
      });
    };

    // Orbit 1 travelers (emerald ring)
    addOrbitalTraveler(orbitGroup1, 2.15 * 1.18, 2.15 * 0.84, 0.65, 0.0, true, 0x34d399);
    addOrbitalTraveler(orbitGroup1, 2.15 * 1.18, 2.15 * 0.84, 0.65, Math.PI, false, 0x34d399);

    // Orbit 2 travelers (cyan ring, reverse direction)
    addOrbitalTraveler(orbitGroup2, 2.55 * 1.24, 2.55 * 0.8, -0.48, 0.8, true, 0x38bdf8);
    addOrbitalTraveler(orbitGroup2, 2.55 * 1.24, 2.55 * 0.8, -0.48, 0.8 + Math.PI, false, 0x38bdf8);

    // -------------------------------------------------------------------------
    // 4. Multi-Layer Depth-Based Emerald & Cyan Particle Effects
    // -------------------------------------------------------------------------
    interface ParticleLayer {
      points: THREE.Points;
      speedY: number;
      speedRot: number;
    }
    const particleLayers: ParticleLayer[] = [];

    const createParticleLayer = (
      count: number,
      color: number,
      size: number,
      opacity: number,
      spreadX: number,
      spreadY: number,
      spreadZ: number,
      speedY: number,
      speedRot: number
    ) => {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count * 3; i += 3) {
        pos[i] = (Math.random() - 0.5) * spreadX;
        pos[i + 1] = (Math.random() - 0.5) * spreadY;
        pos[i + 2] = (Math.random() - 0.5) * spreadZ;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const points = new THREE.Points(geo, mat);
      scene.add(points);
      particleLayers.push({ points, speedY, speedRot });
    };

    createParticleLayer(36, 0x34d399, 0.06, 0.65, 8.5, 6.2, 4.5, 0.14, 0.05);
    createParticleLayer(28, 0x38bdf8, 0.085, 0.5, 9.0, 6.5, 5.5, 0.1, -0.04);
    createParticleLayer(18, 0xa7f3d0, 0.11, 0.35, 7.5, 5.5, 3.5, 0.18, 0.07);

    // -------------------------------------------------------------------------
    // 5. Studio Lighting (ambient + hemisphere + directional + soft point glow)
    // -------------------------------------------------------------------------
    scene.add(new THREE.AmbientLight(0xffffff, 0.95));

    const hemiLight = new THREE.HemisphereLight(0xd1fae5, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.75);
    rimLight.position.set(-6, -4, 4);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0x10b981, 2.6, 11);
    coreLight.position.set(0, 0, 2.4);
    scene.add(coreLight);

    // -------------------------------------------------------------------------
    // 6. Mouse & Touch Parallax Interaction
    // -------------------------------------------------------------------------
    let mouseNX = 0;
    let mouseNY = 0;
    let smoothNX = 0;
    let smoothNY = 0;
    let targetRotX = 0.1;
    let targetRotY = 0.0;

    const updateTilt = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseNX = THREE.MathUtils.clamp(((clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
      mouseNY = THREE.MathUtils.clamp(((clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
      targetRotY = mouseNX * 0.42;
      targetRotX = -mouseNY * 0.28 + 0.1;
    };

    const resetTilt = () => {
      mouseNX = 0;
      mouseNY = 0;
      targetRotX = 0.1;
      targetRotY = 0.0;
    };

    const onPointerMove = (e: PointerEvent) => updateTilt(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateTilt(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', resetTilt);
    container.addEventListener('pointercancel', resetTilt);
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('touchend', resetTilt);

    // -------------------------------------------------------------------------
    // Responsive ResizeObserver
    // -------------------------------------------------------------------------
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.position.z = w < 380 ? 9.8 : 8.6;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // -------------------------------------------------------------------------
    // 60 FPS Continuous Animation Loop (pre-allocated scratch vector)
    // -------------------------------------------------------------------------
    let animId = 0;
    const clock = new THREE.Clock();
    const radialDir = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth cursor parallax state
      smoothNX += (mouseNX - smoothNX) * 0.06;
      smoothNY += (mouseNY - smoothNY) * 0.06;

      // Central Medical Core: slow rotation, floating & gentle breathing
      crossGroup.rotation.y = t * 0.35;
      crossGroup.position.y = Math.sin(t * 1.15) * 0.12;
      const breathe = 1 + Math.sin(t * 1.65) * 0.028;
      crossGroup.scale.setScalar(breathe);
      coreHalo.rotation.z = t * 0.3;
      coreLight.intensity = 2.4 + Math.sin(t * 1.65) * 0.35;

      // Independent floating capsules with smooth easing + radial separation + parallax
      for (let i = 0; i < floatingCapsules.length; i++) {
        const c = floatingCapsules[i];
        const floatY = Math.sin(t * c.floatSpeed + c.phase) * c.floatAmp;
        const radialOffset = Math.sin(t * c.radialSpeed + c.phase * 1.3) * c.radialAmp;

        radialDir.set(c.basePos.x, 0, c.basePos.z).normalize();

        c.mesh.position.set(
          c.basePos.x + radialDir.x * radialOffset + smoothNX * c.parallaxFactor,
          c.basePos.y + floatY - smoothNY * c.parallaxFactor * 0.75,
          c.basePos.z + radialDir.z * radialOffset
        );

        c.mesh.rotation.set(
          c.baseRot.x + t * c.rotSpeed.x,
          c.baseRot.y + t * c.rotSpeed.y,
          c.baseRot.z + t * c.rotSpeed.z
        );
      }

      // Dynamic elliptical orbital rings + traveling capsules/nodes with trails
      orbitGroup1.rotation.z = t * 0.08;
      orbitGroup2.rotation.z = Math.PI / 4.2 - t * 0.06;

      for (let i = 0; i < orbitalTravelers.length; i++) {
        const orb = orbitalTravelers[i];
        const angle = t * orb.speed + orb.phase;
        orb.group.position.set(
          Math.cos(angle) * orb.radiusX,
          Math.sin(angle) * orb.radiusY,
          0
        );
        orb.group.rotation.set(
          t * orb.spinSpeed.x,
          t * orb.spinSpeed.y,
          angle + Math.PI / 2
        );

        const dirSign = orb.speed >= 0 ? -1 : 1;
        for (let j = 0; j < orb.trail.length; j++) {
          const trailAngle = angle + dirSign * (j + 1) * 0.085;
          orb.trail[j].position.set(
            Math.cos(trailAngle) * orb.radiusX,
            Math.sin(trailAngle) * orb.radiusY,
            0
          );
        }
      }

      // Depth-based floating particles
      for (let i = 0; i < particleLayers.length; i++) {
        const layer = particleLayers[i];
        layer.points.rotation.y = t * layer.speedRot;
        layer.points.position.y = Math.sin(t * layer.speedY * 3.0 + i) * 0.22;
      }

      // Whole-scene responsive 3D tilt
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.055;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.055;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', resetTilt);
      container.removeEventListener('pointercancel', resetTilt);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', resetTilt);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFallback) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-sky-50 p-6 text-center">
        <div>
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
            <span className="text-3xl font-bold leading-none">+</span>
          </div>
          <p className="text-sm font-semibold text-slate-800">Smart Pharmacy Engine</p>
          <p className="mt-1 text-xs text-slate-500">Inventory · Billing · AI Forecasting</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[280px] sm:h-[340px] lg:h-[400px] w-full cursor-grab active:cursor-grabbing touch-pan-y select-none"
      aria-label="Interactive 3D Pharmacy Molecular Helix and Medical Cross Animation"
    />
  );
};
