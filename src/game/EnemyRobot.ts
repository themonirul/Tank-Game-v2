import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { FXSystem } from './FXSystem';
import { Environment } from './Environment';

export type EnemyType = 'STANDARD' | 'HEAVY' | 'SCOUT';

export class EnemyRobot {
  type: EnemyType;
  radius: number;
  baseColor: number;
  
  group: THREE.Group;
  headGroup: THREE.Group;
  bodyMesh: THREE.Group;
  eyeMesh: THREE.Mesh;
  blasters: THREE.Group;
  
  healthBarGroup: THREE.Group;
  healthBarFill: THREE.Mesh;
  healthBarBg: THREE.Mesh;
  
  position: THREE.Vector3;
  body: CANNON.Body;
  world: CANNON.World;
  scene: THREE.Scene;
  fxSystem: FXSystem;
  
  projectiles: { mesh: THREE.Mesh, body: CANNON.Body, life: number }[] = [];
  
  maxHealth: number = 100;
  health: number = 100;
  isDead: boolean = false;
  isDespawned: boolean = false;

  // AI State
  state: 'PATROL' | 'CHASE' | 'ATTACK' | 'SEEK_COVER' | 'TELEGRAPH' = 'PATROL';
  patrolCenter: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  coverTarget: THREE.Vector3 | null = null;
  
  fireCooldown: number = 0;
  stateTimer: number = 0;
  telegraphTimer: number = 0;
  strafeDirection: number = 1;
  
  hullMaterial: THREE.MeshPhysicalMaterial;
  eyeMaterial: THREE.MeshBasicMaterial;

  // Reusable objects for optimization
  private _moveDir = new THREE.Vector3();
  private _lookTarget = new THREE.Vector3();
  private _toPlayer = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _predictedPos = new THREE.Vector3();
  private _currentVel = new THREE.Vector2();
  private _targetMatrix = new THREE.Matrix4();
  private _targetQuat = new THREE.Quaternion();
  private _localForward = new THREE.Vector3(0, 0, 1);
  private _velocityVec = new THREE.Vector3();

  detectionRange: number = 60;
  attackRange: number = 60;
  speed: number = 10;
  projectileSpeed: number = 150;

  constructor(scene: THREE.Scene, world: CANNON.World, fxSystem: FXSystem, startPos: THREE.Vector3, type: EnemyType = 'STANDARD') {
    this.world = world;
    this.scene = scene;
    this.fxSystem = fxSystem;
    this.type = type;
    
    // 1. Define dimensions based on type
    if (type === 'HEAVY') {
      this.radius = 5.0;
      this.baseColor = 0xff3333; // RED
      this.maxHealth = 300;
      this.speed = 5;
      this.attackRange = 40;
    } else if (type === 'SCOUT') {
      this.radius = 2.0;
      this.baseColor = 0x3333ff; // BLUE
      this.maxHealth = 50;
      this.speed = 20;
      this.attackRange = 20;
    } else {
      this.radius = 3.0;
      this.baseColor = 0x888888; // GREY
      this.maxHealth = 100;
      this.speed = 10;
      this.attackRange = 30;
    }
    
    this.health = this.maxHealth;
    this.group = new THREE.Group();
    this.position = startPos.clone();
    
    this.patrolCenter = startPos.clone();
    this.patrolTarget = this.getRandomPatrolPoint();

    // Physics Body
    const shape = new CANNON.Sphere(this.radius);
    this.body = new CANNON.Body({
      mass: this.radius * 1000,
      shape: shape,
      position: new CANNON.Vec3(startPos.x, startPos.y + this.radius, startPos.z),
      material: new CANNON.Material({ friction: 0.0, restitution: 0.2 }),
      fixedRotation: true
    });
    this.body.angularDamping = 0.8;
    this.body.linearDamping = 0.9;
    
    (this.body as any).userData = { isEnemy: true, entity: this };
    world.addBody(this.body);

    // Materials
    this.hullMaterial = new THREE.MeshPhysicalMaterial({
      color: this.baseColor,
      metalness: 0.8,
      roughness: 0.3,
      clearcoat: 0.5,
      flatShading: true
    });

    this.eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });

    this.buildMesh();
    scene.add(this.group);
  }

  buildMesh() {
    // 2. Build Geometry - Low Poly Orb Design
    this.bodyMesh = new THREE.Group();

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x22222b, // Dark grey/blueish tint
      metalness: 0.2,
      roughness: 0.9,
      flatShading: true
    });

    // Main Chassis (Low Poly Sphere)
    const chassisGeo = new THREE.IcosahedronGeometry(this.radius * 1.1, 2);
    const chassis = new THREE.Mesh(chassisGeo, coreMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.bodyMesh.add(chassis);

    // Giant Eye (Flat circle on the front)
    const eyeGeo = new THREE.CylinderGeometry(this.radius * 0.6, this.radius * 0.6, 0.1, 16);
    eyeGeo.rotateX(Math.PI / 2);
    this.eyeMesh = new THREE.Mesh(eyeGeo, this.eyeMaterial);
    this.eyeMesh.position.set(0, 0, this.radius * 1.05);
    this.bodyMesh.add(this.eyeMesh);

    // Floating Ring
    const ringGeo = new THREE.TorusGeometry(this.radius * 1.6, this.radius * 0.2, 8, 16);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshPhysicalMaterial({ color: 0x111111, flatShading: true }));
    ring.castShadow = true;
    this.bodyMesh.add(ring);

    // Ring Attachments (Downward blocks)
    const blockGeo = new THREE.BoxGeometry(this.radius * 0.6, this.radius * 1.0, this.radius * 0.6);
    const blockMat = new THREE.MeshPhysicalMaterial({ color: 0x111111, flatShading: true });
    
    const blockL = new THREE.Mesh(blockGeo, blockMat);
    blockL.position.set(-this.radius * 1.6, -this.radius * 0.5, 0);
    blockL.castShadow = true;
    this.bodyMesh.add(blockL);

    const blockR = new THREE.Mesh(blockGeo, blockMat);
    blockR.position.set(this.radius * 1.6, -this.radius * 0.5, 0);
    blockR.castShadow = true;
    this.bodyMesh.add(blockR);

    // Blasters (Invisible firing point at the eye)
    this.blasters = new THREE.Group();
    this.blasters.position.set(0, 0, this.radius * 1.1);
    this.bodyMesh.add(this.blasters);

    // 3. Assemble Hierarchy
    this.group.add(this.bodyMesh);

    // 4. Add Health Bar (Floating above)
    this.healthBarGroup = new THREE.Group();
    this.healthBarGroup.position.y = this.radius + 2.0; // Slightly higher
    
    // Background (Border)
    const bgGeo = new THREE.PlaneGeometry(4.2, 0.5);
    this.healthBarBg = new THREE.Mesh(bgGeo, new THREE.MeshBasicMaterial({ 
      color: 0x111111, 
      depthTest: false, 
      transparent: true, // Required to render AFTER clouds
      opacity: 0.8
    }));
    this.healthBarBg.renderOrder = 998;
    
    // Inner Background (Dark Red/Empty)
    const innerBgGeo = new THREE.PlaneGeometry(4.0, 0.3);
    const innerBg = new THREE.Mesh(innerBgGeo, new THREE.MeshBasicMaterial({ 
      color: 0x330000, 
      depthTest: false,
      transparent: true,
      opacity: 0.8
    }));
    innerBg.renderOrder = 999;
    
    // Fill (Green/Yellow/Red)
    const fillGeo = new THREE.PlaneGeometry(4.0, 0.3);
    // Move origin to left for scaling
    fillGeo.translate(2.0, 0, 0);
    this.healthBarFill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ 
      color: 0x00ff00, 
      depthTest: false,
      transparent: true
    }));
    this.healthBarFill.position.x = -2.0;
    this.healthBarFill.renderOrder = 1000;
    
    this.healthBarGroup.add(this.healthBarBg);
    this.healthBarGroup.add(innerBg);
    this.healthBarGroup.add(this.healthBarFill);
    
    // Hide health bar initially
    this.healthBarGroup.visible = false;
    
    this.group.add(this.healthBarGroup);
  }

  getRandomPatrolPoint() {
    const angle = Math.random() * Math.PI * 2;
    const radius = 10 + Math.random() * 20;
    return new THREE.Vector3(
      this.patrolCenter.x + Math.cos(angle) * radius,
      this.patrolCenter.y,
      this.patrolCenter.z + Math.sin(angle) * radius
    );
  }

  takeDamage(amount: number, hitDirection?: THREE.Vector3) {
    if (this.isDead) return;
    
    this.health -= amount;
    
    // Show health bar when damaged
    this.healthBarGroup.visible = true;
    
    // Apply knockback
    if (hitDirection) {
      const knockbackForce = hitDirection.clone().normalize().multiplyScalar(amount * 500);
      this.body.applyImpulse(new CANNON.Vec3(knockbackForce.x, knockbackForce.y, knockbackForce.z), this.body.position);
    }

    // Flash white
    this.hullMaterial.color.setHex(0xffffff);
    setTimeout(() => {
      if (!this.isDead) this.hullMaterial.color.setHex(this.baseColor);
    }, 50);

    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    
    // Massive explosion (pass true for isHeavy to shake camera on death)
    this.fxSystem.onShellImpact(this.position, new THREE.Vector3(0, 1, 0), true, 'metal', 'enemy');
    setTimeout(() => this.fxSystem.onShellImpact(this.position.clone().add(new THREE.Vector3(1, 1, 1)), new THREE.Vector3(0, 1, 0), false, 'metal', 'enemy'), 100);
    setTimeout(() => this.fxSystem.onShellImpact(this.position.clone().add(new THREE.Vector3(-1, 0.5, -1)), new THREE.Vector3(0, 1, 0), false, 'metal', 'enemy'), 200);
    
    // Hide immediately to prevent leftover artifacts
    this.group.visible = false;

    // Despawn after explosion
    setTimeout(() => {
      this.isDespawned = true;
      this.scene.remove(this.group);
      this.world.removeBody(this.body);
    }, 1500);
  }

  updateHealthBar(camera: THREE.Camera) {
    if (!this.healthBarGroup.visible) return;

    // 1. Billboarding (Always face the player)
    this.healthBarGroup.lookAt(camera.position);

    // 2. Dynamic Scaling (Stay same size on screen regardless of distance)
    const dist = this.position.distanceTo(camera.position);
    const scale = Math.max(1, dist / 15);
    this.healthBarGroup.scale.setScalar(scale);

    // 3. Visual Update (Smooth lerp)
    const percent = Math.max(0, this.health / this.maxHealth);
    this.healthBarFill.scale.x = THREE.MathUtils.lerp(this.healthBarFill.scale.x, percent, 0.1);

    // 4. Color Logic
    const mat = this.healthBarFill.material as THREE.MeshBasicMaterial;
    if (percent > 0.5) mat.color.setHex(0x00ff00); // GREEN
    else if (percent > 0.25) mat.color.setHex(0xffff00); // YELLOW
    else mat.color.setHex(0xff0000); // RED
    
    // Hide if full health
    if (percent >= 1.0) {
      this.healthBarGroup.visible = false;
    }
  }

  update(delta: number, playerPos: THREE.Vector3, playerVel: THREE.Vector3, camera: THREE.Camera, environment: Environment) {
    this.updateProjectiles(delta);

    if (this.isDead) {
        this.group.position.copy(this.body.position as any);
        this.bodyMesh.quaternion.copy(this.body.quaternion as any);
        return;
    }

    this.position.copy(this.body.position as any);
    this.group.position.copy(this.body.position as any);
    
    // Hover physics
    const gravityY = this.world.gravity.y;
    const hoverForce = -gravityY * this.body.mass;
    const targetY = this.radius * 2; // Hover height
    const currentY = this.body.position.y;
    const yError = targetY - currentY;
    const springForce = yError * this.body.mass * 5;
    const dampForce = -this.body.velocity.y * this.body.mass * 2;
    
    this.body.applyForce(new CANNON.Vec3(0, hoverForce + springForce + dampForce, 0), this.body.position);

    this.updateHealthBar(camera);

    const dist = this.position.distanceTo(playerPos);
    this.fireCooldown -= delta;
    this.stateTimer -= delta;

    const hasLineOfSight = true; // Simplified

    // STATE TRANSITIONS
    if (this.state !== 'TELEGRAPH') {
      if (dist < this.attackRange && hasLineOfSight) {
          if (this.health < this.maxHealth * 0.4) {
              this.state = 'SEEK_COVER';
          } else {
              this.state = 'ATTACK';
          }
      } else if (dist < this.detectionRange) {
          this.state = 'CHASE';
      } else {
          this.state = 'PATROL';
      }
    }

    let moveDir = this._moveDir.set(0, 0, 0);
    let lookTarget = this._lookTarget.copy(playerPos);

    // BEHAVIOR LOGIC
    switch (this.state) {
      case 'PATROL':
        this.eyeMaterial.color.setHex(0x00ff00); // GREEN
        lookTarget.copy(this.patrolTarget);
        moveDir.copy(this.patrolTarget).sub(this.position).normalize();
        
        if (this.position.distanceTo(this.patrolTarget) < 5 || this.stateTimer <= 0) {
          this.patrolTarget = this.getRandomPatrolPoint();
          this.stateTimer = 5 + Math.random() * 5;
        }
        break;
        
      case 'CHASE':
        this.eyeMaterial.color.setHex(0xff0000); // RED
        lookTarget.copy(playerPos);
        moveDir.copy(playerPos).sub(this.position).normalize();
        
        // Don't get too close
        if (dist < this.attackRange * 0.8) {
          moveDir.multiplyScalar(-0.5); // Back up slightly
        }
        break;
        
      case 'ATTACK':
        this.eyeMaterial.color.setHex(0xff0000); // RED
        lookTarget.copy(playerPos);
        
        // Strafe Around (Move sideways)
        this._toPlayer.copy(playerPos).sub(this.position).normalize();
        this._right.set(-this._toPlayer.z, 0, this._toPlayer.x);
        
        // Change strafe direction randomly (less often)
        if (Math.random() < 0.01) this.strafeDirection *= -1;
        
        moveDir.copy(this._right).multiplyScalar(this.strafeDirection);
        
        // Maintain optimal distance (stay further back)
        const optimalDist = this.attackRange * 0.8;
        if (dist > optimalDist + 5) {
          moveDir.add(this._toPlayer.clone().multiplyScalar(0.5));
        } else if (dist < optimalDist * 0.5) { // Back away earlier
          moveDir.add(this._toPlayer.clone().multiplyScalar(-0.5));
        }
        moveDir.normalize();
        
        if (this.fireCooldown <= 0) {
            // Start telegraphing attack
            this.state = 'TELEGRAPH';
            this.telegraphTimer = 1.5; // 1.5 seconds warning (longer, less aggressive)
            this.eyeMaterial.color.setHex(0xffffff); // Flash white
        }
        break;

      case 'TELEGRAPH':
        // Flash eye brightly
        const flashIntensity = Math.sin(this.telegraphTimer * 10) * 0.5 + 0.5; // Slower flash
        this.eyeMaterial.color.setRGB(1, flashIntensity, flashIntensity);
        
        // Stop moving to aim
        moveDir.set(0, 0, 0);
        
        // Aim directly at the player's center of mass to avoid erratic prediction
        this._predictedPos.copy(playerPos);
        this._predictedPos.y += 1.0; // Aim slightly up at the body
        lookTarget.copy(this._predictedPos);

        this.telegraphTimer -= delta;
        if (this.telegraphTimer <= 0) {
            this.shoot(this._predictedPos);
            // Longer cooldowns (less aggressive)
            this.fireCooldown = this.type === 'HEAVY' ? 4.0 : (this.type === 'SCOUT' ? 1.5 : 2.5);
            this.state = 'ATTACK';
        }
        break;

      case 'SEEK_COVER':
        this.eyeMaterial.color.setHex(0x0000ff); // BLUE
        
        if (!this.coverTarget || this.stateTimer <= 0) {
            this.coverTarget = this.findCover(playerPos, environment);
            this.stateTimer = 3.0; // Re-evaluate cover every 3 seconds
        }
        
        if (this.coverTarget) {
            lookTarget.copy(this.coverTarget);
            moveDir.copy(this.coverTarget).sub(this.position).normalize();
            
            // Regenerate Health
            this.health = Math.min(this.maxHealth, this.health + delta * 5);
        } else {
            // Flee if no cover
            moveDir.copy(this.position).sub(playerPos).normalize();
        }
        break;
    }

    // Apply Movement Force
    moveDir.y = 0;
    if (moveDir.lengthSq() > 0.1) {
        moveDir.normalize();
        const force = this.speed * this.body.mass * 5; // Increased force for snappier movement
        this.body.applyForce(new CANNON.Vec3(moveDir.x * force, 0, moveDir.z * force), this.body.position);
        
        // Cap velocity
        const currentVel = this._currentVel.set(this.body.velocity.x, this.body.velocity.z);
        if (currentVel.length() > this.speed) {
            currentVel.normalize().multiplyScalar(this.speed);
            this.body.velocity.x = currentVel.x;
            this.body.velocity.z = currentVel.y;
        }
    }

    // Rotate the whole group to face lookTarget
    lookTarget.y = this.position.y; // Keep level
    // Three.js lookAt points -Z at the target. Our robot's front is +Z.
    // By swapping eye and target, +Z will point at the target.
    this._targetMatrix.lookAt(lookTarget, this.position, new THREE.Vector3(0, 1, 0));
    this._targetQuat.setFromRotationMatrix(this._targetMatrix);
    
    this.group.quaternion.slerp(this._targetQuat, delta * 10);
    
    // Tilt the bodyMesh based on forward speed for a cool drone banking effect
    this._localForward.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    this._velocityVec.set(this.body.velocity.x, 0, this.body.velocity.z);
    const forwardSpeed = this._localForward.dot(this._velocityVec);
    
    this.bodyMesh.rotation.x = THREE.MathUtils.lerp(this.bodyMesh.rotation.x, forwardSpeed * 0.02, delta * 5);
  }

  findCover(playerPos: THREE.Vector3, environment: Environment): THREE.Vector3 | null {
    const runDir = this.position.clone().sub(playerPos).normalize();
    return this.position.clone().add(runDir.multiplyScalar(20));
  }

  shoot(targetPos: THREE.Vector3) {
    // Thin, subtle tracer for enemy
    const projectileGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8);
    projectileGeo.rotateX(Math.PI / 2);
    const projectileMat = new THREE.MeshBasicMaterial({ 
      color: this.baseColor,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(projectileGeo, projectileMat);
    
    const light = new THREE.PointLight(this.baseColor, 0.5, 5); // Dimmer light
    mesh.add(light);
    
    // Ensure matrices are up to date before getting world position
    this.group.updateMatrixWorld(true);
    
    const firePos = new THREE.Vector3();
    this.blasters.getWorldPosition(firePos);
    // Offset slightly forward from the blaster center
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
    firePos.add(forward.multiplyScalar(this.radius * 1.2));
    
    const dir = targetPos.clone().sub(firePos).normalize();

    // Orient tracer to direction
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

    mesh.position.copy(firePos);
    this.scene.add(mesh);

    const shape = new CANNON.Sphere(this.radius * 0.2);
    const body = new CANNON.Body({
      mass: 5,
      shape: shape,
      position: new CANNON.Vec3(firePos.x, firePos.y, firePos.z),
    });
    
    body.collisionResponse = false; // Don't physically push objects
    body.linearDamping = 0;
    body.velocity.set(dir.x * this.projectileSpeed, dir.y * this.projectileSpeed, dir.z * this.projectileSpeed);
    
    (body as any).userData = { isEnemyProjectile: true, damage: this.type === 'HEAVY' ? 30 : 10 };
    
    this.world.addBody(body);
    
    const projectileObj = { mesh, body, life: 1.2 }; // Shorter lifetime
    this.projectiles.push(projectileObj);

    // Call FXSystem for muzzle flash
    this.fxSystem.playMuzzleFlash(firePos, dir, 'enemy');

    // Collision listener for enemy projectiles
    body.addEventListener("collide", (e: any) => {
      // Ignore collisions with enemies (including self)
      if (e.body && (e.body as any).userData && (e.body as any).userData.isEnemy) {
        return;
      }

      let normal = new THREE.Vector3(0, 1, 0);
      if (e.contact) {
        if (e.contact.bi.id === body.id) {
          normal.set(e.contact.ni.x, e.contact.ni.y, e.contact.ni.z);
        } else {
          normal.set(-e.contact.ni.x, -e.contact.ni.y, -e.contact.ni.z);
        }
      }
      
      let materialType = 'ground';
      if (e.body && (e.body as any).userData) {
        if ((e.body as any).userData.isEnemy || (e.body as any).userData.isPlayer) {
          materialType = 'metal';
        } else if ((e.body as any).userData.isObstacle) {
          materialType = 'concrete';
        }
      }
      
      this.fxSystem.onShellImpact(new THREE.Vector3(body.position.x, body.position.y, body.position.z), normal, false, materialType, 'enemy');
      
      // Check if hit player or tank
      if (e.body && (e.body as any).userData) {
        const userData = (e.body as any).userData;
        if (userData.isPlayer && userData.entity) {
          if (userData.entity.takeDamage) {
            userData.entity.takeDamage((body as any).userData.damage);
          }
        }
      }
      
      projectileObj.life = 0; // Destroy on impact
    });

    this.fxSystem.playMuzzleFlash(firePos, dir);
  }

  updateProjectiles(delta: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= delta;
      
      p.mesh.position.copy(p.body.position as unknown as THREE.Vector3);
      p.mesh.quaternion.copy(p.body.quaternion as unknown as THREE.Quaternion);

      // Counteract gravity perfectly so projectiles fly straight
      const gravityY = this.world.gravity.y;
      p.body.applyForce(new CANNON.Vec3(0, -gravityY * p.body.mass, 0), p.body.position);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.world.removeBody(p.body);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
