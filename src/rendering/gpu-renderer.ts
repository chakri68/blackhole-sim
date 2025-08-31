/**
 * GPU-accelerated black hole ray tracer using WebGL compute shaders
 */
export class GPUBlackHoleRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private computeProgram: WebGLProgram | null = null;
  private displayProgram: WebGLProgram | null = null;
  private textureWidth: number;
  private textureHeight: number;
  private outputTexture: WebGLTexture | null = null;
  private framebuffer: WebGLFramebuffer | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // Get WebGL2 context for compute shader support
    const gl = canvas.getContext("webgl2");
    if (!gl) {
      throw new Error("WebGL2 not supported");
    }
    this.gl = gl;

    this.textureWidth = canvas.width;
    this.textureHeight = canvas.height;

    this.initializeGPUResources();
  }

  private initializeGPUResources(): void {
    this.createComputeShader();
    this.createDisplayShader();
    this.createOutputTexture();
    this.createFramebuffer();
  }

  private createComputeShader(): void {
    const vertexShaderSource = `#version 300 es
      in vec2 a_position;
      out vec2 v_texCoord;
      
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
        v_texCoord = (a_position + 1.0) * 0.5;
      }
    `;

    const fragmentShaderSource = `#version 300 es
      precision highp float;
      
      in vec2 v_texCoord;
      out vec4 fragColor;
      
      // Camera uniforms
      uniform vec3 u_cameraPos;
      uniform vec3 u_cameraTarget;
      uniform vec3 u_cameraUp;
      uniform float u_fov;
      uniform float u_aspect;
      
      // Black hole uniforms
      uniform float u_blackHoleMass;
      uniform vec3 u_blackHolePos;
      uniform bool u_enablePhysics;
      
      // Render settings
      uniform int u_maxSteps;
      uniform float u_stepSize;
      uniform float u_escapeRadius;
      
      // Constants
      const float PI = 3.14159265359;
      const float EPSILON = 0.001;
      
      // Schwarzschild radius
      float getSchwarzschildRadius(float mass) {
        return 2.0 * mass; // In geometrized units
      }
      
      // Convert Cartesian to spherical coordinates
      vec3 cartesianToSpherical(vec3 pos) {
        float r = length(pos);
        float theta = acos(pos.z / r);
        float phi = atan(pos.y, pos.x);
        return vec3(r, theta, phi);
      }
      
      // Convert spherical to Cartesian coordinates
      vec3 sphericalToCartesian(float r, float theta, float phi) {
        return vec3(
          r * sin(theta) * cos(phi),
          r * sin(theta) * sin(phi),
          r * cos(theta)
        );
      }
      
      // Calculate Christoffel symbols for Schwarzschild metric
      void getChristoffelSymbols(float r, float theta, float rs, out float gamma[64]) {
        // Initialize array
        for(int i = 0; i < 64; i++) {
          gamma[i] = 0.0;
        }
        
        float factor = 1.0 - rs / r;
        
        // Non-zero Christoffel symbols (flattened 4x4x4 array)
        // gamma[mu][nu][sigma] = gamma[mu*16 + nu*4 + sigma]
        
        // Γ^t_tr = Γ^t_rt
        gamma[1] = gamma[4] = rs / (2.0 * r * r * factor);
        
        // Γ^r_tt
        gamma[16] = rs * factor / (2.0 * r * r);
        
        // Γ^r_rr
        gamma[21] = -rs / (2.0 * r * (r - rs));
        
        // Γ^r_θθ
        gamma[26] = -(r - rs);
        
        // Γ^r_φφ
        gamma[31] = -(r - rs) * sin(theta) * sin(theta);
        
        // Γ^θ_rθ = Γ^θ_θr
        gamma[41] = gamma[42] = 1.0 / r;
        
        // Γ^θ_φφ
        gamma[47] = -sin(theta) * cos(theta);
        
        // Γ^φ_rφ = Γ^φ_φr
        gamma[57] = gamma[59] = 1.0 / r;
        
        // Γ^φ_θφ = Γ^φ_φθ
        gamma[58] = gamma[62] = cos(theta) / sin(theta);
      }
      
      // Calculate geodesic acceleration
      vec4 calculateAcceleration(vec4 position, vec4 momentum, float rs) {
        float r = position.y; // r coordinate
        float theta = position.z; // theta coordinate
        
        float gamma[64];
        getChristoffelSymbols(r, theta, rs, gamma);
        
        vec4 acceleration = vec4(0.0);
        
        // Calculate acceleration for each coordinate
        for(int mu = 0; mu < 4; mu++) {
          float acc = 0.0;
          for(int nu = 0; nu < 4; nu++) {
            for(int sigma = 0; sigma < 4; sigma++) {
              int index = mu * 16 + nu * 4 + sigma;
              acc -= gamma[index] * momentum[nu] * momentum[sigma];
            }
          }
          acceleration[mu] = acc;
        }
        
        return acceleration;
      }
      
      // RK4 integration step
      void rk4Step(inout vec4 position, inout vec4 momentum, float h, float rs) {
        // k1
        vec4 k1_pos = momentum;
        vec4 k1_mom = calculateAcceleration(position, momentum, rs);
        
        // k2
        vec4 pos2 = position + k1_pos * (h * 0.5);
        vec4 mom2 = momentum + k1_mom * (h * 0.5);
        vec4 k2_pos = mom2;
        vec4 k2_mom = calculateAcceleration(pos2, mom2, rs);
        
        // k3
        vec4 pos3 = position + k2_pos * (h * 0.5);
        vec4 mom3 = momentum + k2_mom * (h * 0.5);
        vec4 k3_pos = mom3;
        vec4 k3_mom = calculateAcceleration(pos3, mom3, rs);
        
        // k4
        vec4 pos4 = position + k3_pos * h;
        vec4 mom4 = momentum + k3_mom * h;
        vec4 k4_pos = mom4;
        vec4 k4_mom = calculateAcceleration(pos4, mom4, rs);
        
        // Combine results
        position += (k1_pos + 2.0*k2_pos + 2.0*k3_pos + k4_pos) * (h / 6.0);
        momentum += (k1_mom + 2.0*k2_mom + 2.0*k3_mom + k4_mom) * (h / 6.0);
      }
      
      // Fast approximation for real-time performance
      vec3 fastBlackHoleTrace(vec3 rayOrigin, vec3 rayDir) {
        vec3 relativePos = rayOrigin - u_blackHolePos;
        float rs = getSchwarzschildRadius(u_blackHoleMass);
        
        // Simple gravitational deflection approximation
        float distance = length(relativePos);
        
        if (distance < rs * 1.01) {
          return vec3(0.0); // Hit event horizon
        }
        
        // Approximate light bending
        float deflectionStrength = (rs * rs) / (distance * distance);
        vec3 toBlackHole = normalize(-relativePos);
        
        // Bend ray towards black hole
        vec3 bentRay = normalize(rayDir + toBlackHole * deflectionStrength * 0.1);
        
        // Check for accretion disk intersection
        float diskInner = rs * 3.0;
        float diskOuter = rs * 20.0;
        
        // Simple disk intersection
        float t = -relativePos.y / bentRay.y;
        if (t > 0.0) {
          vec3 hitPoint = relativePos + bentRay * t;
          float hitDistance = length(hitPoint.xz);
          
          if (hitDistance >= diskInner && hitDistance <= diskOuter) {
            // Accretion disk color based on distance
            float temp = 1.0 - (hitDistance - diskInner) / (diskOuter - diskInner);
            return vec3(1.0 * temp, 0.6 * temp, 0.2 * temp);
          }
        }
        
        // Background stars
        float starNoise = sin(bentRay.x * 100.0 + bentRay.y * 150.0 + bentRay.z * 200.0);
        if (starNoise > 0.99) {
          return vec3(0.8, 0.8, 1.0);
        }
        
        return vec3(0.0, 0.0, 0.02); // Dark background
      }
      
      // Full physics integration (slower but accurate)
      vec3 physicsBlackHoleTrace(vec3 rayOrigin, vec3 rayDir) {
        vec3 relativePos = rayOrigin - u_blackHolePos;
        float rs = getSchwarzschildRadius(u_blackHoleMass);
        
        // Convert to spherical coordinates
        vec3 spherical = cartesianToSpherical(relativePos);
        
        // Initial spacetime position (t, r, θ, φ)
        vec4 position = vec4(0.0, spherical.x, spherical.y, spherical.z);
        
        // Convert ray direction to 4-momentum (simplified)
        vec3 er = normalize(relativePos);
        float dr_dt = dot(rayDir, er);
        
        // Simplified momentum calculation
        float dt_dt = sqrt(abs(dr_dt * dr_dt / (1.0 - rs / spherical.x) + 1.0));
        vec4 momentum = vec4(dt_dt, dr_dt, 0.0, 0.0);
        
        // Integrate geodesic
        for(int i = 0; i < u_maxSteps; i++) {
          float r = position.y;
          
          // Check termination conditions
          if (r <= rs * 1.01) {
            return vec3(0.0); // Hit event horizon
          }
          
          if (r > u_escapeRadius) {
            // Escaped - sample background
            vec3 finalDir = sphericalToCartesian(1.0, position.z, position.w);
            float starNoise = sin(finalDir.x * 100.0 + finalDir.y * 150.0 + finalDir.z * 200.0);
            if (starNoise > 0.99) {
              return vec3(0.8, 0.8, 1.0);
            }
            return vec3(0.0, 0.0, 0.02);
          }
          
          // Perform integration step
          rk4Step(position, momentum, u_stepSize, rs);
        }
        
        return vec3(0.0, 0.0, 0.02); // Background
      }
      
      void main() {
        // Calculate ray direction from camera
        vec3 forward = normalize(u_cameraTarget - u_cameraPos);
        vec3 right = normalize(cross(forward, u_cameraUp));
        vec3 up = normalize(cross(right, forward));
        
        // Convert screen coordinates to ray direction
        vec2 screenPos = (v_texCoord - 0.5) * 2.0;
        screenPos.x *= u_aspect;
        
        float fovScale = tan(u_fov * 0.5);
        vec3 rayDir = normalize(
          right * screenPos.x * fovScale +
          up * screenPos.y * fovScale +
          forward
        );
        
        vec3 color;
        if (u_enablePhysics) {
          color = physicsBlackHoleTrace(u_cameraPos, rayDir);
        } else {
          color = fastBlackHoleTrace(u_cameraPos, rayDir);
        }
        
        // Check for grid intersection
        float t = -u_cameraPos.y / rayDir.y;
        if (t > 0.0 && rayDir.y < 0.0) {
          vec3 gridPoint = u_cameraPos + rayDir * t;
          vec2 gridCoord = gridPoint.xz;
          
          // Grid lines
          vec2 grid = abs(fract(gridCoord) - 0.5);
          float lineWidth = 0.02;
          if (grid.x < lineWidth || grid.y < lineWidth) {
            color = mix(color, vec3(1.0), 0.8);
          }
        }
        
        fragColor = vec4(color, 1.0);
      }
    `;

    const vertexShader = this.createShader(
      this.gl.VERTEX_SHADER,
      vertexShaderSource
    );
    const fragmentShader = this.createShader(
      this.gl.FRAGMENT_SHADER,
      fragmentShaderSource
    );

    this.computeProgram = this.createProgram(vertexShader, fragmentShader);
  }

  private createDisplayShader(): void {
    const vertexShaderSource = `#version 300 es
      in vec2 a_position;
      out vec2 v_texCoord;
      
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
        v_texCoord = (a_position + 1.0) * 0.5;
      }
    `;

    const fragmentShaderSource = `#version 300 es
      precision highp float;
      
      in vec2 v_texCoord;
      out vec4 fragColor;
      
      uniform sampler2D u_texture;
      
      void main() {
        fragColor = texture(u_texture, v_texCoord);
      }
    `;

    const vertexShader = this.createShader(
      this.gl.VERTEX_SHADER,
      vertexShaderSource
    );
    const fragmentShader = this.createShader(
      this.gl.FRAGMENT_SHADER,
      fragmentShaderSource
    );

    this.displayProgram = this.createProgram(vertexShader, fragmentShader);
  }

  private createShader(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) {
      throw new Error("Failed to create shader");
    }

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader);
      this.gl.deleteShader(shader);
      throw new Error("Shader compilation error: " + info);
    }

    return shader;
  }

  private createProgram(
    vertexShader: WebGLShader,
    fragmentShader: WebGLShader
  ): WebGLProgram {
    const program = this.gl.createProgram();
    if (!program) {
      throw new Error("Failed to create program");
    }

    this.gl.attachShader(program, vertexShader);
    this.gl.attachShader(program, fragmentShader);
    this.gl.linkProgram(program);

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(program);
      this.gl.deleteProgram(program);
      throw new Error("Program linking error: " + info);
    }

    return program;
  }

  private createOutputTexture(): void {
    this.outputTexture = this.gl.createTexture();
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.outputTexture);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA32F,
      this.textureWidth,
      this.textureHeight,
      0,
      this.gl.RGBA,
      this.gl.FLOAT,
      null
    );
    this.gl.texParameteri(
      this.gl.TEXTURE_2D,
      this.gl.TEXTURE_MIN_FILTER,
      this.gl.NEAREST
    );
    this.gl.texParameteri(
      this.gl.TEXTURE_2D,
      this.gl.TEXTURE_MAG_FILTER,
      this.gl.NEAREST
    );
  }

  private createFramebuffer(): void {
    this.framebuffer = this.gl.createFramebuffer();
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.framebuffer);
    this.gl.framebufferTexture2D(
      this.gl.FRAMEBUFFER,
      this.gl.COLOR_ATTACHMENT0,
      this.gl.TEXTURE_2D,
      this.outputTexture,
      0
    );
  }

  public render(
    cameraPos: [number, number, number],
    cameraTarget: [number, number, number],
    cameraUp: [number, number, number],
    fov: number,
    aspect: number,
    blackHoleMass: number,
    blackHolePos: [number, number, number],
    enablePhysics: boolean = false,
    maxSteps: number = 100,
    stepSize: number = 0.1
  ): void {
    if (!this.computeProgram) return;

    const gl = this.gl;

    // Create quad geometry
    const positions = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    // Render to texture
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.textureWidth, this.textureHeight);

    gl.useProgram(this.computeProgram);

    // Set uniforms
    const cameraPos_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_cameraPos"
    );
    const cameraTarget_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_cameraTarget"
    );
    const cameraUp_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_cameraUp"
    );
    const fov_loc = gl.getUniformLocation(this.computeProgram, "u_fov");
    const aspect_loc = gl.getUniformLocation(this.computeProgram, "u_aspect");
    const blackHoleMass_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_blackHoleMass"
    );
    const blackHolePos_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_blackHolePos"
    );
    const enablePhysics_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_enablePhysics"
    );
    const maxSteps_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_maxSteps"
    );
    const stepSize_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_stepSize"
    );
    const escapeRadius_loc = gl.getUniformLocation(
      this.computeProgram,
      "u_escapeRadius"
    );

    gl.uniform3fv(cameraPos_loc, cameraPos);
    gl.uniform3fv(cameraTarget_loc, cameraTarget);
    gl.uniform3fv(cameraUp_loc, cameraUp);
    gl.uniform1f(fov_loc, fov);
    gl.uniform1f(aspect_loc, aspect);
    gl.uniform1f(blackHoleMass_loc, blackHoleMass);
    gl.uniform3fv(blackHolePos_loc, blackHolePos);
    gl.uniform1i(enablePhysics_loc, enablePhysics ? 1 : 0);
    gl.uniform1i(maxSteps_loc, maxSteps);
    gl.uniform1f(stepSize_loc, stepSize);
    gl.uniform1f(escapeRadius_loc, 100.0);

    // Set up vertex attributes
    const position_loc = gl.getAttribLocation(
      this.computeProgram,
      "a_position"
    );
    gl.enableVertexAttribArray(position_loc);
    gl.vertexAttribPointer(position_loc, 2, gl.FLOAT, false, 0, 0);

    // Draw
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Display result
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    if (this.displayProgram) {
      gl.useProgram(this.displayProgram);
      gl.bindTexture(gl.TEXTURE_2D, this.outputTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  public setResolution(width: number, height: number): void {
    this.textureWidth = width;
    this.textureHeight = height;
    this.canvas.width = width;
    this.canvas.height = height;

    // Recreate texture with new size
    this.createOutputTexture();
    this.createFramebuffer();
  }

  public dispose(): void {
    // Clean up WebGL resources
    if (this.outputTexture) {
      this.gl.deleteTexture(this.outputTexture);
    }
    if (this.framebuffer) {
      this.gl.deleteFramebuffer(this.framebuffer);
    }
    if (this.computeProgram) {
      this.gl.deleteProgram(this.computeProgram);
    }
    if (this.displayProgram) {
      this.gl.deleteProgram(this.displayProgram);
    }
  }
}
