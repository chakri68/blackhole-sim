import { Vector3 } from "../math/vector3";
import { Vector4 } from "../math/vector4";
import { SchwarzschildMetric } from "./schwarzschild-metric";

/**
 * Represents an accretion disk around the black hole
 */
export class AccretionDisk {
  private metric: SchwarzschildMetric;
  private innerRadius: number;
  private outerRadius: number;
  private temperature: number; // Base temperature in Kelvin
  private thickness: number;

  constructor(
    metric: SchwarzschildMetric,
    innerRadius?: number,
    outerRadius?: number,
    temperature: number = 10000,
    thickness: number = 0.1
  ) {
    this.metric = metric;
    this.innerRadius = innerRadius || metric.getPhotonSphereRadius() * 1.1; // Just outside photon sphere
    this.outerRadius = outerRadius || metric.schwarzschildRadius * 20;
    this.temperature = temperature;
    this.thickness = thickness;
  }

  /**
   * Check if a position intersects with the accretion disk
   */
  intersects(position: Vector3): boolean {
    const r = Math.sqrt(
      position.x * position.x +
        position.y * position.y +
        position.z * position.z
    );
    const height = Math.abs(position.y); // Assuming disk is in x-z plane

    return (
      r >= this.innerRadius && r <= this.outerRadius && height <= this.thickness
    );
  }

  /**
   * Get the color/temperature at a given position in the disk
   */
  getColorAtPosition(position: Vector3): Vector3 {
    const r = Math.sqrt(
      position.x * position.x +
        position.y * position.y +
        position.z * position.z
    );

    if (!this.intersects(position)) {
      return new Vector3(0, 0, 0);
    }

    // Temperature falls off with radius (simplified model)
    const normalizedRadius =
      (r - this.innerRadius) / (this.outerRadius - this.innerRadius);
    const localTemp = this.temperature * Math.pow(1 - normalizedRadius, 0.75);

    // Convert temperature to RGB using blackbody radiation
    return this.temperatureToRGB(localTemp, r);
  }

  /**
   * Convert temperature to RGB color (simplified blackbody radiation)
   */
  private temperatureToRGB(
    temperature: number,
    radiusFromCenter: number
  ): Vector3 {
    // Normalize temperature to 0-1 range
    const minTemp = 1000;
    const maxTemp = 50000;
    const t = Math.max(
      0,
      Math.min(1, (temperature - minTemp) / (maxTemp - minTemp))
    );

    let r, g, b;

    if (t < 0.25) {
      // Very hot -> blue-white
      r = 0.5 + t * 2;
      g = 0.3 + t * 2.8;
      b = 1.0;
    } else if (t < 0.5) {
      // Hot -> white
      r = 0.9 + (t - 0.25) * 0.4;
      g = 0.9 + (t - 0.25) * 0.4;
      b = 1.0;
    } else if (t < 0.75) {
      // Warm -> yellow-orange
      r = 1.0;
      g = 1.0 - (t - 0.5) * 0.6;
      b = 0.8 - (t - 0.5) * 0.8;
    } else {
      // Cool -> red
      r = 1.0 - (t - 0.75) * 0.5;
      g = 0.4 - (t - 0.75) * 0.4;
      b = 0.1;
    }

    // Add some intensity based on how close to the black hole
    const intensity = Math.min(1, this.innerRadius / radiusFromCenter);

    return new Vector3(r * intensity, g * intensity, b * intensity);
  }

  /**
   * Apply relativistic effects (Doppler shift, gravitational redshift)
   */
  getRedshiftedColor(position: Vector3, velocity: Vector3): Vector3 {
    const baseColor = this.getColorAtPosition(position);

    if (baseColor.lengthSquared() === 0) {
      return baseColor;
    }

    const r = Math.sqrt(
      position.x * position.x +
        position.y * position.y +
        position.z * position.z
    );

    // Gravitational redshift
    const gravitationalRedshift = this.metric.getRedshiftFactor(r);

    // Doppler shift (simplified - assumes orbital motion)
    const orbitalVelocity = Math.sqrt(this.metric.mass / r); // Simplified Keplerian velocity
    const dopplerFactor = 1 + orbitalVelocity * 0.1; // Simplified approximation

    const totalShift = gravitationalRedshift * dopplerFactor;

    // Apply redshift to color (shift towards red/infrared)
    if (totalShift < 1) {
      // Redshifted - enhance red component, reduce blue
      return new Vector3(
        Math.min(1, baseColor.x / totalShift),
        baseColor.y * totalShift,
        baseColor.z * totalShift * totalShift
      );
    } else {
      // Blueshifted - enhance blue component
      return new Vector3(
        baseColor.x * Math.sqrt(totalShift),
        baseColor.y * totalShift,
        Math.min(1, baseColor.z * totalShift)
      );
    }
  }

  public getInnerRadius(): number {
    return this.innerRadius;
  }

  public getOuterRadius(): number {
    return this.outerRadius;
  }

  public setInnerRadius(radius: number): void {
    this.innerRadius = radius;
  }

  public setOuterRadius(radius: number): void {
    this.outerRadius = radius;
  }

  public setTemperature(temperature: number): void {
    this.temperature = temperature;
  }
}
