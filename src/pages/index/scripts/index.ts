import "../styles/index.scss";
import { RayTracer } from "../../../rendering/ray-tracer";
import { CameraControls } from "../../../controls/camera-controls";
import { UIControls } from "../../../ui/ui-controls";
import { Vector3 } from "../../../math/vector3";

// Get canvas element
const canvas = document.getElementById("blackhole-canvas") as HTMLCanvasElement;
if (!canvas) {
  throw new Error("Canvas element not found");
}

// Initialize ray tracer with default settings
const rayTracer = new RayTracer(canvas, {
  width: 800,
  height: 600,
  maxBounces: 3,
  backgroundColor: new Vector3(0.01, 0.01, 0.05),
  ambientLight: new Vector3(0.1, 0.1, 0.1),
  enableBlackHoleDeflection: true,
  enablePhysicsBlackHole: true,
  enableGPUAcceleration: true,
  blackHoleMass: 1.0,
});

// Initialize camera controls
const cameraControls = new CameraControls(rayTracer.camera, canvas);

// Initialize UI controls
const uiControls = new UIControls(rayTracer, cameraControls);

// Animation loop
let isRendering = false;
let lastRenderTime = 0;
const targetFPS = 30; // Target FPS for real-time updates
const frameInterval = 1000 / targetFPS;

function animate(currentTime: number): void {
  // Update camera controls
  cameraControls.update();

  // Render at target FPS
  if (currentTime - lastRenderTime >= frameInterval && !isRendering) {
    isRendering = true;
    lastRenderTime = currentTime;

    // Use setTimeout to avoid blocking the main thread
    setTimeout(() => {
      rayTracer.render();
      isRendering = false;
    }, 0);
  }

  requestAnimationFrame(animate);
}

// Initial render
rayTracer.render();

// Start animation loop
requestAnimationFrame(animate);

// Add some helpful console messages
console.log("Physics-Based Black Hole Simulator initialized!");
console.log("Features:");
console.log("- General Relativity geodesic integration");
console.log("- Schwarzschild metric spacetime curvature");
console.log("- Realistic gravitational lensing");
console.log("- Accretion disk with relativistic effects");
console.log("");
console.log("Controls:");
console.log("- W/A/S/D: Move camera");
console.log("- Q/E: Move up/down");
console.log("- Mouse drag: Look around");
console.log("- Mouse wheel: Zoom");
console.log("- Use the control panel on the left to adjust physics settings");

// Make rayTracer available globally for debugging
(window as any).rayTracer = rayTracer;
(window as any).camera = rayTracer.camera;
