import React, { useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../../store/appStore';

export const Player: React.FC = () => {
  const { camera, scene } = useThree();
  const addProjectile = useStore((state) => state.addProjectile);
  const raycaster = useRef(new THREE.Raycaster());

  useEffect(() => {
    camera.position.set(0, 2, 5);
  }, [camera]);

  const handleFire = () => {
    // Raycast from center of screen
    raycaster.current.setFromCamera(new THREE.Vector2(0, 0), camera);
    
    // Find intersections
    const intersects = raycaster.current.intersectObjects(scene.children, true);
    
    let targetPoint = new THREE.Vector3();
    
    // Filter out projectiles and explosions
    const validIntersects = intersects.filter(hit => 
      hit.object.type === 'Mesh' && 
      !hit.object.userData.isProjectile &&
      !hit.object.userData.isExplosion
    );

    if (validIntersects.length > 0) {
      targetPoint.copy(validIntersects[0].point);
    } else {
      // If no hit, just shoot far away
      targetPoint.copy(raycaster.current.ray.origin).add(raycaster.current.ray.direction.multiplyScalar(1000));
    }

    // Start position slightly in front of camera
    const startPos = camera.position.clone().add(raycaster.current.ray.direction.clone().multiplyScalar(1));

    addProjectile({
      id: `proj-${Date.now()}-${Math.random()}`,
      startPosition: startPos,
      targetPosition: targetPoint,
      speed: 150
    });
  };

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      // Only fire if pointer is locked (meaning we are in game mode)
      if (document.pointerLockElement) {
        handleFire();
      }
    };

    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [camera, scene, addProjectile]);

  // Basic WASD movement
  const moveState = useRef({ forward: false, backward: false, left: false, right: false });
  
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      switch(e.code) {
        case 'KeyW': moveState.current.forward = true; break;
        case 'KeyS': moveState.current.backward = true; break;
        case 'KeyA': moveState.current.left = true; break;
        case 'KeyD': moveState.current.right = true; break;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      switch(e.code) {
        case 'KeyW': moveState.current.forward = false; break;
        case 'KeyS': moveState.current.backward = false; break;
        case 'KeyA': moveState.current.left = false; break;
        case 'KeyD': moveState.current.right = false; break;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    if (!document.pointerLockElement) return;

    const speed = 10;
    const direction = new THREE.Vector3();
    const frontVector = new THREE.Vector3(0, 0, (moveState.current.backward ? 1 : 0) - (moveState.current.forward ? 1 : 0));
    const sideVector = new THREE.Vector3((moveState.current.left ? 1 : 0) - (moveState.current.right ? 1 : 0), 0, 0);
    
    direction.subVectors(frontVector, sideVector).normalize().multiplyScalar(speed * delta);
    
    // Apply camera rotation but only yaw (y-axis)
    const euler = new THREE.Euler(0, camera.rotation.y, 0, 'YXZ');
    direction.applyEuler(euler);
    
    camera.position.add(direction);
  });

  return <PointerLockControls />;
};
