import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { MODULES } from "../game/constants";
import { isNight, sunFactor } from "../game/simulation";
import type { GameState, ModuleId } from "../game/types";

const PLOT_POSITIONS: Record<ModuleId, THREE.Vector3> = {
  frame: new THREE.Vector3(0, 0, 0),
  solarRoof: new THREE.Vector3(0, 0, 0),
  cistern: new THREE.Vector3(0, 0, 4.2),
  verticalGarden: new THREE.Vector3(-4.2, 0, 0.4),
  compostBay: new THREE.Vector3(4.2, 0, 0.4),
  greenhouse: new THREE.Vector3(0, 0, -4.4),
};

export class CottageWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  private readonly sun = new THREE.DirectionalLight(0xfff1c9, 2.2);
  private readonly hemi = new THREE.HemisphereLight(0xbde0fe, 0x3d5a40, 0.7);
  private readonly moon = new THREE.DirectionalLight(0x9bb7ff, 0.15);
  private readonly sky: THREE.Mesh;
  private readonly rain: THREE.Points;
  private readonly moduleGroups = new Map<ModuleId, THREE.Group>();
  private readonly plotMarkers = new Map<ModuleId, THREE.Mesh>();
  private readonly neighbor = new THREE.Group();
  private readonly mira = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly skyUniforms = {
    topColor: { value: new THREE.Color("#79b8d1") },
    bottomColor: { value: new THREE.Color("#f3e9c6") },
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onPlotClick: (moduleId: ModuleId) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.xr.enabled = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(9.5, 7.2, 11.5);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.1, 0);
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 22;

    this.sky = this.createSky();
    this.rain = this.createRain();
    this.scene.add(this.sky, this.hemi, this.sun, this.moon, this.rain);
    this.scene.fog = new THREE.Fog(0xcfe8c9, 18, 48);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.position.set(8, 12, 4);
    this.moon.position.set(-6, 8, -4);

    this.buildLandscape();
    this.buildPlots();
    this.buildCharacters();

    void navigator.xr?.isSessionSupported("immersive-vr").then((supported) => {
      if (!supported) return;
      const vrButton = VRButton.createButton(this.renderer);
      vrButton.id = "vr-button";
      document.body.appendChild(vrButton);
    });

    window.addEventListener("resize", () => this.resize());
    window.visualViewport?.addEventListener("resize", () => this.resize());
    canvas.addEventListener("pointerdown", (event) => this.handlePointer(event));
    this.renderer.setAnimationLoop(() => this.render());
  }

  sync(state: GameState): void {
    for (const [id, group] of this.moduleGroups) {
      group.visible = state.built[id] || (id === "solarRoof" && state.built.frame && state.built.solarRoof);
      if (id === "solarRoof") group.visible = state.built.solarRoof;
    }
    this.moduleGroups.get("frame")!.visible = state.built.frame;

    for (const [id, marker] of this.plotMarkers) {
      const show =
        !state.built[id] &&
        MODULES[id].requires.every((required) => state.built[required]) &&
        id !== "solarRoof";
      marker.visible = show || (id === "frame" && !state.built.frame);
      if (id === "solarRoof") marker.visible = state.built.frame && !state.built.solarRoof;
    }

    this.neighbor.visible = Boolean(state.neighborVisit);
    this.rain.visible = state.weather === "rain";
    this.updateLighting(state);
  }

  private render(): void {
    this.controls.enabled = !this.renderer.xr.isPresenting;
    this.controls.update();
    if (this.rain.visible) this.animateRain();
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
  }

  private updateLighting(state: GameState): void {
    const sun = sunFactor(state.hour);
    const night = isNight(state.hour);
    const weatherDim = state.weather === "sunny" ? 1 : state.weather === "cloudy" ? 0.72 : 0.5;
    this.sun.intensity = night ? 0.05 : 0.4 + sun * 2.1 * weatherDim;
    this.hemi.intensity = night ? 0.38 : 0.45 + sun * 0.4;
    this.moon.intensity = night ? 0.7 : 0.05;

    const angle = ((state.hour - 6) / 12) * Math.PI;
    this.sun.position.set(Math.cos(angle) * 12, Math.max(1.2, Math.sin(angle) * 12), 4);

    const top = new THREE.Color(night ? "#071422" : state.weather === "rain" ? "#6d8794" : "#79b8d1");
    const bottom = new THREE.Color(night ? "#13261c" : state.weather === "rain" ? "#c5d1c0" : "#f3e9c6");
    this.skyUniforms.topColor.value.copy(top);
    this.skyUniforms.bottomColor.value.copy(bottom);
    this.scene.fog?.color.copy(bottom);
    this.renderer.setClearColor(bottom);
  }

  private handlePointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const markers = [...this.plotMarkers.values()].filter((marker) => marker.visible);
    const hits = this.raycaster.intersectObjects(markers, false);
    const moduleId = hits[0]?.object.userData.moduleId as ModuleId | undefined;
    if (moduleId) this.onPlotClick(moduleId);
  }

  private createSky(): THREE.Mesh {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = clamp(normalize(vWorldPosition).y, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0);
        }
      `,
    });
    return new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), material);
  }

  private createRain(): THREE.Points {
    const count = 700;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.06, transparent: true, opacity: 0.7 });
    const points = new THREE.Points(geometry, material);
    points.visible = false;
    return points;
  }

  private animateRain(): void {
    const positions = this.rain.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) {
      let y = positions.getY(i) - 0.18;
      if (y < 0) y = 14;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
  }

  private buildLandscape(): void {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(26, 48),
      new THREE.MeshStandardMaterial({ color: 0x52796f, roughness: 0.95 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const path = new THREE.Mesh(
      new THREE.RingGeometry(5.4, 6.3, 40),
      new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 1 }),
    );
    path.rotation.x = -Math.PI / 2;
    path.position.y = 0.01;
    this.scene.add(path);

    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 10 + (i % 3);
      this.scene.add(this.createTree(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.9 + (i % 4) * 0.12));
    }

    for (let i = 0; i < 7; i += 1) {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(3.4 + (i % 3), 12, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x40916c : 0x2d6a4f, roughness: 1 }),
      );
      const angle = (i / 7) * Math.PI * 2 + 0.4;
      hill.position.set(Math.cos(angle) * 20, -1.4, Math.sin(angle) * 20);
      hill.scale.y = 0.45;
      this.scene.add(hill);
    }
  }

  private createTree(x: number, z: number, scale: number): THREE.Group {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37 }),
    );
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 1.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f }),
    );
    crown.position.y = 1.7;
    crown.castShadow = true;
    tree.add(trunk, crown);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    return tree;
  }

  private buildPlots(): void {
    this.moduleGroups.set("frame", this.createCottage());
    this.moduleGroups.set("solarRoof", this.createSolarRoof());
    this.moduleGroups.set("cistern", this.createCistern());
    this.moduleGroups.set("verticalGarden", this.createGarden());
    this.moduleGroups.set("compostBay", this.createCompost());
    this.moduleGroups.set("greenhouse", this.createGreenhouse());

    for (const [id, group] of this.moduleGroups) {
      group.visible = false;
      this.scene.add(group);
      const marker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20),
        new THREE.MeshStandardMaterial({
          color: 0xf4d35e,
          emissive: 0x8a6d1b,
          transparent: true,
          opacity: 0.85,
        }),
      );
      const pos = PLOT_POSITIONS[id];
      marker.position.set(pos.x, 0.06, pos.z + (id === "solarRoof" ? 0 : 0));
      if (id === "solarRoof") marker.position.set(1.8, 0.06, 1.8);
      marker.userData.moduleId = id;
      this.plotMarkers.set(id, marker);
      this.scene.add(marker);
    }
  }

  private createCottage(): THREE.Group {
    const group = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.1, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xd8c3a5, roughness: 0.8 }),
    );
    walls.position.y = 1.05;
    walls.castShadow = true;
    walls.receiveShadow = true;
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x9c6644 });
    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 2.9), roofMat);
    roofLeft.position.set(-0.78, 2.55, 0);
    roofLeft.rotation.z = 0.55;
    roofLeft.castShadow = true;
    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 2.9), roofMat);
    roofRight.position.set(0.78, 2.55, 0);
    roofRight.rotation.z = -0.55;
    roofRight.castShadow = true;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 1.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37 }),
    );
    door.position.set(0, 0.55, 1.32);
    const windowLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf4d35e, emissive: 0x8a6d1b, emissiveIntensity: 0.35 }),
    );
    windowLight.position.set(0.9, 1.25, 1.32);
    group.add(walls, roofLeft, roofRight, door, windowLight);
    return group;
  }

  private createSolarRoof(): THREE.Group {
    const group = new THREE.Group();
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1b4f8a,
      metalness: 0.55,
      roughness: 0.22,
      emissive: 0x12355c,
      emissiveIntensity: 0.35,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.3, roughness: 0.4 });
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i += 1) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.92), frameMat);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.82), panelMat);
        const x = side * 0.82;
        const y = 2.72;
        frame.position.set(x, y, i * 0.9);
        panel.position.set(x, y + 0.03, i * 0.9);
        frame.rotation.z = side * -0.55;
        panel.rotation.z = side * -0.55;
        frame.castShadow = true;
        panel.castShadow = true;
        group.add(frame, panel);
      }
    }
    return group;
  }

  private createCistern(): THREE.Group {
    const group = new THREE.Group();
    group.position.copy(PLOT_POSITIONS.cistern);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.95, 1.6, 18),
      new THREE.MeshStandardMaterial({ color: 0x8d99ae, metalness: 0.2, roughness: 0.4 }),
    );
    tank.position.y = 0.8;
    tank.castShadow = true;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.12, 18),
      new THREE.MeshStandardMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.8 }),
    );
    water.position.y = 1.45;
    group.add(tank, water);
    return group;
  }

  private createGarden(): THREE.Group {
    const group = new THREE.Group();
    group.position.copy(PLOT_POSITIONS.verticalGarden);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.4, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37 }),
    );
    frame.position.y = 1.2;
    group.add(frame);
    for (let i = 0; i < 4; i += 1) {
      const planter = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.22, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xbc6c25 }),
      );
      planter.position.set(0.4, 0.4 + i * 0.5, 0);
      const leaves = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x52b788 }),
      );
      leaves.position.set(0.55, 0.62 + i * 0.5, 0);
      group.add(planter, leaves);
    }
    return group;
  }

  private createCompost(): THREE.Group {
    const group = new THREE.Group();
    group.position.copy(PLOT_POSITIONS.compostBay);
    for (let i = 0; i < 3; i += 1) {
      const bay = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.7, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x7f5539 }),
      );
      bay.position.set((i - 1) * 1.0, 0.35, 0);
      bay.castShadow = true;
      const heap = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x582f0e }),
      );
      heap.position.set((i - 1) * 1.0, 0.7, 0);
      group.add(bay, heap);
    }
    return group;
  }

  private createGreenhouse(): THREE.Group {
    const group = new THREE.Group();
    group.position.copy(PLOT_POSITIONS.greenhouse);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.8, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0xd8f3dc,
        transparent: true,
        opacity: 0.35,
        roughness: 0.1,
      }),
    );
    glass.position.y = 0.95;
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.2, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x40916c }),
    );
    bed.position.y = 0.15;
    group.add(glass, bed);
    return group;
  }

  private buildCharacters(): void {
    this.mira.add(this.createPerson(0x95d5b2, 0xf4d35e));
    this.mira.position.set(-2.2, 0, 2.4);
    this.neighbor.add(this.createPerson(0xf4a261, 0xe76f51));
    this.neighbor.position.set(2.6, 0, 3.4);
    this.neighbor.visible = false;
    this.scene.add(this.mira, this.neighbor);
  }

  private createPerson(bodyColor: number, hatColor: number): THREE.Group {
    const person = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.55, 4, 8),
      new THREE.MeshStandardMaterial({ color: bodyColor }),
    );
    body.position.y = 0.7;
    body.castShadow = true;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1d3b3 }),
    );
    head.position.y = 1.22;
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: hatColor }),
    );
    hat.position.y = 1.38;
    person.add(body, head, hat);
    return person;
  }
}
