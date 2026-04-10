import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { useStore } from '../../store/appStore';

interface ProjectileProps {
  id: string;
  startPosition: THREE.Vector3;
  targetPosition: THREE.Vector3;
  speed?: number;
}

export const Projectile: React.FC<ProjectileProps> = ({ id, startPosition, targetPosition, speed = 100 }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const removeProjectile = useStore((state) => state.removeProjectile);
  const addExplosion = useStore((state) => state.addExplosion);

  useEffect(() => {
    if (!meshRef.current) return;

    meshRef.current.position.copy(startPosition);
    meshRef.current.lookAt(targetPosition);

    const distance = startPosition.distanceTo(targetPosition);
    const duration = distance / speed;

    const tl = gsap.timeline({
      onComplete: () => {
        // Trigger explosion
        addExplosion({
          id: `exp-${Date.now()}-${Math.random()}`,
          position: [targetPosition.x, targetPosition.y, targetPosition.z]
        });
        // Remove projectile
        removeProjectile(id);
      }
    });

    tl.to(meshRef.current.position, {
      x: targetPosition.x,
      y: targetPosition.y,
      z: targetPosition.z,
      duration: duration,
      ease: "none"
    });

    return () => {
      tl.kill();
    };
  }, [startPosition, targetPosition, speed, id, addExplosion, removeProjectile]);

  return (
    <mesh ref={meshRef} userData={{ isProjectile: true }}>
      <sphereGeometry args={[0.2, 16, 16]} />
      <meshStandardMaterial 
        color="#ffff00" 
        emissive="#ffff00" 
        emissiveIntensity={5} 
      />
      <pointLight color="#ffff00" intensity={2} distance={10} />
    </mesh>
  );
};
