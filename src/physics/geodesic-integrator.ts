import { Vector3 } from "../math/vector3";
import { Vector4 } from "../math/vector4";
import { SchwarzschildMetric } from "./schwarzschild-metric";

/**
 * Represents a null geodesic (light ray path) in curved spacetime
 */
export interface Geodesic {
  position: Vector4; // (t, r, θ, φ)
  momentum: Vector4; // 4-momentum k^μ
  properTime: number; // Affine parameter λ
}

/**
 * Result of geodesic integration
 */
export interface GeodesicResult {
  hitEventHorizon: boolean;
  escapeDirection?: Vector3;
  finalPosition?: Vector3;
  steps: number;
  totalTime: number;
}

/**
 * Integrates null geodesics in Schwarzschild spacetime using RK4 method
 */
export class GeodesicIntegrator {
  private metric: SchwarzschildMetric;
  private maxSteps: number;
  private stepSize: number;
  private escapeRadius: number;

  constructor(
    metric: SchwarzschildMetric,
    stepSize: number = 0.01,
    maxSteps: number = 10000,
    escapeRadius: number = 1000
  ) {
    this.metric = metric;
    this.stepSize = stepSize;
    this.maxSteps = maxSteps;
    this.escapeRadius = escapeRadius;
  }

  /**
   * Set up initial conditions for a light ray from camera
   */
  setupInitialConditions(
    cameraPosition: Vector3,
    rayDirection: Vector3
  ): Geodesic {
    // Convert camera position to spherical coordinates
    const spherical = this.metric.cartesianToSpherical(cameraPosition);

    // Initial spacetime position (t, r, θ, φ)
    const position = new Vector4(
      0,
      spherical.r,
      spherical.theta,
      spherical.phi
    );

    // Convert ray direction to spherical coordinate basis
    const momentum = this.convertDirectionToMomentum(
      cameraPosition,
      rayDirection,
      spherical.r,
      spherical.theta,
      spherical.phi
    );

    return {
      position,
      momentum,
      properTime: 0,
    };
  }

  /**
   * Convert Cartesian ray direction to 4-momentum in spherical coordinates
   */
  private convertDirectionToMomentum(
    cameraPos: Vector3,
    direction: Vector3,
    r: number,
    theta: number,
    phi: number
  ): Vector4 {
    // Normalize direction
    const dir = direction.normalize();

    // Calculate basis vectors at camera position
    const er = cameraPos.divide(r); // radial unit vector
    const etheta = new Vector3(
      Math.cos(theta) * Math.cos(phi),
      Math.cos(theta) * Math.sin(phi),
      -Math.sin(theta)
    );
    const ephi = new Vector3(-Math.sin(phi), Math.cos(phi), 0);

    // Project direction onto spherical basis
    const dr_dt = dir.dot(er);
    const dtheta_dt = dir.dot(etheta) / r;
    const dphi_dt = dir.dot(ephi) / (r * Math.sin(theta));

    // For null geodesics, we need to solve for dt/dλ from the normalization condition
    // g_μν k^μ k^ν = 0
    const rs = this.metric.schwarzschildRadius;
    const factor = 1 - rs / r;

    // Solve quadratic equation for dt/dλ
    const A = -factor;
    const B = 0;
    const C =
      (-dr_dt * dr_dt) / factor -
      r * r * dtheta_dt * dtheta_dt -
      r * r * Math.sin(theta) * Math.sin(theta) * dphi_dt * dphi_dt;

    const dt_dt = Math.sqrt(-C / A);

    return new Vector4(dt_dt, dr_dt, dtheta_dt, dphi_dt);
  }

  /**
   * Integrate a single geodesic using RK4 method
   */
  integrateGeodesic(initialConditions: Geodesic): GeodesicResult {
    let geodesic = {
      position: initialConditions.position.clone(),
      momentum: initialConditions.momentum.clone(),
      properTime: 0,
    };

    let steps = 0;
    const startTime = performance.now();

    for (let i = 0; i < this.maxSteps; i++) {
      steps++;

      // Check termination conditions
      const r = geodesic.position.x; // r coordinate

      // Hit event horizon
      if (this.metric.isInsideEventHorizon(r)) {
        return {
          hitEventHorizon: true,
          steps,
          totalTime: performance.now() - startTime,
        };
      }

      // Escaped to infinity
      if (r > this.escapeRadius) {
        const finalCartesian = this.metric.sphericalToCartesian(
          r,
          geodesic.position.y, // theta
          geodesic.position.z // phi
        );

        // Calculate escape direction
        const escapeDir = finalCartesian.normalize();

        return {
          hitEventHorizon: false,
          escapeDirection: escapeDir,
          finalPosition: finalCartesian,
          steps,
          totalTime: performance.now() - startTime,
        };
      }

      // Perform RK4 integration step
      geodesic = this.rk4Step(geodesic);
    }

    // Max steps reached - assume escaped
    const finalCartesian = this.metric.sphericalToCartesian(
      geodesic.position.x,
      geodesic.position.y,
      geodesic.position.z
    );

    return {
      hitEventHorizon: false,
      escapeDirection: finalCartesian.normalize(),
      finalPosition: finalCartesian,
      steps,
      totalTime: performance.now() - startTime,
    };
  }

  /**
   * Single RK4 integration step for geodesic equation
   */
  private rk4Step(geodesic: Geodesic): Geodesic {
    const h = this.stepSize;

    // k1
    const k1_pos = geodesic.momentum.clone();
    const k1_mom = this.calculateAcceleration(
      geodesic.position,
      geodesic.momentum
    );

    // k2
    const pos2 = geodesic.position.add(k1_pos.multiply(h / 2));
    const mom2 = geodesic.momentum.add(k1_mom.multiply(h / 2));
    const k2_pos = mom2.clone();
    const k2_mom = this.calculateAcceleration(pos2, mom2);

    // k3
    const pos3 = geodesic.position.add(k2_pos.multiply(h / 2));
    const mom3 = geodesic.momentum.add(k2_mom.multiply(h / 2));
    const k3_pos = mom3.clone();
    const k3_mom = this.calculateAcceleration(pos3, mom3);

    // k4
    const pos4 = geodesic.position.add(k3_pos.multiply(h));
    const mom4 = geodesic.momentum.add(k3_mom.multiply(h));
    const k4_pos = mom4.clone();
    const k4_mom = this.calculateAcceleration(pos4, mom4);

    // Combine results
    const newPosition = geodesic.position.add(
      k1_pos
        .add(k2_pos.multiply(2))
        .add(k3_pos.multiply(2))
        .add(k4_pos)
        .multiply(h / 6)
    );

    const newMomentum = geodesic.momentum.add(
      k1_mom
        .add(k2_mom.multiply(2))
        .add(k3_mom.multiply(2))
        .add(k4_mom)
        .multiply(h / 6)
    );

    return {
      position: newPosition,
      momentum: newMomentum,
      properTime: geodesic.properTime + h,
    };
  }

  /**
   * Calculate acceleration from geodesic equation: d²x^μ/dλ² = -Γ^μ_νσ (dx^ν/dλ)(dx^σ/dλ)
   */
  private calculateAcceleration(position: Vector4, momentum: Vector4): Vector4 {
    const r = position.x;
    const theta = position.y;

    // Get Christoffel symbols at current position
    const gamma = this.metric.getChristoffelSymbols(r, theta);

    const acceleration = new Vector4(0, 0, 0, 0);

    // Calculate acceleration for each coordinate
    for (let mu = 0; mu < 4; mu++) {
      let acc = 0;
      for (let nu = 0; nu < 4; nu++) {
        for (let sigma = 0; sigma < 4; sigma++) {
          acc -=
            gamma[mu][nu][sigma] *
            momentum.getComponent(nu) *
            momentum.getComponent(sigma);
        }
      }
      acceleration.setComponent(mu, acc);
    }

    return acceleration;
  }

  public setStepSize(stepSize: number): void {
    this.stepSize = stepSize;
  }

  public setMaxSteps(maxSteps: number): void {
    this.maxSteps = maxSteps;
  }
}
