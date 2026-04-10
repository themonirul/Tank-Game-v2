import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// Shaders
const fireballVertexShader = `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fireballFragmentShader = `
  uniform float time;
  varying vec2 vUv;
  varying vec3 vPosition;

  // Simplex 3D Noise 
  vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
  float snoise(vec3 v){ 
    const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
    const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy) );
    vec3 x0 = v - i + dot(i, C.xxx) ;
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min( g.xyz, l.zxy );
    vec3 i2 = max( g.xyz, l.zxy );
    vec3 x1 = x0 - i1 + 1.0 * C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
    i = mod(i, 289.0 ); 
    vec4 p = permute( permute( permute( 
               i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
             + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
             + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
    float n_ = 1.0/7.0;
    vec3  ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_ );
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4( x.xy, y.xy );
    vec4 b1 = vec4( x.zw, y.zw );
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
    vec3 p0 = vec3(a0.xy,h.x);
    vec3 p1 = vec3(a0.zw,h.y);
    vec3 p2 = vec3(a1.xy,h.z);
    vec3 p3 = vec3(a1.zw,h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                  dot(p2,x2), dot(p3,x3) ) );
  }

  void main() {
    float noise = snoise(vec3(vUv * 3.0, time * 2.0));
    float noise2 = snoise(vec3(vUv * 6.0, time * 3.0));
    float finalNoise = noise * 0.5 + noise2 * 0.5;
    
    float dist = length(vUv - vec2(0.5));
    float alpha = 1.0 - smoothstep(0.2, 0.5, dist);
    
    vec3 color1 = vec3(1.0, 1.0, 1.0); // White
    vec3 color2 = vec3(1.0, 0.8, 0.2); // Yellow
    vec3 color3 = vec3(1.0, 0.3, 0.0); // Orange
    vec3 color4 = vec3(0.2, 0.0, 0.0); // Dark red/black
    
    float t = clamp(finalNoise + (0.5 - dist) * 2.0, 0.0, 1.0);
    
    vec3 finalColor;
    if (t > 0.8) finalColor = mix(color2, color1, (t - 0.8) * 5.0);
    else if (t > 0.5) finalColor = mix(color3, color2, (t - 0.5) * 3.33);
    else finalColor = mix(color4, color3, t * 2.0);
    
    gl_FragColor = vec4(finalColor, alpha * t * 2.0);
  }
`;

const shockwaveVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const shockwaveFragmentShader = `
  uniform float time;
  uniform float radius;
  uniform float width;
  varying vec2 vUv;

  void main() {
    float dist = length(vUv - vec2(0.5));
    float alpha = (1.0 - smoothstep(radius - width, radius, dist)) * smoothstep(radius - width * 2.0, radius - width, dist);
    
    vec3 color = vec3(1.0, 0.9, 0.8);
    gl_FragColor = vec4(color, alpha * (1.0 - radius));
  }
`;

const smokeVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const smokeFragmentShader = `
  uniform float opacity;
  uniform vec3 color;
  varying vec2 vUv;
  void main() {
    float dist = length(vUv - vec2(0.5));
    // Soft radial gradient for puffy smoke
    float alpha = (1.0 - smoothstep(0.1, 0.5, dist)) * opacity;
    // Core is slightly brighter/thicker
    float core = (1.0 - smoothstep(0.0, 0.3, dist)) * 0.3;
    vec3 finalColor = color + vec3(core);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const scorchVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const scorchFragmentShader = `
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    float dist = length(vUv - vec2(0.5));
    float alpha = (1.0 - smoothstep(0.3, 0.5, dist)) * opacity;
    gl_FragColor = vec4(0.05, 0.05, 0.05, alpha);
  }
`;

export const FX_PROFILES = {
  player: {
    explosionScale: 2.0,
    smokeDensity: 1.0,
    smokeOpacity: 0.6,
    smokeLife: 3.0,
    brightness: 2.5,
    shake: 1.0,
    color: 0xffaa55, // Orange/Yellow
    debrisCount: 12,
    muzzleSize: 2.5,
    muzzleBrightness: 3.0
  },
  enemy: {
    explosionScale: 1.2,
    smokeDensity: 0.3,
    smokeOpacity: 0.2,
    smokeLife: 1.2,
    brightness: 1.2,
    shake: 0.0, // No shake for enemy fire/impacts
    color: 0xaaaaaa, // Gray/Dull
    debrisCount: 4,
    muzzleSize: 1.2,
    muzzleBrightness: 1.5
  }
};

export class FXSystem {
  scene: THREE.Scene;
  world: CANNON.World;
  camera: THREE.PerspectiveCamera;

  // Pools and lists
  fireballs: { mesh: THREE.Mesh, material: THREE.ShaderMaterial, life: number, maxLife: number }[] = [];
  shockwaves: { mesh: THREE.Mesh, material: THREE.ShaderMaterial, life: number, maxLife: number }[] = [];
  smokeParticles: { mesh: THREE.Mesh, material: THREE.ShaderMaterial, velocity: THREE.Vector3, life: number, maxLife: number, scaleSpeed: number, rotationSpeed: number }[] = [];
  sparks: { mesh: THREE.Mesh, velocity: THREE.Vector3, life: number, maxLife: number }[] = [];
  debris: { mesh: THREE.Mesh, body: CANNON.Body, life: number }[] = [];
  flashes: { light: THREE.PointLight, life: number, maxLife: number }[] = [];
  muzzleMeshes: { mesh: THREE.Mesh, life: number, maxLife: number }[] = [];
  decals: { mesh: THREE.Mesh, life: number }[] = [];
  
  cameraShake: number = 0;
  timeScale: number = 1.0;
  hitPauseTimer: number = 0;

  constructor(scene: THREE.Scene, world: CANNON.World, camera: THREE.PerspectiveCamera) {
    this.scene = scene;
    this.world = world;
    this.camera = camera;
  }

  triggerHitPause(duration: number = 0.05) {
    this.hitPauseTimer = duration;
    this.timeScale = 0.05; // Almost freeze
  }

  updateTimers(unscaledDelta: number) {
    if (this.hitPauseTimer > 0) {
      this.hitPauseTimer -= unscaledDelta;
      if (this.hitPauseTimer <= 0) {
        this.timeScale = 1.0;
      }
    }
  }

  onTankFire(barrelTip: THREE.Vector3, direction: THREE.Vector3, barrel: THREE.Group, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];

    // 0 ms Muzzle flash
    this.playMuzzleFlash(barrelTip, direction, source);
    
    // 10 ms Shockwave ring
    setTimeout(() => this.playShockwave(barrelTip, direction, 0.5 * profile.explosionScale, 2.0 * profile.explosionScale), 10);
    
    // 20 ms Smoke burst
    setTimeout(() => this.playSmokeBurst(barrelTip, direction, source), 20);
    
    // 40 ms Screen shake (distance based)
    if (source === 'player') {
      const distToCam = barrelTip.distanceTo(this.camera.position);
      const shakeIntensity = Math.max(0, (0.5 * profile.shake) - (distToCam / 100));
      if (shakeIntensity > 0) {
        setTimeout(() => this.shakeCamera(shakeIntensity), 40);
      }
    }
  }

  onShellImpact(position: THREE.Vector3, normal: THREE.Vector3, isHeavy: boolean = true, materialType: string = 'ground', source: 'player' | 'enemy' = 'player') {
    const distToCam = position.distanceTo(this.camera.position);
    const profile = FX_PROFILES[source];

    if (isHeavy && source === 'player') {
      this.triggerHitPause(0.05); // 0.05s freeze on impact
      
      const shakeIntensity = Math.max(0, profile.shake - (distToCam / 80));
      if (shakeIntensity > 0) {
        // Sound delay (distance-based)
        const delay = distToCam * 2; 
        setTimeout(() => this.shakeCamera(shakeIntensity), delay);
      }
    }

    // 0 ms Scorch mark (only on ground/concrete)
    if (materialType === 'ground' || materialType === 'concrete') {
      this.spawnScorchMark(position, normal, profile.explosionScale);
    }

    // Phase 1: Core blast (fast)
    const flashColor = materialType === 'metal' ? (source === 'player' ? 0xffddaa : 0xdddddd) : profile.color;
    this.playFlash(position, flashColor, profile.brightness);
    setTimeout(() => this.playFireball(position, profile.explosionScale), 10);

    // Phase 2 & 3: Surface-aware FX
    if (materialType === 'metal') {
      setTimeout(() => this.spawnSparks(position, normal, source), 20);
      setTimeout(() => this.spawnSmoke(position, 0.5 * profile.smokeDensity, profile.color, source), 100); // Less smoke
    } else if (materialType === 'concrete') {
      setTimeout(() => this.spawnDebris(position, normal, 0x888888, source), 40); // Gray chunks
      setTimeout(() => this.spawnSmoke(position, 1.0 * profile.smokeDensity, profile.color, source), 100); // Heavy smoke
    } else { // ground
      setTimeout(() => this.spawnDebris(position, normal, 0x5c4033, source), 40); // Dirt chunks
      setTimeout(() => this.spawnSmoke(position, 0.8 * profile.smokeDensity, profile.color, source), 100); // Dust
    }
    
    // 150 ms Dust ring expand
    setTimeout(() => this.playShockwave(position, new THREE.Vector3(0, 1, 0), 1.0 * profile.explosionScale, 8.0 * profile.explosionScale), 150);
  }

  spawnSparks(position: THREE.Vector3, normal: THREE.Vector3, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];
    const geo = new THREE.BoxGeometry(0.05, 1.0 * profile.explosionScale, 0.05); // Longer for motion blur
    const mat = new THREE.MeshBasicMaterial({ 
      color: source === 'player' ? 0xffdd55 : 0xdddddd, 
      transparent: true, 
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    const count = source === 'player' ? 30 : 10;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(position);
      
      const vel = normal.clone().multiplyScalar(20 + Math.random() * 20);
      vel.x += (Math.random() - 0.5) * 20;
      vel.y += Math.random() * 20;
      vel.z += (Math.random() - 0.5) * 20;
      
      this.scene.add(mesh);
      this.sparks.push({ 
        mesh, 
        velocity: vel, 
        life: 0.2 + Math.random() * 0.6, 
        maxLife: 0.8
      });
    }
  }

  playMuzzleFlash(position: THREE.Vector3, direction: THREE.Vector3, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];
    const lightColor = source === 'player' ? 0xffaa00 : 0xff5555;

    const light = new THREE.PointLight(lightColor, 30 * profile.muzzleBrightness, 20 * profile.muzzleSize);
    light.position.copy(position);
    this.scene.add(light);
    this.flashes.push({ light, life: 0.1, maxLife: 0.1 });

    // Core bright flash
    const coreGeo = new THREE.SphereGeometry(0.8 * profile.muzzleSize, 8, 8);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.copy(position);
    this.scene.add(coreMesh);
    this.muzzleMeshes.push({ mesh: coreMesh, life: 0.05, maxLife: 0.05 });

    // Directional cone
    const geo = new THREE.ConeGeometry(1.0 * profile.muzzleSize, 3.5 * profile.muzzleSize, 8);
    geo.translate(0, 1.75 * profile.muzzleSize, 0); // Move origin to base
    geo.rotateX(Math.PI / 2); // Point forward
    const mat = new THREE.MeshBasicMaterial({ 
      color: lightColor, 
      transparent: true, 
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    
    // Orient to direction
    if (direction.lengthSq() > 0.1) {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
    }
    
    this.scene.add(mesh);
    this.muzzleMeshes.push({ mesh, life: 0.08, maxLife: 0.08 });
    
    // Side star flashes
    for(let i=0; i<4; i++) {
        const sideGeo = new THREE.ConeGeometry(0.3 * profile.muzzleSize, 1.5 * profile.muzzleSize, 4);
        sideGeo.translate(0, 0.75 * profile.muzzleSize, 0);
        const sideMesh = new THREE.Mesh(sideGeo, mat.clone());
        sideMesh.position.copy(position);
        
        const sideDir = new THREE.Vector3(1, 0, 0);
        sideDir.applyAxisAngle(new THREE.Vector3(0, 0, 1), (i / 4) * Math.PI * 2);
        
        // Rotate sideDir to match main direction
        if (direction.lengthSq() > 0.1) {
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
            sideDir.applyQuaternion(q);
        }
        
        sideMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sideDir);
        this.scene.add(sideMesh);
        this.muzzleMeshes.push({ mesh: sideMesh, life: 0.06, maxLife: 0.06 });
    }
  }

  playFlash(position: THREE.Vector3, colorHex: number = 0xffaa55, brightness: number = 1.0) {
    const light = new THREE.PointLight(colorHex, 100 * brightness, 50 * brightness);
    light.position.copy(position);
    this.scene.add(light);
    this.flashes.push({ light, life: 0.2, maxLife: 0.2 });
  }

  playShockwave(position: THREE.Vector3, direction: THREE.Vector3, duration: number, maxSize: number) {
    const geo = new THREE.PlaneGeometry(maxSize, maxSize);
    const mat = new THREE.ShaderMaterial({
      vertexShader: shockwaveVertexShader,
      fragmentShader: shockwaveFragmentShader,
      uniforms: {
        time: { value: 0 },
        radius: { value: 0 },
        width: { value: 0.1 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    
    // Orient shockwave
    if (direction.lengthSq() > 0.1) {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
    } else {
      mesh.rotation.x = -Math.PI / 2;
    }
    
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, material: mat, life: duration, maxLife: duration });
  }

  playSmokeBurst(position: THREE.Vector3, direction: THREE.Vector3, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];
    const geo = new THREE.PlaneGeometry(1 * profile.muzzleSize, 1 * profile.muzzleSize);
    const mat = new THREE.ShaderMaterial({
      vertexShader: smokeVertexShader,
      fragmentShader: smokeFragmentShader,
      uniforms: {
        opacity: { value: 0.8 * profile.smokeOpacity },
        color: { value: new THREE.Color(0x666666) }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    
    const count = source === 'player' ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(position);
      
      const spread = 0.5;
      const vel = direction.clone().multiplyScalar(5 + Math.random() * 5);
      vel.x += (Math.random() - 0.5) * spread;
      vel.y += (Math.random() - 0.5) * spread;
      vel.z += (Math.random() - 0.5) * spread;
      
      this.scene.add(mesh);
      this.smokeParticles.push({ 
        mesh, 
        material: mesh.material as THREE.ShaderMaterial,
        velocity: vel, 
        life: (0.5 + Math.random() * 0.5) * (profile.smokeLife / 3.0), 
        maxLife: 1.0 * (profile.smokeLife / 3.0),
        scaleSpeed: 2.0 + Math.random() * 2.0,
        rotationSpeed: (Math.random() - 0.5) * 5.0
      });
    }
  }

  playFireball(position: THREE.Vector3, scale: number = 1.0) {
    const geo = new THREE.PlaneGeometry(4 * scale, 4 * scale);
    const mat = new THREE.ShaderMaterial({
      vertexShader: fireballVertexShader,
      fragmentShader: fireballFragmentShader,
      uniforms: {
        time: { value: 0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    this.scene.add(mesh);
    
    this.fireballs.push({ mesh, material: mat, life: 0.8, maxLife: 0.8 });
  }

  spawnSmoke(position: THREE.Vector3, amountMultiplier: number = 1.0, baseColorHex: number = 0x222222, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];
    const geo = new THREE.PlaneGeometry(3 * profile.explosionScale, 3 * profile.explosionScale);
    const mat = new THREE.ShaderMaterial({
      vertexShader: smokeVertexShader,
      fragmentShader: smokeFragmentShader,
      uniforms: {
        opacity: { value: profile.smokeOpacity },
        color: { value: new THREE.Color(baseColorHex) }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    
    const count = Math.floor(15 * amountMultiplier * profile.smokeDensity);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(position);
      
      // Spherical distribution
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = Math.random() * 2;
      
      mesh.position.x += r * Math.sin(phi) * Math.cos(theta);
      mesh.position.y += r * Math.sin(phi) * Math.sin(theta);
      mesh.position.z += r * Math.cos(phi);
      
      const vel = new THREE.Vector3(
        mesh.position.x - position.x,
        (mesh.position.y - position.y) + 2.0, // Upward bias
        mesh.position.z - position.z
      ).multiplyScalar(2.0 + Math.random() * 2.0);
      
      // Mix of dark and light smoke
      const baseColor = new THREE.Color(baseColorHex);
      const colorVal = 0.5 + Math.random() * 0.5;
      (mesh.material as THREE.ShaderMaterial).uniforms.color.value = baseColor.multiplyScalar(colorVal);
      
      this.scene.add(mesh);
      this.smokeParticles.push({ 
        mesh, 
        material: mesh.material as THREE.ShaderMaterial,
        velocity: vel, 
        life: (2.0 + Math.random() * 2.0) * (profile.smokeLife / 3.0), 
        maxLife: 4.0 * (profile.smokeLife / 3.0),
        scaleSpeed: 1.5 + Math.random() * 2.0,
        rotationSpeed: (Math.random() - 0.5) * 2.0
      });
    }
  }

  spawnSmallSmoke(position: THREE.Vector3) {
    const geo = new THREE.PlaneGeometry(0.8, 0.8);
    const mat = new THREE.ShaderMaterial({
      vertexShader: smokeVertexShader,
      fragmentShader: smokeFragmentShader,
      uniforms: {
        opacity: { value: 0.5 },
        color: { value: new THREE.Color(0x444444) }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    mesh.position.x += (Math.random() - 0.5) * 0.2;
    mesh.position.y += (Math.random() - 0.5) * 0.2;
    mesh.position.z += (Math.random() - 0.5) * 0.2;
    
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 0.5,
      Math.random() * 1.0,
      (Math.random() - 0.5) * 0.5
    );
    
    this.scene.add(mesh);
    this.smokeParticles.push({ 
      mesh, 
      material: mat,
      velocity: vel, 
      life: 0.5 + Math.random() * 0.5, 
      maxLife: 1.0,
      scaleSpeed: 0.5 + Math.random() * 1.0,
      rotationSpeed: (Math.random() - 0.5) * 2.0
    });
  }

  spawnDebris(position: THREE.Vector3, normal: THREE.Vector3, colorHex: number = 0x222222, source: 'player' | 'enemy' = 'player') {
    const profile = FX_PROFILES[source];
    const geo = new THREE.BoxGeometry(0.3 * profile.explosionScale, 0.3 * profile.explosionScale, 0.3 * profile.explosionScale);
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 1.0 });
    
    for (let i = 0; i < profile.debrisCount; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(position);
      mesh.castShadow = true;
      this.scene.add(mesh);
      
      const shape = new CANNON.Box(new CANNON.Vec3(0.15, 0.15, 0.15));
      const body = new CANNON.Body({
        mass: 5,
        shape: shape,
        position: new CANNON.Vec3(position.x, position.y, position.z)
      });
      
      const vel = normal.clone().multiplyScalar(15 + Math.random() * 15);
      vel.x += (Math.random() - 0.5) * 20;
      vel.y += Math.random() * 20;
      vel.z += (Math.random() - 0.5) * 20;
      
      body.velocity.set(vel.x, vel.y, vel.z);
      body.angularVelocity.set(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20
      );
      
      this.world.addBody(body);
      this.debris.push({ mesh, body, life: 3.0 + Math.random() * 2.0 });
    }
  }

  spawnScorchMark(position: THREE.Vector3, normal: THREE.Vector3) {
    const geo = new THREE.PlaneGeometry(3, 3);
    const mat = new THREE.ShaderMaterial({
      vertexShader: scorchVertexShader,
      fragmentShader: scorchFragmentShader,
      uniforms: {
        opacity: { value: 0.8 }
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const mesh = new THREE.Mesh(geo, mat);
    
    // Place slightly above ground to avoid z-fighting
    mesh.position.copy(position).add(normal.clone().multiplyScalar(0.05));
    
    // Orient to normal
    const up = new THREE.Vector3(0, 0, 1);
    mesh.quaternion.setFromUnitVectors(up, normal);
    
    // Random rotation around normal
    mesh.rotateZ(Math.random() * Math.PI * 2);
    
    this.scene.add(mesh);
    this.decals.push({ mesh, life: 10.0 });
  }

  shakeCamera(intensity: number) {
    this.cameraShake = Math.max(this.cameraShake, intensity);
  }

  update(delta: number, time: number) {
    // Camera shake
    if (this.cameraShake > 0) {
      // Smooth shake using sine waves (pseudo-noise)
      const shakeX = Math.sin(time * 50) * Math.cos(time * 30) * this.cameraShake;
      const shakeY = Math.cos(time * 45) * Math.sin(time * 35) * this.cameraShake;
      
      this.camera.position.x += shakeX;
      this.camera.position.y += shakeY;
      
      this.cameraShake -= delta * 2;
      if (this.cameraShake < 0) this.cameraShake = 0;
    }

    // Flashes (exponential decay)
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= delta;
      
      // Exponential decay for light
      const progress = f.life / f.maxLife;
      f.light.intensity = Math.pow(progress, 3) * 50;
      
      if (f.life <= 0) {
        this.scene.remove(f.light);
        this.flashes.splice(i, 1);
      }
    }

    // Muzzle Meshes
    for (let i = this.muzzleMeshes.length - 1; i >= 0; i--) {
      const m = this.muzzleMeshes[i];
      m.life -= delta;
      
      const progress = m.life / m.maxLife;
      m.mesh.scale.set(1 + (1 - progress) * 2, 1 + (1 - progress) * 4, 1 + (1 - progress) * 2);
      (m.mesh.material as THREE.Material).opacity = progress;
      
      if (m.life <= 0) {
        this.scene.remove(m.mesh);
        (m.mesh.material as THREE.Material).dispose();
        m.mesh.geometry.dispose();
        this.muzzleMeshes.splice(i, 1);
      }
    }

    // Fireballs
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      f.life -= delta;
      f.material.uniforms.time.value = time;
      
      // Billboard to camera
      f.mesh.quaternion.copy(this.camera.quaternion);
      
      // Scale up fast then slow (ease-out)
      const progress = 1.0 - (f.life / f.maxLife);
      const easeOut = 1.0 - Math.pow(1.0 - progress, 3);
      const scale = 1.0 + easeOut * 3.0;
      f.mesh.scale.setScalar(scale);
      
      // Fade out
      f.material.opacity = Math.max(0, f.life / f.maxLife);
      
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.material.dispose();
        f.mesh.geometry.dispose();
        this.fireballs.splice(i, 1);
      }
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= delta;
      
      const progress = 1.0 - (s.life / s.maxLife);
      // Ease out for shockwave expansion
      const easeOut = 1.0 - Math.pow(1.0 - progress, 3);
      s.material.uniforms.radius.value = easeOut;
      
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.material.dispose();
        s.mesh.geometry.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= delta;
      
      s.mesh.position.addScaledVector(s.velocity, delta);
      s.velocity.y -= 30 * delta; // Gravity
      s.velocity.multiplyScalar(0.95); // Air resistance
      
      // Orient along velocity
      const speed = s.velocity.length();
      if (speed > 0.1) {
        s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.velocity.clone().normalize());
        s.mesh.scale.set(1, Math.max(0.2, speed * 0.05), 1); // Stretch based on speed
      }
      
      // Fade
      const progress = s.life / s.maxLife;
      (s.mesh.material as THREE.Material).opacity = progress;
      
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        s.mesh.geometry.dispose();
        this.sparks.splice(i, 1);
      }
    }

    // Smoke particles
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life -= delta;
      
      p.mesh.position.addScaledVector(p.velocity, delta);
      p.velocity.multiplyScalar(0.95); // Drag
      
      // Billboard with rotation
      p.mesh.quaternion.copy(this.camera.quaternion);
      p.mesh.rotateZ(p.rotationSpeed * (p.maxLife - p.life));
      
      // Scale
      const progress = 1.0 - (p.life / p.maxLife);
      const scale = 1.0 + progress * p.scaleSpeed;
      p.mesh.scale.setScalar(scale);
      
      // Fade
      p.material.uniforms.opacity.value = Math.max(0, (p.life / p.maxLife) * 0.8);
      
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.material.dispose();
        p.mesh.geometry.dispose();
        this.smokeParticles.splice(i, 1);
      }
    }

    // Debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= delta;
      
      d.mesh.position.copy(d.body.position as unknown as THREE.Vector3);
      d.mesh.quaternion.copy(d.body.quaternion as unknown as THREE.Quaternion);
      
      // Spawn smoke trails
      if (Math.random() < 15 * delta) {
        this.spawnSmallSmoke(d.mesh.position);
      }
      
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.world.removeBody(d.body);
        (d.mesh.material as THREE.Material).dispose();
        d.mesh.geometry.dispose();
        this.debris.splice(i, 1);
      }
    }

    // Decals
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= delta;
      
      if (d.life < 2.0) {
        if (d.mesh.material instanceof THREE.ShaderMaterial) {
          d.mesh.material.uniforms.opacity.value = (d.life / 2.0) * 0.8;
        } else {
          (d.mesh.material as THREE.Material).opacity = (d.life / 2.0) * 0.8;
        }
      }
      
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        d.mesh.geometry.dispose();
        this.decals.splice(i, 1);
      }
    }
  }
}
