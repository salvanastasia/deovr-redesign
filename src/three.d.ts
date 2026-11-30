declare module "three" {
  export class Vector3 {
    set(x: number, y: number, z: number): this;
    setScalar(value: number): this;
    x: number;
    y: number;
    z: number;
  }
  export class Vector2 {
    constructor(x?: number, y?: number);
    set(x: number, y: number): this;
    x: number;
    y: number;
  }
  export class Object3D {
    position: Vector3;
    scale: Vector3;
    visible: boolean;
    renderOrder: number;
    userData: Record<string, unknown>;
    rotation: { x: number; y: number; z: number };
    add(...objects: Object3D[]): this;
    lookAt(x: number, y: number, z: number): void;
    remove(...objects: Object3D[]): this;
  }
  export class Camera extends Object3D {}
  export class Scene extends Object3D {
    background: Color | null;
  }
  export class Color {
    constructor(color: string | number);
  }
  export class PerspectiveCamera extends Camera {
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    aspect: number;
    fov: number;
    updateProjectionMatrix(): void;
  }
  export class BufferGeometry {
    dispose(): void;
    scale(x: number, y: number, z: number): this;
  }
  export class PlaneGeometry extends BufferGeometry {
    constructor(width?: number, height?: number);
  }
  export class SphereGeometry extends BufferGeometry {
    constructor(
      radius?: number,
      widthSegments?: number,
      heightSegments?: number,
      phiStart?: number,
      phiLength?: number,
      thetaStart?: number,
      thetaLength?: number,
    );
  }
  export class CylinderGeometry extends BufferGeometry {
    constructor(
      radiusTop?: number,
      radiusBottom?: number,
      height?: number,
      radialSegments?: number,
      heightSegments?: number,
      openEnded?: boolean,
      thetaStart?: number,
      thetaLength?: number,
    );
  }
  export class Material {
    dispose(): void;
    side: number;
  }
  export class CanvasTexture {
    constructor(canvas: HTMLCanvasElement);
    needsUpdate: boolean;
    colorSpace: string;
    dispose(): void;
  }
  export class Texture {
    image: { width: number; height: number } | null;
    colorSpace: string;
    anisotropy: number;
    needsUpdate: boolean;
    dispose(): void;
  }
  export class VideoTexture extends Texture {
    constructor(video: HTMLVideoElement);
  }
  export class TextureLoader {
    load(url: string, onLoad?: (texture: Texture) => void, onProgress?: unknown, onError?: (err: unknown) => void): Texture;
  }
  export class ShaderMaterial extends Material {
    constructor(parameters?: {
      uniforms?: Record<string, { value: unknown }>;
      vertexShader?: string;
      fragmentShader?: string;
      transparent?: boolean;
      depthWrite?: boolean;
    });
    uniforms: Record<string, { value: unknown }>;
  }
  export class Raycaster {
    setFromCamera(coords: Vector2, camera: Camera): void;
    intersectObjects(objects: Object3D[], recursive?: boolean): { object: Object3D }[];
  }
  export class MeshBasicMaterial extends Material {
    constructor(parameters?: { map?: CanvasTexture | Texture; side?: number });
    map: CanvasTexture | Texture | null;
  }
  export class Mesh extends Object3D {
    constructor(geometry: BufferGeometry, material: Material);
    geometry: BufferGeometry;
    material: Material;
  }
  export class GridHelper extends Object3D {
    constructor(size?: number, divisions?: number, color1?: number, color2?: number);
  }
  export class WebXRManager {
    enabled: boolean;
    setReferenceSpaceType(type: string): void;
    setSession(session: unknown): Promise<void>;
  }
  export class WebGLRenderer {
    constructor(parameters?: { antialias?: boolean; alpha?: boolean });
    domElement: HTMLCanvasElement;
    xr: WebXRManager;
    outputColorSpace: string;
    setPixelRatio(value: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setAnimationLoop(callback: (() => void) | null): void;
    setClearColor(color: number | string, alpha?: number): void;
    render(scene: Object3D, camera: Camera): void;
    capabilities: { getMaxAnisotropy(): number };
    dispose(): void;
  }
  export const SRGBColorSpace: string;
  export const BackSide: number;
  export const DoubleSide: number;
}
