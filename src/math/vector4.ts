/**
 * 4D vector for spacetime coordinates and 4-momentum
 * Components: [t, x, y, z] or [t, r, θ, φ] depending on coordinate system
 */
export class Vector4 {
  constructor(
    public t: number = 0,
    public x: number = 0,
    public y: number = 0,
    public z: number = 0
  ) {}

  static zero(): Vector4 {
    return new Vector4(0, 0, 0, 0);
  }

  clone(): Vector4 {
    return new Vector4(this.t, this.x, this.y, this.z);
  }

  add(other: Vector4): Vector4 {
    return new Vector4(
      this.t + other.t,
      this.x + other.x,
      this.y + other.y,
      this.z + other.z
    );
  }

  subtract(other: Vector4): Vector4 {
    return new Vector4(
      this.t - other.t,
      this.x - other.x,
      this.y - other.y,
      this.z - other.z
    );
  }

  multiply(scalar: number): Vector4 {
    return new Vector4(
      this.t * scalar,
      this.x * scalar,
      this.y * scalar,
      this.z * scalar
    );
  }

  divide(scalar: number): Vector4 {
    if (scalar === 0) throw new Error("Division by zero");
    return new Vector4(
      this.t / scalar,
      this.x / scalar,
      this.y / scalar,
      this.z / scalar
    );
  }

  // Get component by index (0=t, 1=x, 2=y, 3=z)
  getComponent(index: number): number {
    switch (index) {
      case 0:
        return this.t;
      case 1:
        return this.x;
      case 2:
        return this.y;
      case 3:
        return this.z;
      default:
        throw new Error("Invalid component index");
    }
  }

  // Set component by index
  setComponent(index: number, value: number): void {
    switch (index) {
      case 0:
        this.t = value;
        break;
      case 1:
        this.x = value;
        break;
      case 2:
        this.y = value;
        break;
      case 3:
        this.z = value;
        break;
      default:
        throw new Error("Invalid component index");
    }
  }

  toString(): string {
    return `Vector4(${this.t.toFixed(3)}, ${this.x.toFixed(
      3
    )}, ${this.y.toFixed(3)}, ${this.z.toFixed(3)})`;
  }
}
