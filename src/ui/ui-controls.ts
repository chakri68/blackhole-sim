import { RayTracer } from "../rendering/ray-tracer";
import { CameraControls } from "../controls/camera-controls";

export class UIControls {
  private rayTracer: RayTracer;
  private cameraControls: CameraControls;
  private container: HTMLElement;

  constructor(rayTracer: RayTracer, cameraControls: CameraControls) {
    this.rayTracer = rayTracer;
    this.cameraControls = cameraControls;
    this.container = this.createControlPanel();
    document.body.appendChild(this.container);
  }

  private createControlPanel(): HTMLElement {
    const panel = document.createElement("div");
    panel.id = "control-panel";
    panel.style.cssText = `
      position: fixed;
      top: 10px;
      left: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 15px;
      border-radius: 8px;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      z-index: 1000;
      min-width: 250px;
    `;

    // Title
    const title = document.createElement("h3");
    title.textContent = "Physics Black Hole Simulator";
    title.style.margin = "0 0 15px 0";
    title.style.color = "#fff";
    panel.appendChild(title);

    // Resolution controls
    const resolutionSection = this.createSection("Resolution");
    const resolutionSelect = this.createSelect(
      "resolution",
      [
        { value: "400x300", text: "400x300 (Low)" },
        { value: "800x600", text: "800x600 (Medium)" },
        { value: "1200x900", text: "1200x900 (High)" },
        { value: "1600x1200", text: "1600x1200 (Ultra)" },
      ],
      "800x600"
    );

    resolutionSelect.addEventListener("change", (e) => {
      const target = e.target as HTMLSelectElement;
      const [width, height] = target.value.split("x").map(Number);
      this.rayTracer.setResolution(width, height);
      this.rayTracer.render();
    });

    resolutionSection.appendChild(resolutionSelect);
    panel.appendChild(resolutionSection);

    // Camera controls info
    const controlsSection = this.createSection("Camera Controls");
    const controlsInfo = document.createElement("div");
    controlsInfo.innerHTML = `
      <div style="margin-bottom: 5px;"><strong>Movement:</strong></div>
      <div>W/A/S/D - Move forward/left/back/right</div>
      <div>Q/E - Move down/up</div>
      <div>Mouse - Look around (drag)</div>
      <div>Scroll - Zoom in/out</div>
    `;
    controlsInfo.style.fontSize = "11px";
    controlsInfo.style.lineHeight = "1.4";
    controlsSection.appendChild(controlsInfo);
    panel.appendChild(controlsSection);

    // Movement speed
    const speedSection = this.createSection("Movement Speed");
    const speedSlider = this.createSlider("speed", 0.01, 1.0, 0.1, 0.01);
    speedSlider.addEventListener("input", (e) => {
      const target = e.target as HTMLInputElement;
      this.cameraControls.setMovementSpeed(parseFloat(target.value));
    });
    speedSection.appendChild(speedSlider);
    panel.appendChild(speedSection);

    // Black hole controls
    const blackHoleSection = this.createSection("Black Hole Physics");

    // GPU acceleration toggle (if available)
    if (this.rayTracer.isGPUAvailable()) {
      const gpuToggle = this.createCheckbox(
        "gpu",
        "Enable GPU Acceleration ⚡",
        true
      );
      gpuToggle.addEventListener("change", () => {
        this.rayTracer.toggleGPUAcceleration();
        this.rayTracer.render();
      });
      blackHoleSection.appendChild(gpuToggle);
    }

    // Physics black hole toggle
    const physicsToggle = this.createCheckbox(
      "physics",
      "Enable Physics-Based Black Hole",
      true
    );
    physicsToggle.addEventListener("change", () => {
      this.rayTracer.togglePhysicsBlackHole();
      this.rayTracer.render();
    });
    blackHoleSection.appendChild(physicsToggle);

    // Black hole mass slider
    const massSection = document.createElement("div");
    massSection.style.marginTop = "10px";
    const massLabel = document.createElement("div");
    massLabel.textContent = "Black Hole Mass (Solar Masses)";
    massLabel.style.cssText =
      "font-size: 11px; color: #ccc; margin-bottom: 5px;";

    const massSlider = this.createSlider("mass", 0.1, 10.0, 1.0, 0.1);
    massSlider.addEventListener("input", (e) => {
      const target = e.target as HTMLInputElement;
      this.rayTracer.setBlackHoleMass(parseFloat(target.value));
      this.rayTracer.render();
    });

    massSection.appendChild(massLabel);
    massSection.appendChild(massSlider);
    blackHoleSection.appendChild(massSection);

    // Legacy deflection toggle (for comparison)
    const deflectionToggle = this.createCheckbox(
      "deflection",
      "Enable Legacy Deflection",
      false
    );
    deflectionToggle.addEventListener("change", () => {
      this.rayTracer.toggleBlackHoleDeflection();
      this.rayTracer.render();
    });
    blackHoleSection.appendChild(deflectionToggle);

    panel.appendChild(blackHoleSection);

    // Performance section
    const performanceSection = this.createSection("Performance");

    // Quick preset buttons
    const presetContainer = document.createElement("div");
    presetContainer.style.cssText = `
      margin-bottom: 10px;
      display: flex;
      gap: 5px;
    `;

    const fastButton = this.createButton("Fast Mode", "#28a745");
    fastButton.addEventListener("click", () => {
      const resolutionSelect = document.getElementById(
        "resolution"
      ) as HTMLSelectElement;
      if (resolutionSelect) resolutionSelect.value = "400x300";
      this.rayTracer.setResolution(400, 300);
      this.rayTracer.toggleGPUAcceleration(); // Enable GPU
      this.rayTracer.render();
    });

    const qualityButton = this.createButton("Quality Mode", "#17a2b8");
    qualityButton.addEventListener("click", () => {
      const resolutionSelect = document.getElementById(
        "resolution"
      ) as HTMLSelectElement;
      if (resolutionSelect) resolutionSelect.value = "800x600";
      this.rayTracer.setResolution(800, 600);
      this.rayTracer.render();
    });

    presetContainer.appendChild(fastButton);
    presetContainer.appendChild(qualityButton);
    performanceSection.appendChild(presetContainer);

    panel.appendChild(performanceSection);

    // Render button
    const renderButton = document.createElement("button");
    renderButton.textContent = "Re-render Scene";
    renderButton.style.cssText = `
      width: 100%;
      padding: 8px;
      margin-top: 15px;
      background: #4CAF50;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    `;
    renderButton.addEventListener("click", () => {
      this.rayTracer.render();
    });
    renderButton.addEventListener("mouseenter", () => {
      renderButton.style.background = "#45a049";
    });
    renderButton.addEventListener("mouseleave", () => {
      renderButton.style.background = "#4CAF50";
    });
    panel.appendChild(renderButton);

    // Performance info
    const perfSection = this.createSection("Performance");
    const perfInfo = document.createElement("div");
    perfInfo.id = "perf-info";
    perfInfo.style.fontSize = "11px";
    perfInfo.textContent = "Render time will appear here";
    perfSection.appendChild(perfInfo);
    panel.appendChild(perfSection);

    return panel;
  }

  private createSection(title: string): HTMLElement {
    const section = document.createElement("div");
    section.style.marginBottom = "12px";

    const titleElement = document.createElement("div");
    titleElement.textContent = title;
    titleElement.style.cssText = `
      font-weight: bold;
      margin-bottom: 5px;
      color: #ccc;
      font-size: 11px;
      text-transform: uppercase;
    `;

    section.appendChild(titleElement);
    return section;
  }

  private createSelect(
    id: string,
    options: { value: string; text: string }[],
    defaultValue: string
  ): HTMLSelectElement {
    const select = document.createElement("select");
    select.id = id;
    select.style.cssText = `
      width: 100%;
      padding: 4px;
      background: #333;
      color: white;
      border: 1px solid #555;
      border-radius: 3px;
      font-size: 11px;
    `;

    options.forEach((option) => {
      const optionElement = document.createElement("option");
      optionElement.value = option.value;
      optionElement.textContent = option.text;
      if (option.value === defaultValue) {
        optionElement.selected = true;
      }
      select.appendChild(optionElement);
    });

    return select;
  }

  private createSlider(
    id: string,
    min: number,
    max: number,
    value: number,
    step: number
  ): HTMLInputElement {
    const container = document.createElement("div");

    const slider = document.createElement("input");
    slider.type = "range";
    slider.id = id;
    slider.min = min.toString();
    slider.max = max.toString();
    slider.value = value.toString();
    slider.step = step.toString();
    slider.style.cssText = `
      width: 100%;
      margin: 5px 0;
    `;

    const valueDisplay = document.createElement("span");
    valueDisplay.textContent = value.toString();
    valueDisplay.style.cssText = `
      font-size: 11px;
      color: #ccc;
    `;

    slider.addEventListener("input", () => {
      valueDisplay.textContent = slider.value;
    });

    container.appendChild(slider);
    container.appendChild(valueDisplay);

    return slider;
  }

  private createCheckbox(
    id: string,
    label: string,
    checked: boolean
  ): HTMLElement {
    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.alignItems = "center";
    container.style.gap = "8px";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = id;
    checkbox.checked = checked;
    checkbox.style.transform = "scale(1.2)";

    const labelElement = document.createElement("label");
    labelElement.htmlFor = id;
    labelElement.textContent = label;
    labelElement.style.cssText = `
      font-size: 11px;
      color: #ccc;
      cursor: pointer;
      user-select: none;
    `;

    container.appendChild(checkbox);
    container.appendChild(labelElement);

    return container;
  }

  private createButton(text: string, color: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.textContent = text;
    button.style.cssText = `
      padding: 6px 12px;
      margin: 2px;
      background: ${color};
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 11px;
      flex: 1;
    `;

    button.addEventListener("mouseenter", () => {
      button.style.filter = "brightness(1.1)";
    });

    button.addEventListener("mouseleave", () => {
      button.style.filter = "brightness(1)";
    });

    return button;
  }
}
