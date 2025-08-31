import { Camera } from "../rendering/camera";

export class CameraControls {
  private camera: Camera;
  private keys: Set<string> = new Set();
  private mouseDown = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private mouseSensitivity = 0.005;
  private movementSpeed = 0.1;

  constructor(camera: Camera, canvas: HTMLCanvasElement) {
    this.camera = camera;
    this.setupEventListeners(canvas);
  }

  private setupEventListeners(canvas: HTMLCanvasElement): void {
    // Keyboard events
    document.addEventListener("keydown", (event) => {
      this.keys.add(event.code);
    });

    document.addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
    });

    // Mouse events
    canvas.addEventListener("mousedown", (event) => {
      if (event.button === 0) {
        // Left mouse button
        this.mouseDown = true;
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
        canvas.style.cursor = "grabbing";
        event.preventDefault();
      }
    });

    document.addEventListener("mousemove", (event) => {
      if (this.mouseDown) {
        const deltaX = event.clientX - this.lastMouseX;
        const deltaY = event.clientY - this.lastMouseY;

        this.camera.rotateHorizontal(-deltaX * this.mouseSensitivity);
        this.camera.rotateVertical(-deltaY * this.mouseSensitivity);

        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
      }
    });

    document.addEventListener("mouseup", (event) => {
      if (event.button === 0) {
        this.mouseDown = false;
        canvas.style.cursor = "grab";
      }
    });

    // Wheel events for zoom
    canvas.addEventListener("wheel", (event) => {
      const zoomSpeed = 0.1;
      if (event.deltaY > 0) {
        this.camera.moveBackward(zoomSpeed);
      } else {
        this.camera.moveForward(zoomSpeed);
      }
      event.preventDefault();
    });

    // Prevent context menu
    canvas.addEventListener("contextmenu", (event) => {
      event.preventDefault();
    });

    // Set initial cursor
    canvas.style.cursor = "grab";
  }

  public update(): void {
    // Handle continuous key presses
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) {
      this.camera.moveForward(this.movementSpeed);
    }
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) {
      this.camera.moveBackward(this.movementSpeed);
    }
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) {
      this.camera.moveLeft(this.movementSpeed);
    }
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) {
      this.camera.moveRight(this.movementSpeed);
    }
    if (this.keys.has("KeyQ")) {
      this.camera.moveDown(this.movementSpeed);
    }
    if (this.keys.has("KeyE")) {
      this.camera.moveUp(this.movementSpeed);
    }
  }

  public setMovementSpeed(speed: number): void {
    this.movementSpeed = speed;
  }

  public setMouseSensitivity(sensitivity: number): void {
    this.mouseSensitivity = sensitivity;
  }
}
