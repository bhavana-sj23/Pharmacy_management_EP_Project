import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const Pharmacy3DScene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 240;

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 7.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // Main 3D Group
    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    // 1. Half Top Capsule (Emerald Green)
    const capTopGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.9, 32);
    const sphereTopGeo = new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const sphereBottomGeo = new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

    const emeraldMaterial = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.15,
      metalness: 0.35,
      emissive: 0x064e3b,
      emissiveIntensity: 0.25,
    });

    const whiteMaterial = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.1,
    });

    const glassRingMaterial = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
    });

    // Top green half
    const topCyl = new THREE.Mesh(capTopGeo, emeraldMaterial);
    topCyl.position.y = 0.45;
    const topDome = new THREE.Mesh(sphereTopGeo, emeraldMaterial);
    topDome.position.y = 0.9;
    topCyl.add(topDome);
    mainGroup.add(topCyl);

    // Bottom white half
    const bottomCyl = new THREE.Mesh(capTopGeo, whiteMaterial);
    bottomCyl.position.y = -0.45;
    const bottomDome = new THREE.Mesh(sphereBottomGeo, whiteMaterial);
    bottomDome.position.y = -0.9;
    bottomCyl.add(bottomDome);
    mainGroup.add(bottomCyl);

    // Center divider ring
    const centerRingGeo = new THREE.TorusGeometry(0.87, 0.04, 16, 64);
    const centerRing = new THREE.Mesh(centerRingGeo, glassRingMaterial);
    centerRing.rotation.x = Math.PI / 2;
    mainGroup.add(centerRing);

    // 2. Orbital Glow Rings around the Capsule
    const orbitRing1Geo = new THREE.TorusGeometry(1.8, 0.02, 16, 100);
    const orbitMaterial1 = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.75,
    });
    const orbitRing1 = new THREE.Mesh(orbitRing1Geo, orbitMaterial1);
    orbitRing1.rotation.x = Math.PI / 3;
    orbitRing1.rotation.y = Math.PI / 6;
    scene.add(orbitRing1);

    const orbitRing2Geo = new THREE.TorusGeometry(2.3, 0.015, 16, 100);
    const orbitMaterial2 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.6,
    });
    const orbitRing2 = new THREE.Mesh(orbitRing2Geo, orbitMaterial2);
    orbitRing2.rotation.x = -Math.PI / 4;
    orbitRing2.rotation.z = Math.PI / 5;
    scene.add(orbitRing2);

    // 3. Floating Molecular Particle Cloud
    const particleCount = 60;
    const particleGeo = new THREE.BufferGeometry();
    const particlePos = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePos[i] = (Math.random() - 0.5) * 6;
      particlePos[i + 1] = (Math.random() - 0.5) * 6;
      particlePos[i + 2] = (Math.random() - 0.5) * 4;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));

    const particleMaterial = new THREE.PointsMaterial({
      color: 0x6ee7b7,
      size: 0.08,
      transparent: true,
      opacity: 0.8,
    });
    const particles = new THREE.Points(particleGeo, particleMaterial);
    scene.add(particles);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 2.5);
    mainLight.position.set(5, 8, 6);
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    fillLight.position.set(-6, -4, 4);
    scene.add(fillLight);

    const emeraldLight = new THREE.PointLight(0x10b981, 3, 8);
    emeraldLight.position.set(0, 0, 2);
    scene.add(emeraldLight);

    // Interactive Mouse Tilt
    let mouseX = 0;
    let mouseY = 0;
    let targetRotationX = 0.4;
    let targetRotationY = 0.6;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseX = x * 0.5;
      mouseY = y * 0.5;
    };

    container.addEventListener('mousemove', handleMouseMove);

    // Animation Loop
    let animId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Smooth float & rotation
      targetRotationY += 0.008;
      mainGroup.rotation.y += (targetRotationY + mouseX - mainGroup.rotation.y) * 0.05;
      mainGroup.rotation.x += (targetRotationX - mouseY - mainGroup.rotation.x) * 0.05;
      mainGroup.rotation.z = Math.sin(elapsedTime * 0.8) * 0.15;
      mainGroup.position.y = Math.sin(elapsedTime * 1.5) * 0.15;

      // Orbit rings spin
      orbitRing1.rotation.z += 0.006;
      orbitRing2.rotation.y -= 0.005;

      // Particles gentle drift
      particles.rotation.y = elapsedTime * 0.03;
      particles.rotation.x = Math.sin(elapsedTime * 0.02) * 0.1;

      renderer.render(scene, camera);
    };

    animate();

    // Handle Resize
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      if (newW > 0 && newH > 0) {
        camera.aspect = newW / newH;
        camera.updateProjectionMatrix();
        renderer.setSize(newW, newH);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('mousemove', handleMouseMove);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      capTopGeo.dispose();
      sphereTopGeo.dispose();
      sphereBottomGeo.dispose();
      centerRingGeo.dispose();
      orbitRing1Geo.dispose();
      orbitRing2Geo.dispose();
      particleGeo.dispose();
      emeraldMaterial.dispose();
      whiteMaterial.dispose();
      glassRingMaterial.dispose();
      orbitMaterial1.dispose();
      orbitMaterial2.dispose();
      particleMaterial.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[220px] flex items-center justify-center cursor-grab active:cursor-grabbing relative"
    />
  );
};

