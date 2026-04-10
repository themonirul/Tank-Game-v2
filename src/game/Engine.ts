import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';

export class Engine {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private controls: OrbitControls;
    private animationFrameId: number = 0;
    private vehicles: THREE.Group[] = [];

    constructor(container: HTMLDivElement) {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB);
        this.scene.fog = new THREE.FogExp2(0x87CEEB, 0.008);

        this.camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
        this.camera.position.set(40, 30, 40);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.1;
        this.controls.target.set(0, 0, 0);

        this.initLighting();
        this.initEnvironment();

        window.addEventListener('resize', this.onWindowResize);
        this.animate();
    }

    private initLighting() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
        dirLight.position.set(50, 100, 30);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 0.5;
        dirLight.shadow.camera.far = 200;
        const d = 100;
        dirLight.shadow.camera.left = -d;
        dirLight.shadow.camera.right = d;
        dirLight.shadow.camera.top = d;
        dirLight.shadow.camera.bottom = -d;
        dirLight.shadow.bias = -0.0005;
        this.scene.add(dirLight);
    }

    private createGroundTexture(): THREE.CanvasTexture {
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 2048;
        const ctx = canvas.getContext('2d')!;
        
        ctx.fillStyle = '#d29a6a';
        ctx.fillRect(0, 0, 2048, 2048);
        
        ctx.strokeStyle = '#b87c4c';
        ctx.lineWidth = 2;
        for(let i=0; i<8000; i++) {
            ctx.beginPath();
            const x = Math.random() * 2048;
            const y = Math.random() * 2048;
            ctx.moveTo(x, y);
            let currX = x;
            let currY = y;
            for(let j=0; j<4; j++) {
                currX += (Math.random() - 0.5) * 20;
                currY += (Math.random() - 0.5) * 20;
                ctx.lineTo(currX, currY);
            }
            ctx.stroke();
        }

        const gradient = ctx.createRadialGradient(1024, 500, 100, 1024, 500, 800);
        gradient.addColorStop(0, '#2ecc71');
        gradient.addColorStop(0.6, '#27ae60');
        gradient.addColorStop(1, 'rgba(46, 204, 113, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 2048, 2048);

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(4, 4);
        return texture;
    }

    private createPineTree(colorHex: number): THREE.Group {
        const group = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, flatShading: true });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 2, 6), trunkMat);
        trunk.position.y = 1;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        group.add(trunk);

        const leavesMat = new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true });
        const createCone = (radius: number, height: number, y: number) => {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), leavesMat);
            cone.position.y = y;
            cone.castShadow = true;
            cone.receiveShadow = true;
            group.add(cone);
        };
        createCone(2.5, 4, 3);
        createCone(2.0, 3.5, 5);
        createCone(1.5, 3, 7);
        createCone(1.0, 2, 8.5);

        group.rotation.y = Math.random() * Math.PI;
        const scale = 0.5 + Math.random() * 0.5;
        group.scale.set(scale, scale, scale);
        return group;
    }

    private createPalmTree(): THREE.Group {
        const group = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, flatShading: true });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 6, 6), trunkMat);
        trunk.position.y = 3;
        trunk.rotation.z = (Math.random() - 0.5) * 0.3;
        trunk.rotation.x = (Math.random() - 0.5) * 0.3;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        group.add(trunk);

        const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71, flatShading: true, side: THREE.DoubleSide });
        for (let i = 0; i < 6; i++) {
            const leafGeo = new THREE.PlaneGeometry(1, 4, 1, 4);
            const pos = leafGeo.attributes.position;
            for (let j = 0; j < pos.count; j++) {
                const y = pos.getY(j);
                if (y > 0) pos.setZ(j, -y * y * 0.15);
            }
            leafGeo.computeVertexNormals();
            const leaf = new THREE.Mesh(leafGeo, leavesMat);
            leaf.position.copy(trunk.position);
            leaf.position.y += 2.8;
            leaf.rotation.y = (i / 6) * Math.PI * 2;
            leaf.rotation.x = Math.PI / 3;
            leaf.castShadow = true;
            group.add(leaf);
        }
        const scale = 0.6 + Math.random() * 0.4;
        group.scale.set(scale, scale, scale);
        return group;
    }

    private createRock(): THREE.Mesh {
        const geo = new THREE.DodecahedronGeometry(2, 0);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            pos.setX(i, pos.getX(i) + (Math.random() - 0.5) * 0.5);
            pos.setY(i, pos.getY(i) + (Math.random() - 0.5) * 0.5);
            pos.setZ(i, pos.getZ(i) + (Math.random() - 0.5) * 0.5);
        }
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, flatShading: true, roughness: 0.8 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.scale.set(1 + Math.random(), 0.5 + Math.random(), 1 + Math.random());
        return mesh;
    }

    private createVehicle(): THREE.Group {
        const group = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5320, flatShading: true });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, flatShading: true });

        const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), bodyMat);
        body.position.y = 1;
        body.castShadow = true;
        group.add(body);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 2), bodyMat);
        cabin.position.set(0, 2, -0.5);
        cabin.castShadow = true;
        group.add(cabin);

        const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.4, 8);
        wheelGeo.rotateZ(Math.PI / 2);
        const wPos = [[-1.2, 0.6, 1.2], [1.2, 0.6, 1.2], [-1.2, 0.6, -1.2], [1.2, 0.6, -1.2]];
        wPos.forEach(p => {
            const w = new THREE.Mesh(wheelGeo, darkMat);
            w.position.set(p[0], p[1], p[2]);
            w.castShadow = true;
            group.add(w);
        });

        return group;
    }

    private initEnvironment() {
        const groundGeo = new THREE.PlaneGeometry(300, 300, 128, 128);
        const pos = groundGeo.attributes.position;
        for(let i=0; i<pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = Math.sin(x * 0.05) * Math.cos(y * 0.05) * 2 + Math.sin(x * 0.01) * 5;
            pos.setZ(i, z);
        }
        groundGeo.computeVertexNormals();

        const groundMat = new THREE.MeshStandardMaterial({ 
            map: this.createGroundTexture(),
            roughness: 1.0,
            metalness: 0.0,
            flatShading: true
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        for(let i=0; i<60; i++) {
            const isRed = Math.random() > 0.8;
            const tree = this.createPineTree(isRed ? 0xe74c3c : 0x1e824c);
            const x = (Math.random() - 0.5) * 250;
            const z = (Math.random() - 0.5) * 250;
            tree.position.set(x, this.getGroundHeight(x, z), z);
            this.scene.add(tree);
        }

        for(let i=0; i<40; i++) {
            const tree = this.createPalmTree();
            const x = (Math.random() - 0.5) * 250;
            const z = (Math.random() - 0.5) * 250;
            tree.position.set(x, this.getGroundHeight(x, z), z);
            this.scene.add(tree);
        }

        for(let i=0; i<20; i++) {
            const rock = this.createRock();
            const x = (Math.random() - 0.5) * 250;
            const z = (Math.random() - 0.5) * 250;
            rock.position.set(x, this.getGroundHeight(x, z) + 0.5, z);
            this.scene.add(rock);
        }

        for(let i=0; i<5; i++) {
            const v = this.createVehicle();
            const x = (Math.random() - 0.5) * 100;
            const z = (Math.random() - 0.5) * 100;
            v.position.set(x, this.getGroundHeight(x, z), z);
            v.rotation.y = Math.random() * Math.PI * 2;
            this.scene.add(v);
            this.vehicles.push(v);

            gsap.to(v.position, {
                y: v.position.y + 0.5,
                duration: 1 + Math.random(),
                yoyo: true,
                repeat: -1,
                ease: "sine.inOut"
            });
        }
    }

    private getGroundHeight(x: number, z: number): number {
        return Math.sin(x * 0.05) * Math.cos(z * 0.05) * 2 + Math.sin(x * 0.01) * 5;
    }

    private onWindowResize = () => {
        const container = this.renderer.domElement.parentElement;
        if (container) {
            this.camera.aspect = container.clientWidth / container.clientHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(container.clientWidth, container.clientHeight);
        }
    };

    private animate = () => {
        this.animationFrameId = requestAnimationFrame(this.animate);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    };

    public dispose() {
        cancelAnimationFrame(this.animationFrameId);
        window.removeEventListener('resize', this.onWindowResize);
        this.renderer.dispose();
    }
}
