import { Vector3 } from "../math/vector3";
import { Ray } from "../math/ray";
import { Camera } from "./camera";
import {
  SceneObject,
  HitInfo,
  Sphere,
  Plane,
  BlackHole,
} from "./scene-objects";
import { PhysicsBlackHole } from "../physics/physics-black-hole";
import { GPUBlackHoleRenderer } from "./gpu-renderer";

export interface RayTracerSettings {
  width: number;
  height: number;
  maxBounces: number;
  backgroundColor: Vector3;
  ambientLight: Vector3;
  enableBlackHoleDeflection: boolean;
  enablePhysicsBlackHole: boolean;
  enableGPUAcceleration: boolean;
  blackHoleMass: number;
}

export class RayTracer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private imageData: ImageData;
  private pixels: Uint8ClampedArray;

  public camera: Camera;
  public settings: RayTracerSettings;
  public objects: SceneObject[] = [];
  public blackHole: BlackHole | null = null;
  public physicsBlackHole: PhysicsBlackHole | null = null;
  private gpuRenderer: GPUBlackHoleRenderer | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    settings: Partial<RayTracerSettings> = {}
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not get 2D rendering context");
    }
    this.ctx = ctx;

    this.settings = {
      width: settings.width || 800,
      height: settings.height || 600,
      maxBounces: settings.maxBounces || 3,
      backgroundColor: settings.backgroundColor || new Vector3(0, 0, 0), // Pure black background
      ambientLight: settings.ambientLight || new Vector3(0.05, 0.05, 0.05), // Very low ambient light
      enableBlackHoleDeflection: settings.enableBlackHoleDeflection !== false,
      enablePhysicsBlackHole: settings.enablePhysicsBlackHole !== false,
      enableGPUAcceleration: settings.enableGPUAcceleration !== false,
      blackHoleMass: settings.blackHoleMass || 1.0, // Mass in solar masses (geometrized units)
    };

    // Set canvas size
    this.canvas.width = this.settings.width;
    this.canvas.height = this.settings.height;

    // Initialize image data
    this.imageData = this.ctx.createImageData(
      this.settings.width,
      this.settings.height
    );
    this.pixels = this.imageData.data;

    // Initialize camera
    this.camera = new Camera(
      new Vector3(0, 5, 10),
      new Vector3(0, 0, 0),
      Vector3.up(),
      45,
      this.settings.width / this.settings.height
    );

    this.setupDefaultScene();
    this.initializeGPURenderer();
  }

  private initializeGPURenderer(): void {
    try {
      this.gpuRenderer = new GPUBlackHoleRenderer(this.canvas);
      console.log("GPU acceleration enabled!");
    } catch (error) {
      console.warn(
        "GPU acceleration not available, falling back to CPU:",
        error
      );
      this.settings.enableGPUAcceleration = false;
    }
  }

  private setupDefaultScene(): void {
    // Add a grid plane at y = 0
    this.objects.push(
      new Plane(
        new Vector3(0, 0, 0),
        Vector3.up(),
        new Vector3(0, 0, 0) // Black plane color (grid will be white lines)
      )
    );

    // Add physics-based black hole
    if (this.settings.enablePhysicsBlackHole) {
      this.physicsBlackHole = new PhysicsBlackHole(
        this.settings.blackHoleMass,
        new Vector3(0, 1, 0), // Position slightly above the grid
        true // Enable accretion disk
      );

      // Configure for real-time performance
      this.physicsBlackHole.setIntegrationParams(0.02, 5000);
    }
  }

  public setResolution(width: number, height: number): void {
    this.settings.width = width;
    this.settings.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.camera.aspect = width / height;

    this.imageData = this.ctx.createImageData(width, height);
    this.pixels = this.imageData.data;

    // Update GPU renderer resolution
    if (this.gpuRenderer) {
      this.gpuRenderer.setResolution(width, height);
    }
  }
  public render(): void {
    const startTime = performance.now();

    // Use GPU acceleration if available and enabled
    if (this.settings.enableGPUAcceleration && this.gpuRenderer) {
      this.renderGPU();
    } else {
      this.renderCPU();
    }

    const endTime = performance.now();
    console.log(
      `Render time: ${(endTime - startTime).toFixed(2)}ms (${
        this.settings.enableGPUAcceleration ? "GPU" : "CPU"
      })`
    );
  }

  private renderGPU(): void {
    if (!this.gpuRenderer) return;

    // Convert camera parameters
    const cameraPos: [number, number, number] = [
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
    ];

    const cameraTarget: [number, number, number] = [
      this.camera.target.x,
      this.camera.target.y,
      this.camera.target.z,
    ];

    const cameraUp: [number, number, number] = [
      this.camera.up.x,
      this.camera.up.y,
      this.camera.up.z,
    ];

    const blackHolePos: [number, number, number] = [0, 1, 0]; // Default black hole position

    // Render using GPU
    this.gpuRenderer.render(
      cameraPos,
      cameraTarget,
      cameraUp,
      (this.camera.fov * Math.PI) / 180, // Convert to radians
      this.camera.aspect,
      this.settings.blackHoleMass,
      blackHolePos,
      this.settings.enablePhysicsBlackHole,
      this.settings.enablePhysicsBlackHole ? 50 : 20, // Fewer steps for physics mode
      this.settings.enablePhysicsBlackHole ? 0.2 : 0.1
    );
  }

  private renderCPU(): void {
    // Clear the pixel buffer
    this.pixels.fill(0);

    // Render each pixel (original CPU method)
    for (let y = 0; y < this.settings.height; y++) {
      for (let x = 0; x < this.settings.width; x++) {
        const color = this.renderPixel(x, y);
        this.setPixel(x, y, color);
      }
    }

    // Draw to canvas
    this.ctx.putImageData(this.imageData, 0, 0);
  }
  private renderPixel(x: number, y: number): Vector3 {
    const ray = this.camera.getRay(
      x,
      y,
      this.settings.width,
      this.settings.height
    );
    return this.traceRay(ray, 0);
  }

  private traceRay(ray: Ray, depth: number): Vector3 {
    if (depth >= this.settings.maxBounces) {
      return this.settings.backgroundColor;
    }

    // Use physics-based black hole if enabled
    if (this.settings.enablePhysicsBlackHole && this.physicsBlackHole) {
      const blackHoleResult = this.physicsBlackHole.traceRay(ray);

      if (blackHoleResult.hitEventHorizon) {
        return new Vector3(0, 0, 0); // Black hole
      }

      if (blackHoleResult.color.lengthSquared() > 0) {
        return blackHoleResult.color; // Hit accretion disk or background
      }

      // If black hole didn't affect the ray significantly, continue with normal ray tracing
    }

    // Normal ray tracing for other objects
    const hit = this.findClosestHit(ray);

    if (!hit.hit) {
      return this.settings.backgroundColor;
    }

    // Simple lighting calculation for non-black-hole objects
    let color = hit.color.clone();

    // Add minimal ambient lighting to make grid visible
    color = color.add(this.settings.ambientLight);

    // Simple directional lighting for the grid lines
    const lightDir = new Vector3(-0.3, -1, -0.3).normalize();
    const lightIntensity = Math.max(0, -hit.normal.dot(lightDir));
    const lightColor = new Vector3(0.8, 0.8, 0.8); // Softer light

    color = color.add(lightColor.multiply(lightIntensity * 0.3));

    // Clamp color values
    color.x = Math.min(1, Math.max(0, color.x));
    color.y = Math.min(1, Math.max(0, color.y));
    color.z = Math.min(1, Math.max(0, color.z));

    return color;
  }
  private findClosestHit(ray: Ray): HitInfo {
    let closestHit: HitInfo = {
      hit: false,
      distance: Infinity,
      point: Vector3.zero(),
      normal: Vector3.zero(),
      color: Vector3.zero(),
    };

    for (const object of this.objects) {
      const hit = object.intersect(ray);
      if (hit.hit && hit.distance < closestHit.distance) {
        closestHit = hit;
      }
    }

    return closestHit;
  }

  private setPixel(x: number, y: number, color: Vector3): void {
    const index = (y * this.settings.width + x) * 4;
    this.pixels[index] = Math.floor(color.x * 255); // R
    this.pixels[index + 1] = Math.floor(color.y * 255); // G
    this.pixels[index + 2] = Math.floor(color.z * 255); // B
    this.pixels[index + 3] = 255; // A
  }

  public addObject(object: SceneObject): void {
    this.objects.push(object);
  }

  public removeObject(object: SceneObject): void {
    const index = this.objects.indexOf(object);
    if (index > -1) {
      this.objects.splice(index, 1);
    }
  }

  public clearObjects(): void {
    this.objects = [];
  }

  public toggleBlackHoleDeflection(): void {
    this.settings.enableBlackHoleDeflection =
      !this.settings.enableBlackHoleDeflection;
  }

  public togglePhysicsBlackHole(): void {
    this.settings.enablePhysicsBlackHole =
      !this.settings.enablePhysicsBlackHole;

    if (this.settings.enablePhysicsBlackHole && !this.physicsBlackHole) {
      this.physicsBlackHole = new PhysicsBlackHole(
        this.settings.blackHoleMass,
        new Vector3(0, 1, 0),
        true
      );
      this.physicsBlackHole.setIntegrationParams(0.02, 5000);
    }
  }

  public setBlackHoleMass(mass: number): void {
    this.settings.blackHoleMass = mass;

    if (this.physicsBlackHole) {
      // Recreate with new mass
      this.physicsBlackHole = new PhysicsBlackHole(
        mass,
        this.physicsBlackHole.position,
        this.physicsBlackHole.getAccretionDisk() !== null
      );
      this.physicsBlackHole.setIntegrationParams(0.02, 5000);
    }
  }

  public getPhysicsBlackHole(): PhysicsBlackHole | null {
    return this.physicsBlackHole;
  }

  public toggleGPUAcceleration(): void {
    if (this.gpuRenderer) {
      this.settings.enableGPUAcceleration =
        !this.settings.enableGPUAcceleration;
    }
  }

  public isGPUAvailable(): boolean {
    return this.gpuRenderer !== null;
  }

  public dispose(): void {
    if (this.gpuRenderer) {
      this.gpuRenderer.dispose();
    }
  }
}
