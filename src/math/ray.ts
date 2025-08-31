import { Vector3 } from "./vector3";

export class Ray {
  constructor(public origin: Vector3, public direction: Vector3) {
    this.direction = direction.normalize();
  }

  at(t: number): Vector3 {
    return this.origin.add(this.direction.multiply(t));
  }

  toString(): string {
    return `Ray(origin: ${this.origin.toString()}, direction: ${this.direction.toString()})`;
  }
}
