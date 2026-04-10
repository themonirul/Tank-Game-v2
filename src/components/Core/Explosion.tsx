import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { useFrame } from '@react-three/fiber';

interface ExplosionProps {
  position: [number, number, number];
  onComplete: () => void;
}

export const Explosion: React.FC<ExplosionProps> = ({ position, onComplete }) => {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);

  useEffect(() => {
    if (!coreRef.current || !ringRef.current || !coreMatRef.current || !ringMatRef.current || !particlesRef.current) return;

    // Initial state
    coreRef.current.scale.set(0.1, 0.1, 0.1);
    ringRef.current.scale.set(0.1, 0.1, 0.1);
    coreMatRef.current.opacity = 1;
    ringMatRef.current.opacity = 1;

    const tl = gsap.timeline({
      onComplete: () => {
        if (onComplete) onComplete();
      }
    });

    // Core expansion
    tl.to(coreRef.current.scale, {
      x: 6, y: 6, z: 6,
      duration: 0.15,
      ease: "power2.out"
    }, 0);

    // Core fade
    tl.to(coreMatRef.current, {
      opacity: 0,
      duration: 0.25,
      ease: "power2.in"
    }, 0.1);

    // Ring expansion
    tl.to(ringRef.current.scale, {
      x: 12, y: 12, z: 12,
      duration: 0.3,
      ease: "power3.out"
    }, 0);

    // Ring fade
    tl.to(ringMatRef.current, {
      opacity: 0,
      duration: 0.3,
      ease: "power2.in"
    }, 0.1);

    // Particles explosion
    const positions = particlesRef.current.geometry.attributes.position.array as Float32Array;
    const velocities = [];
    for (let i = 0; i < positions.length; i += 3) {
      velocities.push(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20
      );
    }

    const particleObj = { time: 0 };
    tl.to(particleObj, {
      time: 1,
      duration: 0.4,
      ease: "power2.out",
      onUpdate: () => {
        if (!particlesRef.current) return;
        const pos = particlesRef.current.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i] += velocities[i] * 0.05;
          pos[i+1] += velocities[i+1] * 0.05;
          pos[i+2] += velocities[i+2] * 0.05;
        }
        particlesRef.current.geometry.attributes.position.needsUpdate = true;
        (particlesRef.current.material as THREE.PointsMaterial).opacity = 1 - particleObj.time;
      }
    }, 0);

    return () => {
      tl.kill();
    };
  }, [onComplete]);

  // Generate initial particle positions
  const particleCount = 50;
  const particlePositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount * 3; i++) {
    particlePositions[i] = (Math.random() - 0.5) * 2;
  }

  return (
    <group ref={groupRef} position={position} userData={{ isExplosion: true }}>
      {/* Core Flash */}
      <mesh ref={coreRef} userData={{ isExplosion: true }}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial 
          ref={coreMatRef}
          color="#ffaa00" 
          emissive="#ff5500"
          emissiveIntensity={4}
          transparent={true}
          depthWrite={false}
        />
      </mesh>

      {/* Shockwave Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI/2, 0, 0]} userData={{ isExplosion: true }}>
        <ringGeometry args={[0.8, 1, 32]} />
        <meshBasicMaterial 
          ref={ringMatRef}
          color="#ffffff" 
          transparent={true} 
          opacity={0.8} 
          side={THREE.DoubleSide} 
          depthWrite={false}
        />
      </mesh>

      {/* Debris Particles */}
      <points ref={particlesRef} userData={{ isExplosion: true }}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particleCount}
            array={particlePositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.5}
          color="#ff7700"
          transparent={true}
          opacity={1}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};
