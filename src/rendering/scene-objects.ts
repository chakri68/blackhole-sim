import { Vector3 } from "../math/vector3";
import { Ray } from "../math/ray";

export interface HitInfo {
  hit: boolean;
  distance: number;
  point: Vector3;
  normal: Vector3;
  color: Vector3;
}

export abstract class SceneObject {
  abstract intersect(ray: Ray): HitInfo;
}

export class Sphere extends SceneObject {
  constructor(
    public center: Vector3,
    public radius: number,
    public color: Vector3 = new Vector3(1, 1, 1)
  ) {
    super();
  }

  intersect(ray: Ray): HitInfo {
    const oc = ray.origin.subtract(this.center);
    const a = ray.direction.dot(ray.direction);
    const b = 2.0 * oc.dot(ray.direction);
    const c = oc.dot(oc) - this.radius * this.radius;
    const discriminant = b * b - 4 * a * c;

    if (discriminant < 0) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const sqrtDiscriminant = Math.sqrt(discriminant);
    const t1 = (-b - sqrtDiscriminant) / (2 * a);
    const t2 = (-b + sqrtDiscriminant) / (2 * a);

    const t = t1 > 0.001 ? t1 : t2 > 0.001 ? t2 : -1;

    if (t < 0) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const hitPoint = ray.at(t);
    const normal = hitPoint.subtract(this.center).normalize();

    return {
      hit: true,
      distance: t,
      point: hitPoint,
      normal: normal,
      color: this.color,
    };
  }
}

export class Plane extends SceneObject {
  constructor(
    public point: Vector3,
    public normal: Vector3,
    public color: Vector3 = new Vector3(0.8, 0.8, 0.8)
  ) {
    super();
    this.normal = normal.normalize();
  }

  intersect(ray: Ray): HitInfo {
    const denom = this.normal.dot(ray.direction);

    if (Math.abs(denom) < 0.0001) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const t = this.point.subtract(ray.origin).dot(this.normal) / denom;

    if (t < 0.001) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const hitPoint = ray.at(t);

    return {
      hit: true,
      distance: t,
      point: hitPoint,
      normal: this.normal,
      color: this.getGridColor(hitPoint),
    };
  }

  private getGridColor(point: Vector3): Vector3 {
    const gridSize = 1.0;

    // Add grid lines only
    const fracX = Math.abs((point.x % gridSize) / gridSize);
    const fracZ = Math.abs((point.z % gridSize) / gridSize);
    const lineWidth = 0.02; // Thinner white lines

    if (
      fracX < lineWidth ||
      fracX > 1 - lineWidth ||
      fracZ < lineWidth ||
      fracZ > 1 - lineWidth
    ) {
      return new Vector3(1, 1, 1); // White grid lines
    }

    return new Vector3(0, 0, 0); // Black background
  }
}

export class BlackHole extends SceneObject {
  constructor(
    public center: Vector3,
    public eventHorizonRadius: number,
    public gravitationalRadius: number = eventHorizonRadius * 3
  ) {
    super();
  }

  intersect(ray: Ray): HitInfo {
    // Simple black hole visualization - just a black sphere at event horizon
    const oc = ray.origin.subtract(this.center);
    const a = ray.direction.dot(ray.direction);
    const b = 2.0 * oc.dot(ray.direction);
    const c = oc.dot(oc) - this.eventHorizonRadius * this.eventHorizonRadius;
    const discriminant = b * b - 4 * a * c;

    if (discriminant < 0) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const sqrtDiscriminant = Math.sqrt(discriminant);
    const t1 = (-b - sqrtDiscriminant) / (2 * a);
    const t2 = (-b + sqrtDiscriminant) / (2 * a);

    const t = t1 > 0.001 ? t1 : t2 > 0.001 ? t2 : -1;

    if (t < 0) {
      return {
        hit: false,
        distance: Infinity,
        point: Vector3.zero(),
        normal: Vector3.zero(),
        color: Vector3.zero(),
      };
    }

    const hitPoint = ray.at(t);
    const normal = hitPoint.subtract(this.center).normalize();

    return {
      hit: true,
      distance: t,
      point: hitPoint,
      normal: normal,
      color: new Vector3(0, 0, 0), // Black hole is black
    };
  }

  // Calculate gravitational deflection of a ray
  deflectRay(ray: Ray, maxSteps: number = 100): Ray {
    const stepSize = 0.1;
    let currentPos = ray.origin.clone();
    let currentDir = ray.direction.clone();

    for (let i = 0; i < maxSteps; i++) {
      const distanceToCenter = currentPos.distance(this.center);

      // If we're too close to the black hole, the ray gets absorbed
      if (distanceToCenter < this.eventHorizonRadius) {
        break;
      }

      // Calculate gravitational acceleration (simplified)
      const toCenter = this.center.subtract(currentPos).normalize();
      const gravitationalStrength =
        (this.gravitationalRadius * this.gravitationalRadius) /
        (distanceToCenter * distanceToCenter);

      // Apply gravitational deflection
      currentDir = currentDir
        .add(toCenter.multiply(gravitationalStrength * stepSize))
        .normalize();
      currentPos = currentPos.add(currentDir.multiply(stepSize));

      // If we're far enough away, stop deflecting
      if (distanceToCenter > this.gravitationalRadius * 2) {
        break;
      }
    }

    return new Ray(currentPos, currentDir);
  }
}
