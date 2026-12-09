import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Unique interactive 3D Pharmacy animation for the HomePage hero:
 *  - Central sculpted 3D Emerald & Pearl Medical Cross
 *  - Orbiting Double-Helix of glossy 2-tone capsules & molecular spheres
 *  - Glowing gyroscopic orbital rings + floating micro-particles
 *  - Responsive ResizeObserver + touch/mouse interactive tilt
 */
export const HomePharmacy3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    const rendererConfigs: THREE.WebGLRendererParameters[] = [
      { antialias: true, alpha: true, powerPreference: 'high-performance' },
      { antialias: true, alpha: true },
      { antialias: false, alpha: true, failIfMajorPerformanceCaveat: false },
    ];
    for (const cfg of rendererConfigs) {
      try {
        renderer = new THREE.WebGLRenderer(cfg);
        break;
      } catch {
        renderer = null;
      }
    }
    if (!renderer) {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 8.2);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Materials
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.18,
      metalness: 0.35,
      emissive: 0x065f46,
      emissiveIntensity: 0.28,
    });

    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.12,
    });

    const skyMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.15,
      metalness: 0.45,
      emissive: 0x0369a1,
      emissiveIntensity: 0.3,
    });

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.75,
      roughness: 0.2,
      metalness: 0.6,
    });

    const skyRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.55,
      roughness: 0.2,
      metalness: 0.6,
    });

    // 1. Central 3D Medical Cross (layered emerald core + pearl rim bars)
    const crossGroup = new THREE.Group();
    const vBarGeo = new THREE.BoxGeometry(0.68, 2.05, 0.42);
    const hBarGeo = new THREE.BoxGeometry(2.05, 0.68, 0.42);
    const vBar = new THREE.Mesh(vBarGeo, emeraldMat);
    const hBar = new THREE.Mesh(hBarGeo, emeraldMat);

    // Subtle pearl accent inlays on front/back
    const vInlayGeo = new THREE.BoxGeometry(0.32, 1.65, 0.48);
    const hInlayGeo = new THREE.BoxGeometry(1.65, 0.32, 0.48);
    const vInlay = new THREE.Mesh(vInlayGeo, pearlMat);
    const hInlay = new THREE.Mesh(hInlayGeo, pearlMat);

    crossGroup.add(vBar, hBar, vInlay, hInlay);
    rootGroup.add(crossGroup);

    // 2. Gyroscopic Orbital Rings
    const ring1Geo = new THREE.TorusGeometry(1.95, 0.03, 16, 96);
    const ring1 = new THREE.Mesh(ring1Geo, ringMat);
    ring1.rotation.x = Math.PI / 3;
    ring1.rotation.y = Math.PI / 5;
    rootGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.45, 0.022, 16, 96);
    const ring2 = new THREE.Mesh(ring2Geo, skyRingMat);
    ring2.rotation.x = -Math.PI / 3.5;
    ring2.rotation.z = Math.PI / 4;
    rootGroup.add(ring2);

    // 3. Molecular Double-Helix of Mini Capsules & Spheres
    const helixGroup = new THREE.Group();
    const miniCylGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.22, 20);
    const miniCapTopGeo = new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const miniCapBotGeo = new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const sphereNodeGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const bondGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.0, 10);

    const bondMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
    });

    const createMiniCapsule = (topMat: THREE.Material, botMat: THREE.Material) => {
      const cap = new THREE.Group();
      const tCyl = new THREE.Mesh(miniCylGeo, topMat);
      tCyl.position.y = 0.11;
      const tDome = new THREE.Mesh(miniCapTopGeo, topMat);
      tDome.position.y = 0.22;

      const bCyl = new THREE.Mesh(miniCylGeo, botMat);
      bCyl.position.y = -0.11;
      const bDome = new THREE.Mesh(miniCapBotGeo, botMat);
      bDome.position.y = -0.22;

      cap.add(tCyl, tDome, bCyl, bDome);
      return cap;
    };

    const steps = 12;
    const radius = 2.75;
    const heightSpan = 4.4;

    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const angle = t * Math.PI * 2.2;
      const y = (t - 0.5) * heightSpan;

      const x1 = Math.cos(angle) * radius;
      const z1 = Math.sin(angle) * radius;
      const x2 = Math.cos(angle + Math.PI) * radius;
      const z2 = Math.sin(angle + Math.PI) * radius;

      const capA = createMiniCapsule(i % 2 === 0 ? emeraldMat : skyMat, pearlMat);
      capA.position.set(x1, y, z1);
      capA.rotation.z = angle * 0.7;
      capA.rotation.x = 0.5;
      helixGroup.add(capA);

      const nodeB = new THREE.Mesh(sphereNodeGeo, i % 2 === 0 ? skyMat : emeraldMat);
      nodeB.position.set(x2, y, z2);
      helixGroup.add(nodeB);

      // Subtle connecting bond every 3rd step
      if (i % 3 === 0) {
        const p1 = new THREE.Vector3(x1, y, z1);
        const p2 = new THREE.Vector3(x2, y, z2);
        const dist = p1.distanceTo(p2);
        const bond = new THREE.Mesh(bondGeo, bondMat);
        bond.scale.y = dist;
        bond.position.copy(p1).add(p2).multiplyScalar(0.5);
        bond.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          p2.clone().sub(p1).normalize()
        );
        helixGroup.add(bond);
      }
    }
    helixGroup.rotation.z = -0.22;
    rootGroup.add(helixGroup);

    // 4. Floating Molecular Particles
    const particleCount = 48;
    const particleGeo = new THREE.BufferGeometry();
    const particlePos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePos[i] = (Math.random() - 0.5) * 8;
      particlePos[i + 1] = (Math.random() - 0.5) * 6;
      particlePos[i + 2] = (Math.random() - 0.5) * 5;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x10b981,
      size: 0.08,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 1.35));

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.6);
    rimLight.position.set(-6, -4, 4);
    scene.add(rimLight);

    const glowLight = new THREE.PointLight(0x10b981, 2.4, 10);
    glowLight.position.set(0, 0, 2.5);
    scene.add(glowLight);

    // Pointer / Touch Tilt
    let targetRotX = 0.12;
    let targetRotY = 0.0;

    const updateTilt = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotY = nx * 0.45;
      targetRotX = -ny * 0.3 + 0.12;
    };

    const onPointerMove = (e: PointerEvent) => updateTilt(e.clientX, e.clientY);
    const onPointerLeave = () => {
      targetRotX = 0.12;
      targetRotY = 0.0;
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    // Responsive ResizeObserver
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      // Pull camera back slightly on narrow mobile viewports so nothing clips
      camera.position.z = w < 380 ? 9.4 : 8.2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation Loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      crossGroup.rotation.y = t * 0.45;
      crossGroup.position.y = Math.sin(t * 1.4) * 0.14;

      helixGroup.rotation.y = -t * 0.35;
      ring1.rotation.z = t * 0.4;
      ring2.rotation.y = -t * 0.3;

      particles.rotation.y = t * 0.08;

      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.06;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);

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
      <div className="relative flex h-[280px] sm:h-[340px] lg:h-[400px] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950/90 via-emerald-950/60 to-slate-950/90 p-6 text-center">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-44 w-44 rounded-full border border-emerald-400/30 animate-[spin_12s_linear_infinite]" />
          <div className="absolute h-56 w-56 rounded-full border border-sky-400/20 animate-[spin_18s_linear_infinite_reverse]" />
        </div>
        <div className="relative z-10 flex flex-col items-center">
          <svg
            viewBox="0 0 140 140"
            className="h-32 w-32 sm:h-40 sm:w-40 drop-shadow-[0_10px_25px_rgba(16,185,129,0.4)] animate-[pulse_4s_ease-in-out_infinite]"
            aria-label="3D Styled Pharmacy Cross and Capsules"
          >
            <defs>
              <linearGradient id="cross3d" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              <linearGradient id="capBlue" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
            </defs>
            <ellipse cx="70" cy="70" rx="58" ry="22" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.45" transform="rotate(-24 70 70)" />
            <ellipse cx="70" cy="70" rx="58" ry="22" fill="none" stroke="#34d399" strokeWidth="1.5" opacity="0.45" transform="rotate(24 70 70)" />
            <rect x="54" y="28" width="32" height="84" rx="8" fill="url(#cross3d)" />
            <rect x="28" y="54" width="84" height="32" rx="8" fill="url(#cross3d)" />
            <rect x="14" y="42" width="24" height="10" rx="5" fill="url(#capBlue)" transform="rotate(-25 26 47)" />
            <rect x="102" y="88" width="24" height="10" rx="5" fill="url(#capBlue)" transform="rotate(-25 114 93)" />
          </svg>
          <p className="mt-2 text-xs font-semibold tracking-wide text-emerald-300">
            Smart Pharmacy Engine
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            FEFO Billing · Expiry Guard · AI Forecasting
          </p>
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
