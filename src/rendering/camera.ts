import { Vector3 } from "../math/vector3";
import { Ray } from "../math/ray";

export class Camera {
  public position: Vector3;
  public target: Vector3;
  public up: Vector3;
  public fov: number;
  public aspect: number;
  public near: number;
  public far: number;

  private right!: Vector3;
  private forward!: Vector3;
  private worldUp: Vector3;

  constructor(
    position: Vector3 = new Vector3(0, 5, 10),
    target: Vector3 = new Vector3(0, 0, 0),
    up: Vector3 = Vector3.up(),
    fov: number = 45,
    aspect: number = 16 / 9,
    near: number = 0.1,
    far: number = 1000
  ) {
    this.position = position;
    this.target = target;
    this.up = up;
    this.fov = fov;
    this.aspect = aspect;
    this.near = near;
    this.far = far;
    this.worldUp = Vector3.up();

    this.updateVectors();
  }

  private updateVectors(): void {
    this.forward = this.target.subtract(this.position).normalize();
    this.right = this.forward.cross(this.worldUp).normalize();
    this.up = this.right.cross(this.forward).normalize();
  }

  getRay(
    screenX: number,
    screenY: number,
    screenWidth: number,
    screenHeight: number
  ): Ray {
    // Convert screen coordinates to normalized device coordinates (-1 to 1)
    const ndcX = (2 * screenX) / screenWidth - 1;
    const ndcY = 1 - (2 * screenY) / screenHeight;

    // Calculate the field of view scaling
    const fovScale = Math.tan(((this.fov * Math.PI) / 180) * 0.5);

    // Calculate the ray direction in camera space
    const rayX = ndcX * fovScale * this.aspect;
    const rayY = ndcY * fovScale;
    const rayZ = 1;

    // Transform to world space
    const rayDirection = this.right
      .multiply(rayX)
      .add(this.up.multiply(rayY))
      .add(this.forward.multiply(rayZ))
      .normalize();

    return new Ray(this.position, rayDirection);
  }

  // Movement methods
  moveForward(distance: number): void {
    this.position = this.position.add(this.forward.multiply(distance));
    this.target = this.target.add(this.forward.multiply(distance));
  }

  moveBackward(distance: number): void {
    this.moveForward(-distance);
  }

  moveRight(distance: number): void {
    this.position = this.position.add(this.right.multiply(distance));
    this.target = this.target.add(this.right.multiply(distance));
  }

  moveLeft(distance: number): void {
    this.moveRight(-distance);
  }

  moveUp(distance: number): void {
    this.position = this.position.add(this.worldUp.multiply(distance));
    this.target = this.target.add(this.worldUp.multiply(distance));
  }

  moveDown(distance: number): void {
    this.moveUp(-distance);
  }

  // Rotation methods
  rotateHorizontal(angleRadians: number): void {
    const cosAngle = Math.cos(angleRadians);
    const sinAngle = Math.sin(angleRadians);

    const relativeTarget = this.target.subtract(this.position);
    const newX = relativeTarget.x * cosAngle - relativeTarget.z * sinAngle;
    const newZ = relativeTarget.x * sinAngle + relativeTarget.z * cosAngle;

    this.target = this.position.add(new Vector3(newX, relativeTarget.y, newZ));
    this.updateVectors();
  }

  rotateVertical(angleRadians: number): void {
    const relativeTarget = this.target.subtract(this.position);
    const currentDistance = relativeTarget.length();

    // Get current angles
    const currentYaw = Math.atan2(relativeTarget.x, relativeTarget.z);
    const currentPitch = Math.asin(relativeTarget.y / currentDistance);

    // Add vertical rotation
    const newPitch = Math.max(
      -Math.PI / 2 + 0.1,
      Math.min(Math.PI / 2 - 0.1, currentPitch + angleRadians)
    );

    // Calculate new target
    const newX = currentDistance * Math.cos(newPitch) * Math.sin(currentYaw);
    const newY = currentDistance * Math.sin(newPitch);
    const newZ = currentDistance * Math.cos(newPitch) * Math.cos(currentYaw);

    this.target = this.position.add(new Vector3(newX, newY, newZ));
    this.updateVectors();
  }

  lookAt(target: Vector3): void {
    this.target = target;
    this.updateVectors();
  }

  setPosition(position: Vector3): void {
    this.position = position;
    this.updateVectors();
  }
}
