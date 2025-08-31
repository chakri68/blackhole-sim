import { Vector3 } from '../math/vector3';
import { Vector4 } from '../math/vector4';

/**
 * Schwarzschild metric implementation for black hole spacetime
 * Uses coordinates (t, r, θ, φ) in geometrized units where G = c = 1
 */
export class SchwarzschildMetric {
  public readonly mass: number;
  public readonly schwarzschildRadius: number;

  constructor(mass: number) {
    this.mass = mass;
    this.schwarzschildRadius = 2 * mass; // rs = 2GM/c² in geometrized units
  }

  /**
   * Convert Cartesian coordinates to spherical (Boyer-Lindquist) coordinates
   */
  cartesianToSpherical(position: Vector3): { r: number; theta: number; phi: number } {
    const r = Math.sqrt(position.x * position.x + position.y * position.y + position.z * position.z);
    const theta = Math.acos(position.z / r);
    const phi = Math.atan2(position.y, position.x);
    
    return { r, theta, phi };
  }

  /**
   * Convert spherical coordinates back to Cartesian
   */
  sphericalToCartesian(r: number, theta: number, phi: number): Vector3 {
    const x = r * Math.sin(theta) * Math.cos(phi);
    const y = r * Math.sin(theta) * Math.sin(phi);
    const z = r * Math.cos(theta);
    
    return new Vector3(x, y, z);
  }

  /**
   * Calculate the metric tensor components g_μν at a given position
   * Returns a 4x4 matrix representing the metric
   */
  getMetricTensor(r: number, theta: number): number[][] {
    const rs = this.schwarzschildRadius;
    const factor = 1 - rs / r;
    
    // Schwarzschild metric in (t, r, θ, φ) coordinates
    const g = [
      [-factor, 0, 0, 0],                    // g_tt, g_tr, g_tθ, g_tφ
      [0, -1/factor, 0, 0],                  // g_rt, g_rr, g_rθ, g_rφ
      [0, 0, -r*r, 0],                       // g_θt, g_θr, g_θθ, g_θφ
      [0, 0, 0, -r*r * Math.sin(theta)**2]  // g_φt, g_φr, g_φθ, g_φφ
    ];
    
    return g;
  }

  /**
   * Calculate Christoffel symbols Γ^μ_νσ at a given position
   * These encode the curvature information needed for geodesic integration
   */
  getChristoffelSymbols(r: number, theta: number): number[][][] {
    const rs = this.schwarzschildRadius;
    const factor = 1 - rs / r;
    
    // Initialize 4x4x4 array for Christoffel symbols
    const gamma: number[][][] = Array(4).fill(null).map(() => 
      Array(4).fill(null).map(() => Array(4).fill(0))
    );
    
    // Non-zero Christoffel symbols for Schwarzschild metric
    // Γ^t_tr = Γ^t_rt
    gamma[0][0][1] = gamma[0][1][0] = rs / (2 * r * r * factor);
    
    // Γ^r_tt
    gamma[1][0][0] = rs * factor / (2 * r * r);
    
    // Γ^r_rr
    gamma[1][1][1] = -rs / (2 * r * (r - rs));
    
    // Γ^r_θθ
    gamma[1][2][2] = -(r - rs);
    
    // Γ^r_φφ
    gamma[1][3][3] = -(r - rs) * Math.sin(theta) * Math.sin(theta);
    
    // Γ^θ_rθ = Γ^θ_θr
    gamma[2][1][2] = gamma[2][2][1] = 1 / r;
    
    // Γ^θ_φφ
    gamma[2][3][3] = -Math.sin(theta) * Math.cos(theta);
    
    // Γ^φ_rφ = Γ^φ_φr
    gamma[3][1][3] = gamma[3][3][1] = 1 / r;
    
    // Γ^φ_θφ = Γ^φ_φθ
    gamma[3][2][3] = gamma[3][3][2] = Math.cos(theta) / Math.sin(theta);
    
    return gamma;
  }

  /**
   * Check if a position is inside the event horizon
   */
  isInsideEventHorizon(r: number): boolean {
    return r <= this.schwarzschildRadius * 1.01; // Small buffer for numerical stability
  }

  /**
   * Calculate gravitational redshift factor
   */
  getRedshiftFactor(r: number): number {
    return Math.sqrt(1 - this.schwarzschildRadius / r);
  }

  /**
   * Calculate the effective potential for photon orbits
   * Used to determine unstable circular photon orbit (photon sphere)
   */
  getPhotonSphereRadius(): number {
    return 1.5 * this.schwarzschildRadius; // 3GM/c² in geometrized units
  }
}
