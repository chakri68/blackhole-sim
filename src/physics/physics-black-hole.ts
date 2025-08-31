import { Vector3 } from "../math/vector3";
import { Ray } from "../math/ray";
import { SchwarzschildMetric } from "./schwarzschild-metric";
import { GeodesicIntegrator, GeodesicResult } from "./geodesic-integrator";
import { AccretionDisk } from "./accretion-disk";

/**
 * Physics-accurate black hole implementation using general relativity
 */
export class PhysicsBlackHole {
  private metric: SchwarzschildMetric;
  private integrator: GeodesicIntegrator;
  private accretionDisk: AccretionDisk | null = null;

  public readonly mass: number;
  public readonly schwarzschildRadius: number;
  public readonly photonSphereRadius: number;
  public position: Vector3;

  constructor(
    mass: number,
    position: Vector3 = Vector3.zero(),
    enableAccretionDisk: boolean = true
  ) {
    this.mass = mass;
    this.position = position;
    this.metric = new SchwarzschildMetric(mass);
    this.integrator = new GeodesicIntegrator(this.metric);

    this.schwarzschildRadius = this.metric.schwarzschildRadius;
    this.photonSphereRadius = this.metric.getPhotonSphereRadius();

    if (enableAccretionDisk) {
      this.accretionDisk = new AccretionDisk(this.metric);
    }
  }

  /**
   * Trace a light ray through the curved spacetime around the black hole
   */
  traceRay(ray: Ray): {
    color: Vector3;
    hitEventHorizon: boolean;
    escapeDirection?: Vector3;
    steps: number;
  } {
    // Translate ray to black hole coordinate system
    const relativeOrigin = ray.origin.subtract(this.position);
    const relativeRay = new Ray(relativeOrigin, ray.direction);

    // Set up initial conditions for geodesic integration
    const initialConditions = this.integrator.setupInitialConditions(
      relativeRay.origin,
      relativeRay.direction
    );

    // Integrate the geodesic
    const result = this.integrator.integrateGeodesic(initialConditions);

    if (result.hitEventHorizon) {
      // Ray fell into black hole - return black
      return {
        color: new Vector3(0, 0, 0),
        hitEventHorizon: true,
        steps: result.steps,
      };
    }

    // Ray escaped - determine what it hit
    const finalColor = this.determineEscapeColor(result);

    return {
      color: finalColor,
      hitEventHorizon: false,
      escapeDirection: result.escapeDirection,
      steps: result.steps,
    };
  }

  /**
   * Determine the color based on where the ray escaped to
   */
  private determineEscapeColor(result: GeodesicResult): Vector3 {
    if (!result.finalPosition || !result.escapeDirection) {
      return new Vector3(0, 0, 0);
    }

    // Check if ray intersected with accretion disk during its journey
    if (this.accretionDisk) {
      const diskColor = this.checkAccretionDiskIntersection(
        result.finalPosition
      );
      if (diskColor.lengthSquared() > 0) {
        return diskColor;
      }
    }

    // If no disk intersection, sample background based on escape direction
    return this.sampleBackground(result.escapeDirection);
  }

  /**
   * Check if the ray path intersected with the accretion disk
   */
  private checkAccretionDiskIntersection(position: Vector3): Vector3 {
    if (!this.accretionDisk) {
      return new Vector3(0, 0, 0);
    }

    if (this.accretionDisk.intersects(position)) {
      return this.accretionDisk.getColorAtPosition(position);
    }

    return new Vector3(0, 0, 0);
  }

  /**
   * Sample background color based on escape direction
   * This could be a star field, cosmic microwave background, etc.
   */
  private sampleBackground(direction: Vector3): Vector3 {
    // Simple star field simulation
    const starDensity = 0.001;

    // Use direction to create pseudo-random star positions
    const x = Math.abs(direction.x * 1000) % 1;
    const y = Math.abs(direction.y * 1000) % 1;
    const z = Math.abs(direction.z * 1000) % 1;

    // Create stars using noise-like function
    const starNoise =
      Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    const starValue = Math.abs(starNoise - Math.floor(starNoise));

    if (starValue < starDensity) {
      // Create a star with varying brightness and color
      const brightness = Math.pow(starValue / starDensity, 0.5);
      const temperature = 3000 + Math.random() * 7000; // K-type to O-type stars

      // Simple star color based on temperature
      if (temperature < 3700) {
        return new Vector3(
          1.0 * brightness,
          0.4 * brightness,
          0.2 * brightness
        ); // Red
      } else if (temperature < 5200) {
        return new Vector3(
          1.0 * brightness,
          0.8 * brightness,
          0.4 * brightness
        ); // Orange
      } else if (temperature < 6000) {
        return new Vector3(
          1.0 * brightness,
          1.0 * brightness,
          0.8 * brightness
        ); // Yellow
      } else if (temperature < 7500) {
        return new Vector3(
          0.9 * brightness,
          0.9 * brightness,
          1.0 * brightness
        ); // White
      } else {
        return new Vector3(
          0.6 * brightness,
          0.8 * brightness,
          1.0 * brightness
        ); // Blue
      }
    }

    // Return cosmic microwave background color (very faint)
    return new Vector3(0.002, 0.002, 0.003);
  }

  /**
   * Get the visual event horizon radius (accounting for lensing effects)
   */
  getVisualEventHorizonRadius(): number {
    return this.schwarzschildRadius * 2.6; // Approximate shadow radius including lensing
  }

  /**
   * Configure integration parameters for performance vs accuracy trade-off
   */
  setIntegrationParams(stepSize: number, maxSteps: number): void {
    this.integrator.setStepSize(stepSize);
    this.integrator.setMaxSteps(maxSteps);
  }

  /**
   * Enable or disable accretion disk
   */
  setAccretionDisk(enabled: boolean): void {
    if (enabled && !this.accretionDisk) {
      this.accretionDisk = new AccretionDisk(this.metric);
    } else if (!enabled) {
      this.accretionDisk = null;
    }
  }

  /**
   * Get accretion disk for external configuration
   */
  getAccretionDisk(): AccretionDisk | null {
    return this.accretionDisk;
  }

  /**
   * Calculate gravitational time dilation factor at a given distance
   */
  getTimeDilationFactor(r: number): number {
    return this.metric.getRedshiftFactor(r);
  }

  /**
   * Check if a position is within the photon sphere (unstable orbit)
   */
  isInPhotonSphere(position: Vector3): boolean {
    const distance = position.subtract(this.position).length();
    return distance <= this.photonSphereRadius;
  }
}
