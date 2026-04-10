import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { InputManager } from './InputManager';
import { Environment } from './Environment';
import { Player } from './Player';
import { Tank } from './Tank';
import { FXSystem } from './FXSystem';
import { EnemyRobot } from './EnemyRobot';

export class GameManager {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  input: InputManager;
  environment: Environment;
  player: Player;
  tank: Tank;
  enemies: EnemyRobot[] = [];
  fxSystem: FXSystem;
  world: CANNON.World;
  lastTime: number;
  animationId: number | null = null;
  
  isPlayerInTank: boolean = false;
  
  private resizeListener: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 20, 100);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // Cap pixel ratio for performance
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.world = new CANNON.World();
    this.world.gravity.set(0, -25, 0);
    this.world.defaultContactMaterial.friction = 0.0;
    this.world.defaultContactMaterial.restitution = 0.0;

    this.input = new InputManager();
    this.environment = new Environment(this.scene, this.renderer, this.world);
    this.player = new Player(this.scene, this.world);
    this.fxSystem = new FXSystem(this.scene, this.world, this.camera);
    this.tank = new Tank(this.scene, this.world, this.fxSystem);
    
    // Spawn some enemies
    this.enemies.push(new EnemyRobot(this.scene, this.world, this.fxSystem, new THREE.Vector3(20, 0, -30)));
    this.enemies.push(new EnemyRobot(this.scene, this.world, this.fxSystem, new THREE.Vector3(-20, 0, -40)));
    this.enemies.push(new EnemyRobot(this.scene, this.world, this.fxSystem, new THREE.Vector3(0, 0, -50)));

    this.lastTime = performance.now();

    this.resizeListener = this.onWindowResize.bind(this);
    window.addEventListener('resize', this.resizeListener);
    
    this.animate();
  }

  dispose() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
    }
    window.removeEventListener('resize', this.resizeListener);
    
    // Dispose of renderer to free WebGL context
    this.renderer.dispose();
    
    // Optionally traverse scene and dispose geometries/materials
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(mat => mat.dispose());
          } else {
            object.material.dispose();
          }
        }
      }
    });
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate() {
    this.animationId = requestAnimationFrame(this.animate.bind(this));

    const currentTime = performance.now();
    const unscaledDelta = Math.min((currentTime - this.lastTime) / 1000, 0.1);
    this.lastTime = currentTime;

    this.fxSystem.updateTimers(unscaledDelta);
    const delta = unscaledDelta * this.fxSystem.timeScale;

    // Dynamic Gravity Toggle
    if (this.input.keys['KeyG']) {
      this.input.keys['KeyG'] = false; // Consume input
      if (this.world.gravity.y === -25) {
        this.world.gravity.set(0, -9.81, 0); // Earth
        console.log("Gravity: Earth (-9.81)");
      } else if (this.world.gravity.y === -9.81) {
        this.world.gravity.set(0, -1.62, 0); // Moon
        console.log("Gravity: Moon (-1.62)");
      } else {
        this.world.gravity.set(0, -25, 0); // Heavy
        console.log("Gravity: Heavy (-25)");
      }
      
      // Wake up all bodies so they react to the new gravity
      for (const body of this.world.bodies) {
        if (body.type === CANNON.Body.DYNAMIC) {
          body.wakeUp();
        }
      }
    }

    if (this.input.keys['KeyE']) {
      const dist = this.player.position.distanceTo(this.tank.position);
      if (dist < 5) {
        this.isPlayerInTank = !this.isPlayerInTank;
        this.input.keys['KeyE'] = false;
        
        if (this.isPlayerInTank) {
          this.player.mesh.visible = false;
          // Move player body out of the way or disable collision
          this.player.body.position.set(0, -100, 0);
        } else {
          this.player.mesh.visible = true;
          // Place player next to tank
          const exitPos = this.tank.position.clone().add(
            new THREE.Vector3(3, 2, 0).applyQuaternion(this.tank.group.quaternion)
          );
          this.player.body.position.set(exitPos.x, exitPos.y, exitPos.z);
          this.player.body.velocity.set(0, 0, 0);
        }
      }
    }

    // Update interact prompt visibility
    const distToTank = this.player.position.distanceTo(this.tank.position);
    if (this.tank.interactPrompt) {
      this.tank.interactPrompt.visible = (!this.isPlayerInTank && distToTank < 5);
    }

    // 1. Input -> Velocity (Movement)
    if (this.isPlayerInTank) {
      this.tank.updateMovement(delta, this.input);
    } else {
      this.player.updateMovement(delta, this.input);
    }

    // 2. Physics Step
    this.world.step(delta);

    // 3. Sync Mesh & Visuals
    this.tank.updateVisuals(delta, this.input, this.isPlayerInTank ? this.camera : null);
    this.player.updateVisuals(delta, this.input, !this.isPlayerInTank ? this.camera : null);

    this.fxSystem.update(delta, currentTime / 1000);

    const targetPos = this.isPlayerInTank ? this.tank.position : this.player.position;
    const targetVel = this.isPlayerInTank ? this.tank.body.velocity : this.player.body.velocity;
    const targetVelVec = new THREE.Vector3(targetVel.x, targetVel.y, targetVel.z);
    
    const targetForward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.isPlayerInTank ? this.tank.group.quaternion : this.player.mesh.quaternion);
    const isShooting = this.input.keys['Space'] || this.input.mouseDown || false;
    
    this.enemies = this.enemies.filter(enemy => {
      enemy.update(delta, targetPos, targetVelVec, this.camera, this.environment);
      return !enemy.isDespawned;
    });

    this.environment.update();

    this.renderer.render(this.scene, this.camera);
  }
}
