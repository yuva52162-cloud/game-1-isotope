"use strict";

(() => {
  const canvas = document.querySelector("#game-canvas");
  const context = canvas.getContext("2d");
  const scoreElement = document.querySelector("#score");
  const targetAreaElement = document.querySelector("#target-area");
  const remainingAreaElement = document.querySelector("#remaining-area");
  const livesElement = document.querySelector("#lives");
  const thermalReadout = document.querySelector("#thermal-readout");
  const temperaturePhaseElement = document.querySelector("#temperature-phase");
  const temperatureValueElement = document.querySelector("#temperature-value");
  const temperatureExplanationElement = document.querySelector("#temperature-explanation");
  const thermalMeterFill = document.querySelector("#thermal-meter-fill");
  const gameLevelLabel = document.querySelector("#game-level-label");
  const instructionsPlayLabel = document.querySelector("#instructions-play-label");
  const overlay = document.querySelector("#game-overlay");
  const menuScreen = document.querySelector("#menu-screen");
  const instructionsScreen = document.querySelector("#instructions-screen");
  const objectiveStatus = document.querySelector("#objective-status");
  const traceButton = document.querySelector("#trace-button");
  const menuEyebrow = document.querySelector("#menu-eyebrow");
  const menuCopy = document.querySelector("#menu-copy");
  const menuPanel = document.querySelector("#menu-panel");
  const completionBanner = document.querySelector("#completion-banner");
  const completionBannerLabel = document.querySelector("#completion-banner-label");
  const resultSummary = document.querySelector("#result-summary");
  const resultAreaElement = document.querySelector("#result-area");
  const resultTargetElement = document.querySelector("#result-target");
  const resultScoreElement = document.querySelector("#result-score");
  const playButton = document.querySelector("#play-button");
  const playButtonLabel = document.querySelector("#play-button-label");
  const nextLevelButton = document.querySelector("#next-level-button");
  const nextLevelLabel = document.querySelector("#next-level-label");
  const instructionsButton = document.querySelector("#instructions-button");
  const instructionsPlayButton = document.querySelector("#instructions-play-button");
  const backButton = document.querySelector("#back-button");
  const levelButtons = document.querySelectorAll("[data-level]");
  const tutorialObjectives = document.querySelector("#tutorial-objectives");
  const tutorialObjectiveItems = tutorialObjectives.querySelectorAll("[data-tutorial-step]");
  const tutorialTerritoryDetail = document.querySelector("#tutorial-territory-detail");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const world = { width: 800, height: 450 };
  const grid = { columns: 18, rows: 10, cellSize: 32, left: 112, top: 45 };
  const thermalCycle = {
    duration: 18,
    coolEnd: 5,
    warmEnd: 9,
    contractEnd: 13,
    warmTemperature: 30,
    peakTemperature: 38,
    contractedScale: 0.82,
  };
  const levels = {
    calibration: { targetColumns: 7, traces: 5 },
    containment: { targetColumns: 8, traces: 4 },
    critical: { targetColumns: 9, traces: 3 },
  };
  const levelNames = {
    calibration: "TERRITORY CALIBRATION",
    containment: "FIELD CONTAINMENT",
    critical: "CRITICAL MASS",
  };
  const levelKeys = Object.keys(levels);
  const progressStorageKey = "isotope-lab-level-02-unlocked";
  const unlockedLevels = new Set(["calibration", "critical"]);
  try {
    if (window.localStorage.getItem(progressStorageKey) === "true") {
      unlockedLevels.add("containment");
    }
  } catch (error) {
    console.warn("Level progress could not be loaded from local storage.", error);
  }
  const keyDirections = {
    ArrowLeft: [-1, 0],
    a: [-1, 0],
    ArrowRight: [1, 0],
    d: [1, 0],
    ArrowUp: [0, -1],
    w: [0, -1],
    ArrowDown: [0, 1],
    s: [0, 1],
  };
  const heldKeys = new Set();
  const backgroundStars = Array.from({ length: 75 }, () => ({
    x: Math.random() * world.width,
    y: Math.random() * world.height,
    radius: Math.random() * 1.4 + 0.3,
    alpha: Math.random() * 0.6 + 0.15,
  }));
  const isotopeColors = ["#70efff", "#83aaff", "#a4ffe2", "#ffd08b"];
  const isotopeParticles = Array.from({ length: 22 }, () => ({
    x: Math.random() * world.width,
    y: Math.random() * world.height,
    vx: (Math.random() - 0.5) * 9,
    vy: -2 - Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    radius: 1 + Math.random() * 1.5,
    age: Math.random() * 7,
    lifetime: 8 + Math.random() * 7,
    color: isotopeColors[Math.floor(Math.random() * isotopeColors.length)],
    trail: [],
  }));
  const decaySparks = [];
  const state = {
    mode: "ready",
    lastFrame: 0,
    moveTimer: 0,
    lastDirection: null,
    wheelRemainder: 0,
    pointerActive: false,
    pointerMovedDuringPress: false,
    elapsed: 0,
    thermalElapsed: 0,
    contractionScale: 1,
    temperatureC: 18,
    thermalPhase: "cool",
    thermalPhaseLabel: "COOL / STABLE",
    wheelRotation: 0,
    tutorialStep: 0,
    selectedLevel: "calibration",
    cursor: { column: 11, row: 0 },
    visualCursor: { column: 11, row: 0 },
    trace: [],
    isTracing: false,
    tracesRemaining: levels.calibration.traces,
    claimedCells: new Set(),
    targetCells: new Set(),
    territoryPercent: 0,
    statusMessage: "Level 01 target: claim the highlighted territory",
  };

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    const scale = Math.min(canvas.width / world.width, canvas.height / world.height);
    const offsetX = (canvas.width - world.width * scale) / 2;
    const offsetY = (canvas.height - world.height * scale) / 2;
    context.setTransform(
      scale,
      0,
      0,
      scale,
      offsetX,
      offsetY,
    );
    draw();
  }

  function updateHud() {
    const targetArea = levels[state.selectedLevel].targetColumns * grid.rows;
    const targetCells =
      state.targetCells.size === targetArea ? [...state.targetCells] : [];
    const claimedTargetCells = targetCells.filter((key) => state.claimedCells.has(key)).length;
    const remainingTargetCells = targetArea - claimedTargetCells;
    scoreElement.textContent = `${String(state.territoryPercent).padStart(2, "0")}%`;
    targetAreaElement.textContent = `${claimedTargetCells}/${targetArea}`;
    remainingAreaElement.textContent = String(remainingTargetCells);
    livesElement.textContent = String(state.tracesRemaining).padStart(2, "0");
    objectiveStatus.textContent = state.statusMessage;
    traceButton.textContent = state.isTracing ? "Cancel trace" : "Begin trace";
    traceButton.disabled = state.mode !== "playing";
    updateTutorial(remainingTargetCells);
  }

  function updateTutorial(remainingTargetCells) {
    const enabled =
      state.selectedLevel === "calibration" &&
      state.mode !== "ready" &&
      state.tutorialStep >= 0;
    tutorialObjectives.hidden = !enabled;
    if (!enabled) return;

    tutorialObjectiveItems.forEach((item, index) => {
      const completed = state.tutorialStep >= 3 || index < state.tutorialStep;
      item.classList.toggle("is-active", state.tutorialStep === index);
      item.classList.toggle("is-complete", completed);
      if (state.tutorialStep === index) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });

    if (state.tutorialStep >= 3) {
      tutorialTerritoryDetail.textContent = "All target cells secured";
    } else if (state.tutorialStep >= 2) {
      tutorialTerritoryDetail.textContent = `${remainingTargetCells} target cells left to claim`;
    } else {
      tutorialTerritoryDetail.textContent = `Secure all ${levels.calibration.targetColumns * grid.rows} target cells`;
    }
  }

  function updateLevelAvailability() {
    for (const button of levelButtons) {
      const levelKey = button.dataset.level;
      const unlocked = unlockedLevels.has(levelKey);
      button.disabled = !unlocked;
      button.classList.toggle("is-locked", !unlocked);
      button.setAttribute("aria-disabled", String(!unlocked));
      const status = button.querySelector("[data-level-status]");
      if (status) {
        status.textContent = levelKey === "containment"
          ? unlocked ? "UNLOCKED" : "LOCKED"
          : "";
      }
    }
  }

  function unlockLevel(levelKey) {
    if (unlockedLevels.has(levelKey)) return false;
    unlockedLevels.add(levelKey);
    if (levelKey === "containment") {
      try {
        window.localStorage.setItem(progressStorageKey, "true");
      } catch (error) {
        console.warn("Level progress could not be saved to local storage.", error);
      }
    }
    updateLevelAvailability();
    return true;
  }

  function updateResultSummary() {
    const totalCells = grid.columns * grid.rows;
    const claimedTargetCells = [...state.targetCells].filter((key) => state.claimedCells.has(key)).length;
    resultAreaElement.textContent = `${state.claimedCells.size}/${totalCells}`;
    resultTargetElement.textContent = `${claimedTargetCells}/${state.targetCells.size}`;
    resultScoreElement.textContent = `${String(state.territoryPercent).padStart(2, "0")}%`;
  }

  function getThermalReading(elapsed) {
    const time = elapsed % thermalCycle.duration;
    const smooth = (progress) => progress * progress * (3 - 2 * progress);
    if (time < thermalCycle.coolEnd) {
      return {
        phase: "cool",
        label: "COOL / STABLE",
        temperature: 18,
        scale: 1,
        explanation: "Cool phase: the grid is stable at full size.",
      };
    }
    if (time < thermalCycle.warmEnd) {
      const progress = smooth(
        (time - thermalCycle.coolEnd) / (thermalCycle.warmEnd - thermalCycle.coolEnd),
      );
      return {
        phase: "warming",
        label: "WARMING",
        temperature: 18 + (thermalCycle.warmTemperature - 18) * progress,
        scale: 1,
        explanation: "Warming phase: temperature rises while the grid stays expanded.",
      };
    }
    if (time < thermalCycle.contractEnd) {
      const progress = smooth(
        (time - thermalCycle.warmEnd) / (thermalCycle.contractEnd - thermalCycle.warmEnd),
      );
      return {
        phase: "contracting",
        label: "CONTRACTING",
        temperature: thermalCycle.warmTemperature +
          (thermalCycle.peakTemperature - thermalCycle.warmTemperature) * progress,
        scale: 1 - (1 - thermalCycle.contractedScale) * progress,
        explanation: "Contraction phase: the grid narrows to 82%; territory math stays unchanged.",
      };
    }
    const progress = smooth(
      (time - thermalCycle.contractEnd) / (thermalCycle.duration - thermalCycle.contractEnd),
    );
    return {
      phase: "recovery",
      label: "RECOVERY",
      temperature: thermalCycle.peakTemperature - (thermalCycle.peakTemperature - 18) * progress,
      scale: thermalCycle.contractedScale + (1 - thermalCycle.contractedScale) * progress,
      explanation: "Recovery phase: the grid re-expands as the temperature cools.",
    };
  }

  function updateThermalHud() {
    const reading = getThermalReading(state.thermalElapsed);
    state.contractionScale = reading.scale;
    state.temperatureC = reading.temperature;
    state.thermalPhase = reading.phase;
    state.thermalPhaseLabel = reading.label;
    const temperatureText = `${Math.round(reading.temperature)}°C`;
    if (temperatureValueElement.textContent !== temperatureText) {
      temperatureValueElement.textContent = temperatureText;
    }
    if (temperaturePhaseElement.textContent !== reading.label) {
      temperaturePhaseElement.textContent = reading.label;
      temperatureExplanationElement.textContent = reading.explanation;
      thermalReadout.dataset.phase = reading.phase;
    }
    thermalMeterFill.style.transform =
      `scaleX(${(reading.temperature - 18) / (thermalCycle.peakTemperature - 18)})`;
  }

  function getTargetPercent(levelKey = state.selectedLevel) {
    return Math.round((levels[levelKey].targetColumns / grid.columns) * 100);
  }

  function getLevelDescription(levelKey = state.selectedLevel) {
    const targetPercent = getTargetPercent(levelKey);
    return levelKey === "calibration"
      ? `Three field objectives teach alignment, boundary tracing, and securing ${targetPercent}% territory.`
      : `Trace the marked strip and claim ${targetPercent}% of the isotope grid.`;
  }

  function getLevelNumber(levelKey = state.selectedLevel) {
    return String(levelKeys.indexOf(levelKey) + 1).padStart(2, "0");
  }

  function getStartMarker(levelKey = state.selectedLevel) {
    return { column: grid.columns - levels[levelKey].targetColumns, row: 0 };
  }

  function showOverlay(kind) {
    menuScreen.hidden = false;
    instructionsScreen.hidden = true;
    const isResult = kind === "won" || kind === "over";
    resultSummary.hidden = !isResult;
    completionBanner.hidden = kind !== "won";
    menuPanel.classList.toggle("is-complete", kind === "won");
    nextLevelButton.hidden = !(
      kind === "won" &&
      state.selectedLevel === "calibration" &&
      unlockedLevels.has("containment")
    );
    if (isResult) updateResultSummary();

    if (kind === "won") {
      completionBannerLabel.textContent = state.selectedLevel === "calibration"
        ? "LEVEL 02 UNLOCKED"
        : "TARGET TERRITORY SECURED";
      menuEyebrow.textContent = state.selectedLevel === "calibration"
        ? "LEVEL 02 UNLOCKED"
        : "TARGET TERRITORY SECURED";
      menuCopy.textContent = state.selectedLevel === "calibration"
        ? `Training complete: ${state.targetCells.size}/${state.targetCells.size} target cells secured. Final territory score: ${state.territoryPercent}%.`
        : `Excellent survey. You claimed ${state.territoryPercent}% of the isotope grid. Level ${getLevelNumber()} is complete.`;
      playButtonLabel.textContent = `Restart Level ${getLevelNumber()}`;
      nextLevelLabel.textContent = "Continue to Level 02";
    } else if (kind === "over") {
      menuEyebrow.textContent = "TRACE LIMIT REACHED";
      menuCopy.textContent =
        `Target progress: ${resultTargetElement.textContent} cells. Final territory score: ${state.territoryPercent}%. Restart to try again.`;
      playButtonLabel.textContent = `Restart Level ${getLevelNumber()}`;
    } else {
      const levelNumber = getLevelNumber();
      menuEyebrow.textContent = `PLANIMETER RIG // LEVEL ${levelNumber}`;
      menuCopy.textContent = getLevelDescription();
      playButtonLabel.textContent = `Start level ${levelNumber}`;
    }
    overlay.classList.remove("is-hidden");
  }

  function startGame() {
    state.mode = "playing";
    const levelNumber = getLevelNumber();
    gameLevelLabel.textContent = `LEVEL ${levelNumber} // ${levelNames[state.selectedLevel]}`;
    state.thermalElapsed = 0;
    state.tracesRemaining = levels[state.selectedLevel].traces;
    state.claimedCells.clear();
    state.targetCells.clear();
    state.territoryPercent = 0;
    state.isTracing = false;
    state.trace = [];
    const targetStartColumn = grid.columns - levels[state.selectedLevel].targetColumns;
    state.tutorialStep = state.selectedLevel === "calibration" ? 0 : -1;
    state.cursor = state.selectedLevel === "calibration"
      ? { column: 0, row: grid.rows }
      : { column: targetStartColumn, row: 0 };
    state.visualCursor = { ...state.cursor };
    state.moveTimer = 0;
    state.lastDirection = null;
    state.wheelRemainder = 0;
    state.pointerActive = false;
    state.pointerMovedDuringPress = false;
    heldKeys.clear();
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = targetStartColumn; column < grid.columns; column += 1) {
        state.targetCells.add(`${column},${row}`);
      }
    }
    state.statusMessage = state.selectedLevel === "calibration"
      ? "Tutorial 1/3 · align the planimeter with the glowing start node"
      : `Target ${Math.round((state.targetCells.size / (grid.columns * grid.rows)) * 100)}% · press Space or Begin trace`;
    updateHud();
    updateThermalHud();
    menuPanel.classList.remove("is-complete");
    completionBanner.hidden = true;
    resultSummary.hidden = true;
    nextLevelButton.hidden = true;
    overlay.classList.add("is-hidden");
  }

  function update(delta) {
    if (state.mode === "playing") {
      if (!reduceMotion) state.thermalElapsed += delta;
      const horizontal =
        Number(heldKeys.has("ArrowRight") || heldKeys.has("d")) -
        Number(heldKeys.has("ArrowLeft") || heldKeys.has("a"));
      const vertical =
        Number(heldKeys.has("ArrowDown") || heldKeys.has("s")) -
        Number(heldKeys.has("ArrowUp") || heldKeys.has("w"));
      const preferred = state.lastDirection;
      let direction = null;
      if (preferred && preferred[0] && horizontal) direction = [horizontal, 0];
      else if (preferred && preferred[1] && vertical) direction = [0, vertical];
      else if (horizontal) direction = [horizontal, 0];
      else if (vertical) direction = [0, vertical];

      if (direction) {
        state.moveTimer -= delta;
        if (state.moveTimer <= 0) {
          moveCursor(direction[0], direction[1]);
          state.moveTimer = 0.095;
        }
      } else {
        state.moveTimer = 0;
      }
    }

    updateThermalHud();
    const easing = 1 - Math.exp(-delta * 22);
    const previousVisualColumn = state.visualCursor.column;
    const previousVisualRow = state.visualCursor.row;
    state.visualCursor.column += (state.cursor.column - state.visualCursor.column) * easing;
    state.visualCursor.row += (state.cursor.row - state.visualCursor.row) * easing;
    state.wheelRotation +=
      Math.hypot(
        state.visualCursor.column - previousVisualColumn,
        state.visualCursor.row - previousVisualRow,
      ) * Math.PI * 1.5;
    updateVisualEffects(delta);
  }

  function spawnDecaySparks(particle) {
    const burstCount = 5;
    for (let index = 0; index < burstCount; index += 1) {
      const angle = (Math.PI * 2 * index) / burstCount + Math.random() * 0.45;
      const speed = 16 + Math.random() * 30;
      decaySparks.push({
        x: particle.x,
        y: particle.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        lifetime: 0.35 + Math.random() * 0.4,
        color: particle.color,
      });
    }
    if (decaySparks.length > 80) decaySparks.splice(0, decaySparks.length - 80);
  }

  function updateVisualEffects(delta) {
    if (reduceMotion || delta <= 0) return;

    for (const particle of isotopeParticles) {
      particle.age += delta;
      if (particle.age >= particle.lifetime) {
        spawnDecaySparks(particle);
        particle.x = Math.random() * world.width;
        particle.y = world.height + 8;
        particle.vx = (Math.random() - 0.5) * 9;
        particle.vy = -2 - Math.random() * 4;
        particle.age = 0;
        particle.lifetime = 8 + Math.random() * 7;
        particle.trail.length = 0;
      }

      const drift = Math.sin(state.elapsed * 0.8 + particle.phase);
      particle.x += (particle.vx + drift * 3) * delta;
      particle.y += (particle.vy + Math.cos(state.elapsed + particle.phase) * 2) * delta;
      if (particle.x < -12) particle.x = world.width + 12;
      else if (particle.x > world.width + 12) particle.x = -12;
      if (particle.y < -12) particle.y = world.height + 12;
      particle.trail.push({ x: particle.x, y: particle.y });
      if (particle.trail.length > 12) particle.trail.shift();
    }

    for (let index = decaySparks.length - 1; index >= 0; index -= 1) {
      const spark = decaySparks[index];
      spark.age += delta;
      spark.x += spark.vx * delta;
      spark.y += spark.vy * delta;
      spark.vx *= Math.exp(-2.2 * delta);
      spark.vy = spark.vy * Math.exp(-2.2 * delta) + 10 * delta;
      if (spark.age >= spark.lifetime) decaySparks.splice(index, 1);
    }
  }

  function nodeToWorld(node) {
    return {
      x: grid.left + node.column * grid.cellSize,
      y: grid.top + node.row * grid.cellSize,
    };
  }

  function isBoundary(node) {
    return node.column === 0 || node.column === grid.columns || node.row === 0 || node.row === grid.rows;
  }

  function sharesBoundaryEdge(first, second) {
    return (
      (first.column === 0 && second.column === 0) ||
      (first.column === grid.columns && second.column === grid.columns) ||
      (first.row === 0 && second.row === 0) ||
      (first.row === grid.rows && second.row === grid.rows)
    );
  }

  function closesTrace(start, end) {
    return isBoundary(end) && !sharesBoundaryEdge(start, end);
  }

  function sameNode(first, second) {
    return first.column === second.column && first.row === second.row;
  }

  function boundaryCycle() {
    const nodes = [];
    for (let column = 0; column <= grid.columns; column += 1) nodes.push({ column, row: 0 });
    for (let row = 1; row <= grid.rows; row += 1) nodes.push({ column: grid.columns, row });
    for (let column = grid.columns - 1; column >= 0; column -= 1) nodes.push({ column, row: grid.rows });
    for (let row = grid.rows - 1; row > 0; row -= 1) nodes.push({ column: 0, row });
    return nodes;
  }

  function boundaryRoute(from, to, direction) {
    const cycle = boundaryCycle();
    const startIndex = cycle.findIndex((node) => sameNode(node, from));
    const route = [cycle[startIndex]];
    let index = startIndex;
    while (!sameNode(cycle[index], to)) {
      index = (index + direction + cycle.length) % cycle.length;
      route.push(cycle[index]);
    }
    return route;
  }

  function pointInPolygon(point, polygon) {
    let inside = false;
    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
      const currentPoint = polygon[index];
      const previousPoint = polygon[previous];
      const crossesEdge =
        currentPoint.y > point.y !== previousPoint.y > point.y &&
        point.x <
          ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) /
            (previousPoint.y - currentPoint.y) +
            currentPoint.x;
      if (crossesEdge) inside = !inside;
    }
    return inside;
  }

  function enclosedCellKeys(polygon) {
    const cells = [];
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const center = {
          x: grid.left + (column + 0.5) * grid.cellSize,
          y: grid.top + (row + 0.5) * grid.cellSize,
        };
        if (pointInPolygon(center, polygon)) cells.push(`${column},${row}`);
      }
    }
    return cells;
  }

  function updateTerritory() {
    const totalCells = grid.columns * grid.rows;
    state.territoryPercent = Math.round((state.claimedCells.size / totalCells) * 100);
    const claimedTargetCells = [...state.targetCells].filter((key) => state.claimedCells.has(key)).length;
    const targetPercent = Math.round((state.targetCells.size / totalCells) * 100);
    return { claimedTargetCells, targetPercent };
  }

  function captureTrace() {
    const start = state.trace[0];
    const end = state.trace[state.trace.length - 1];
    const forwardRoute = boundaryRoute(end, start, 1);
    const backwardRoute = boundaryRoute(end, start, -1);
    const makePolygon = (route) => [
      ...state.trace.map(nodeToWorld),
      ...route.slice(1).map(nodeToWorld),
    ];
    const forwardCells = enclosedCellKeys(makePolygon(forwardRoute));
    const backwardCells = enclosedCellKeys(makePolygon(backwardRoute));
    const enclosedCells = forwardCells.length <= backwardCells.length ? forwardCells : backwardCells;
    let captured = 0;

    for (const key of enclosedCells) {
      if (!state.claimedCells.has(key)) {
        state.claimedCells.add(key);
        captured += 1;
      }
    }

    state.tracesRemaining -= 1;
    state.isTracing = false;
    state.trace = [];
    const territory = updateTerritory();
    if (territory.claimedTargetCells === state.targetCells.size) {
      state.mode = "won";
      if (state.selectedLevel === "calibration") {
        state.tutorialStep = 3;
        unlockLevel("containment");
      }
      state.statusMessage = state.selectedLevel === "calibration"
        ? `Tutorial complete · ${state.territoryPercent}% territory claimed`
        : `Target secured · ${state.territoryPercent}% territory claimed`;
      updateHud();
      showOverlay("won");
      return;
    }

    if (state.tracesRemaining === 0) {
      state.mode = "over";
      if (state.selectedLevel === "calibration" && state.tutorialStep < 2) {
        state.tutorialStep = 2;
      }
      state.statusMessage = `Survey complete · target remains ${territory.targetPercent}%`;
      updateHud();
      showOverlay("over");
      return;
    }

    if (state.selectedLevel === "calibration") {
      state.tutorialStep = Math.max(state.tutorialStep, 2);
      const remaining = state.targetCells.size - territory.claimedTargetCells;
      state.statusMessage = `Tutorial 3/3 · ${territory.claimedTargetCells}/${state.targetCells.size} target cells secured · ${remaining} left`;
    } else {
      state.statusMessage = captured
        ? `${captured} grid cells secured · ${territory.claimedTargetCells}/${state.targetCells.size} target cells`
        : `No new territory claimed · ${state.tracesRemaining} traces remain`;
    }
    updateHud();
  }

  function beginTrace() {
    if (state.mode !== "playing" || state.isTracing || !isBoundary(state.cursor)) return;
    if (state.selectedLevel === "calibration" && !sameNode(state.cursor, getStartMarker())) {
      state.statusMessage = "Tutorial · return to the glowing start node before tracing";
      updateHud();
      return;
    }
    state.isTracing = true;
    state.trace = [{ ...state.cursor }];
    state.statusMessage = state.selectedLevel === "calibration"
      ? state.tutorialStep === 1
        ? "Tutorial 2/3 · trace from START and connect to another boundary"
        : `Tutorial 3/3 · trace the remaining ${state.targetCells.size - updateTerritory().claimedTargetCells} target cells`
      : "Trace active · connect to another boundary to claim territory";
    updateHud();
  }

  function cancelTrace() {
    if (!state.isTracing) return;
    state.isTracing = false;
    state.trace = [];
    state.statusMessage = "Trace cancelled · move along the rail and try again";
    updateHud();
  }

  function moveCursor(deltaColumn, deltaRow) {
    moveGridNode(
      { column: state.cursor.column + deltaColumn, row: state.cursor.row + deltaRow },
      true,
    );
  }

  function moveGridNode(next, autoClose) {
    if (state.mode !== "playing") return;
    if (
      next.column < 0 ||
      next.column > grid.columns ||
      next.row < 0 ||
      next.row > grid.rows
    ) return false;
    if (sameNode(state.cursor, next)) return false;

    if (!state.isTracing) {
      state.cursor = next;
      if (state.selectedLevel === "calibration" && state.tutorialStep === 0) {
        if (sameNode(next, getStartMarker())) {
          state.tutorialStep = 1;
          state.statusMessage = "Tutorial 1/3 complete · alignment set. Begin your boundary trace.";
        } else {
          state.statusMessage = "Tutorial 1/3 · align the planimeter with the glowing start node";
        }
      } else {
        state.statusMessage = isBoundary(next)
          ? "At the boundary · press Space or Begin trace"
          : "Planimeter positioned · move to a boundary to begin";
      }
      updateHud();
      return true;
    }

    if (state.trace.some((node) => sameNode(node, next))) {
      state.statusMessage = "Trace cannot cross itself · choose a new grid node";
      updateHud();
      return false;
    }

    state.cursor = next;
    state.trace.push({ ...next });
    if (autoClose && closesTrace(state.trace[0], next)) {
      captureTrace();
      return true;
    }

    state.statusMessage = isBoundary(next) && !closesTrace(state.trace[0], next)
      ? "Following the start rail · move to another boundary to close"
      : `Tracing · ${state.trace.length - 1} grid steps`;
    updateHud();
    return true;
  }

  function pointerGridNode(event) {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(bounds.width / world.width, bounds.height / world.height);
    const offsetX = (bounds.width - world.width * scale) / 2;
    const offsetY = (bounds.height - world.height * scale) / 2;
    const worldX = (event.clientX - bounds.left - offsetX) / scale;
    const worldY = (event.clientY - bounds.top - offsetY) / scale;
    const centerX = grid.left + (grid.columns * grid.cellSize) / 2;
    const centerY = grid.top + (grid.rows * grid.cellSize) / 2;
    const gridX = centerX + (worldX - centerX) / state.contractionScale;
    const gridY = centerY + (worldY - centerY) / state.contractionScale;
    const target = {
      column: Math.max(0, Math.min(grid.columns, Math.round((gridX - grid.left) / grid.cellSize))),
      row: Math.max(0, Math.min(grid.rows, Math.round((gridY - grid.top) / grid.cellSize))),
    };
    return target;
  }

  function movePointerToNode(target) {
    if (state.mode !== "playing") return;
    if (!state.isTracing) {
      moveGridNode(target, false);
      return;
    }

    let remaining = grid.columns + grid.rows + 1;
    while (!sameNode(state.cursor, target) && remaining > 0) {
      const deltaColumn = target.column - state.cursor.column;
      const deltaRow = target.row - state.cursor.row;
      const delta = Math.abs(deltaColumn) >= Math.abs(deltaRow) && deltaColumn
        ? { column: Math.sign(deltaColumn), row: 0 }
        : { column: 0, row: Math.sign(deltaRow) };
      if (!moveGridNode({
        column: state.cursor.column + delta.column,
        row: state.cursor.row + delta.row,
      }, false)) break;
      remaining -= 1;
    }
  }

  function drawMachine(x, y, width, height, label, time) {
    context.save();
    const housing = context.createLinearGradient(x, y, x + width, y + height);
    housing.addColorStop(0, "rgba(14, 43, 61, 0.92)");
    housing.addColorStop(0.5, "rgba(8, 26, 42, 0.96)");
    housing.addColorStop(1, "rgba(25, 32, 59, 0.94)");
    context.fillStyle = housing;
    context.strokeStyle = "rgba(94, 224, 245, 0.45)";
    context.lineWidth = 1.2;
    context.shadowColor = "#16cce9";
    context.shadowBlur = 13;
    context.beginPath();
    context.roundRect(x, y, width, height, 9);
    context.fill();
    context.shadowBlur = 0;
    context.stroke();

    context.fillStyle = "rgba(109, 240, 255, 0.16)";
    context.fillRect(x + 9, y + 15, width - 18, 2);
    context.fillStyle = "#b5f9ff";
    context.font = "8px 'DM Mono', monospace";
    context.textAlign = "center";
    context.fillText(label, x + width / 2, y + 11);

    const tubeX = x + width * 0.28;
    const tubeY = y + 32;
    const tubeWidth = width * 0.44;
    const tubeHeight = height * 0.52;
    context.fillStyle = "rgba(2, 15, 27, 0.8)";
    context.strokeStyle = "rgba(112, 235, 255, 0.55)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(tubeX, tubeY, tubeWidth, tubeHeight, tubeWidth / 2);
    context.fill();
    context.stroke();

    const level = 0.48 + Math.sin(time * 1.7 + x) * 0.08;
    const fluidY = tubeY + tubeHeight * (1 - level);
    const fluid = context.createLinearGradient(tubeX, fluidY, tubeX + tubeWidth, fluidY);
    fluid.addColorStop(0, "rgba(38, 231, 226, 0.16)");
    fluid.addColorStop(0.5, "rgba(82, 247, 255, 0.65)");
    fluid.addColorStop(1, "rgba(65, 145, 255, 0.24)");
    context.save();
    context.beginPath();
    context.roundRect(tubeX + 2, tubeY + 2, tubeWidth - 4, tubeHeight - 4, tubeWidth / 2);
    context.clip();
    context.fillStyle = fluid;
    context.fillRect(tubeX, fluidY, tubeWidth, tubeY + tubeHeight - fluidY);
    for (let bubble = 0; bubble < 4; bubble += 1) {
      const bubbleY = tubeY + tubeHeight - ((time * 24 + bubble * 25) % tubeHeight);
      context.globalAlpha = 0.5 + (bubble % 2) * 0.2;
      context.fillStyle = "#a9fbff";
      context.beginPath();
      context.arc(tubeX + tubeWidth * (0.28 + (bubble % 3) * 0.2), bubbleY, 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    const readoutY = y + height - 31;
    context.fillStyle = "rgba(2, 13, 24, 0.92)";
    context.fillRect(x + 10, readoutY, width - 20, 19);
    context.fillStyle = "#65f5df";
    context.font = "7px 'DM Mono', monospace";
    context.fillText(`ION ${Math.round(72 + Math.sin(time * 2 + x) * 8)}%`, x + width / 2, readoutY + 12);
    context.restore();
  }

  function drawLightning(startX, startY, endX, endY, time, color) {
    const flicker = 0.38 + Math.abs(Math.sin(time * 12 + startX)) * 0.46;
    const tick = Math.floor(time * 18);
    let seed = Math.abs((tick * 9301 + Math.round(startX * 17) + Math.round(endY * 31)) % 233280);
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const points = [{ x: startX, y: startY }];
    const segments = 8;
    for (let index = 1; index < segments; index += 1) {
      const progress = index / segments;
      const spread = 14 * Math.sin(progress * Math.PI);
      points.push({
        x: startX + (endX - startX) * progress + (random() - 0.5) * spread,
        y: startY + (endY - startY) * progress + (random() - 0.5) * spread,
      });
    }
    points.push({ x: endX, y: endY });

    context.save();
    context.globalAlpha = flicker;
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.strokeStyle = color;
    context.lineWidth = 5;
    context.shadowColor = color;
    context.shadowBlur = 20;
    context.stroke();
    context.strokeStyle = "#efffff";
    context.lineWidth = 1;
    context.shadowBlur = 8;
    context.stroke();
    context.restore();
  }

  function drawCyclotron(time) {
    const centerX = world.width / 2;
    const centerY = 194;
    context.save();
    context.translate(centerX, centerY);

    context.shadowColor = "#41eaff";
    context.shadowBlur = 21;
    context.strokeStyle = "rgba(78, 222, 255, 0.24)";
    context.lineWidth = 8;
    context.beginPath();
    context.ellipse(0, 0, 148, 105, 0, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;

    const rings = [
      { rx: 137, ry: 96, angle: time * 0.16, color: "rgba(98, 231, 255, 0.68)" },
      { rx: 113, ry: 78, angle: -time * 0.25, color: "rgba(82, 166, 255, 0.62)" },
      { rx: 88, ry: 61, angle: time * 0.34, color: "rgba(79, 215, 255, 0.58)" },
    ];
    for (const ring of rings) {
      context.save();
      context.rotate(ring.angle);
      context.strokeStyle = ring.color;
      context.lineWidth = 1.5;
      context.shadowColor = ring.color;
      context.shadowBlur = 11;
      context.beginPath();
      context.ellipse(0, 0, ring.rx, ring.ry, 0, 0.12, Math.PI * 1.88);
      context.stroke();
      context.restore();
    }

    for (let index = 0; index < 6; index += 1) {
      const angle = time * 0.7 + (Math.PI * 2 * index) / 6;
      const particleX = Math.cos(angle) * 122;
      const particleY = Math.sin(angle) * 85;
      context.fillStyle = index % 2 === 0 ? "#70efff" : "#8ab8ff";
      context.shadowColor = context.fillStyle;
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(particleX, particleY, index % 2 === 0 ? 2.5 : 2, 0, Math.PI * 2);
      context.fill();
    }

    const core = context.createRadialGradient(-8, -8, 2, 0, 0, 34);
    core.addColorStop(0, "rgba(220, 255, 255, 0.88)");
    core.addColorStop(0.2, "rgba(79, 232, 255, 0.53)");
    core.addColorStop(1, "rgba(86, 109, 255, 0)");
    context.fillStyle = core;
    context.beginPath();
    context.arc(0, 0, 34, 0, Math.PI * 2);
    context.fill();
    context.restore();

    drawLightning(510, 145, 624, 191, time, "#65f4ff");
    drawLightning(288, 245, 183, 278, time + 1.3, "#4e9dff");
  }

  function drawLabBackdrop(time) {
    context.clearRect(0, 0, world.width, world.height);
    const background = context.createLinearGradient(0, 0, world.width, world.height);
    background.addColorStop(0, "#081c2c");
    background.addColorStop(0.48, "#091324");
    background.addColorStop(1, "#07182b");
    context.fillStyle = background;
    context.fillRect(0, 0, world.width, world.height);

    const ambient = context.createRadialGradient(400, 190, 8, 400, 190, 290);
    ambient.addColorStop(0, "rgba(24, 126, 201, 0.23)");
    ambient.addColorStop(0.55, "rgba(31, 83, 157, 0.11)");
    ambient.addColorStop(1, "rgba(4, 12, 24, 0)");
    context.fillStyle = ambient;
    context.fillRect(0, 0, world.width, world.height);

    context.save();
    context.strokeStyle = "rgba(93, 179, 255, 0.07)";
    context.lineWidth = 1;
    for (let x = 20; x < world.width; x += 40) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, 366);
      context.stroke();
    }
    for (let y = 22; y < 366; y += 40) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(world.width, y);
      context.stroke();
    }
    context.restore();

    for (const point of backgroundStars) {
      const pulse = 0.78 + Math.sin(time * 2 + point.x) * 0.22;
      context.globalAlpha = point.alpha * pulse;
      context.fillStyle = "#bcf8ff";
      context.beginPath();
      context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    drawMachine(25, 126, 94, 224, "ION SOURCE", time);
    drawMachine(681, 126, 94, 224, "ISOTOPE", time + 0.8);
    drawCyclotron(time);

    const floor = context.createLinearGradient(0, 365, 0, world.height);
    floor.addColorStop(0, "rgba(27, 87, 111, 0.32)");
    floor.addColorStop(1, "rgba(5, 13, 26, 0.95)");
    context.fillStyle = floor;
    context.fillRect(0, 365, world.width, world.height - 365);
    context.strokeStyle = "rgba(104, 230, 248, 0.25)";
    context.beginPath();
    context.moveTo(0, 365);
    context.lineTo(world.width, 365);
    context.stroke();
    for (let x = -100; x < world.width + 100; x += 80) {
      context.strokeStyle = "rgba(88, 200, 230, 0.1)";
      context.beginPath();
      context.moveTo(400, 365);
      context.lineTo(x, world.height);
      context.stroke();
    }
  }

  function drawIsotopeParticles(time) {
    context.save();
    for (const particle of isotopeParticles) {
      const fadeIn = Math.min(1, particle.age / 0.7);
      const fadeOut = Math.min(1, (particle.lifetime - particle.age) / 0.9);
      const alpha = fadeIn * fadeOut * (0.72 + Math.sin(time * 2 + particle.phase) * 0.18);
      if (alpha <= 0.01) continue;

      context.save();
      context.lineCap = "round";
      context.shadowColor = particle.color;
      context.shadowBlur = 9;
      for (let index = 1; index < particle.trail.length; index += 1) {
        const from = particle.trail[index - 1];
        const to = particle.trail[index];
        const strength = index / particle.trail.length;
        context.globalAlpha = alpha * strength * 0.42;
        context.strokeStyle = particle.color;
        context.lineWidth = 0.5 + particle.radius * strength * 0.45;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      }

      context.translate(particle.x, particle.y);
      context.rotate(time * 0.5 + particle.phase);
      context.globalAlpha = alpha * 0.72;
      context.strokeStyle = particle.color;
      context.lineWidth = 0.7;
      context.beginPath();
      context.ellipse(0, 0, particle.radius * 3.2, particle.radius * 1.25, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.radius * 3.2, 0, particle.radius * 0.55, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = alpha;
      context.shadowBlur = 12;
      context.beginPath();
      context.arc(0, 0, particle.radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    for (const spark of decaySparks) {
      const fade = 1 - spark.age / spark.lifetime;
      context.save();
      context.globalAlpha = fade;
      context.strokeStyle = spark.color;
      context.lineWidth = 1.2;
      context.lineCap = "round";
      context.shadowColor = spark.color;
      context.shadowBlur = 9;
      context.beginPath();
      context.moveTo(spark.x - spark.vx * 0.035, spark.y - spark.vy * 0.035);
      context.lineTo(spark.x, spark.y);
      context.stroke();
      context.fillStyle = "#f4ffff";
      context.beginPath();
      context.arc(spark.x, spark.y, 0.9 + fade * 0.7, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.restore();
  }

  function drawPlanGrid(time) {
    const centerX = grid.left + (grid.columns * grid.cellSize) / 2;
    const centerY = grid.top + (grid.rows * grid.cellSize) / 2;
    context.save();
    context.translate(centerX, centerY);
    context.scale(state.contractionScale, state.contractionScale);
    context.translate(-centerX, -centerY);

    const cell = grid.cellSize;
    const right = grid.left + grid.columns * cell;
    const bottom = grid.top + grid.rows * cell;
    const targetStart = grid.columns - levels[state.selectedLevel].targetColumns;
    const targetX = grid.left + targetStart * cell;
    const targetWidth = levels[state.selectedLevel].targetColumns * cell;

    context.fillStyle = "rgba(3, 14, 29, 0.91)";
    context.fillRect(grid.left, grid.top, right - grid.left, bottom - grid.top);

    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const key = `${column},${row}`;
        const claimed = state.claimedCells.has(key);
        const target = column >= targetStart;
        context.fillStyle = claimed
          ? "rgba(38, 173, 232, 0.78)"
          : target
            ? "rgba(18, 106, 167, 0.34)"
            : "rgba(9, 34, 58, 0.68)";
        context.fillRect(grid.left + column * cell + 1, grid.top + row * cell + 1, cell - 2, cell - 2);
      }
    }

    context.save();
    context.beginPath();
    context.rect(targetX, grid.top, targetWidth, bottom - grid.top);
    context.clip();
    context.strokeStyle = "rgba(79, 205, 255, 0.12)";
    context.lineWidth = 1;
    const stripeOffset = (time * 18) % 24;
    for (let stripe = targetX - (bottom - grid.top); stripe < targetX + targetWidth; stripe += 24) {
      context.beginPath();
      context.moveTo(stripe + stripeOffset, grid.top);
      context.lineTo(stripe - (bottom - grid.top) + stripeOffset, bottom);
      context.stroke();
    }
    context.restore();

    context.strokeStyle = "rgba(112, 204, 247, 0.28)";
    context.lineWidth = 1;
    for (let column = 0; column <= grid.columns; column += 1) {
      const x = grid.left + column * cell;
      context.beginPath();
      context.moveTo(x, grid.top);
      context.lineTo(x, bottom);
      context.stroke();
    }
    for (let row = 0; row <= grid.rows; row += 1) {
      const y = grid.top + row * cell;
      context.beginPath();
      context.moveTo(grid.left, y);
      context.lineTo(right, y);
      context.stroke();
    }

    context.save();
    context.strokeStyle = "#60dfff";
    context.lineWidth = 2;
    context.shadowColor = "#37aef8";
    context.shadowBlur = 11;
    context.strokeRect(targetX + 1, grid.top + 1, targetWidth - 2, bottom - grid.top - 2);
    context.restore();

    context.fillStyle = "#9ceaff";
    context.font = "8px 'DM Mono', monospace";
    context.textAlign = "left";
    context.fillText(`PLANIMETER GRID  //  ${grid.columns} × ${grid.rows}`, grid.left, grid.top - 13);
    context.textAlign = "right";
    context.fillStyle = "#8cdfff";
    context.fillText(`TARGET TERRITORY  ${Math.round((levels[state.selectedLevel].targetColumns / grid.columns) * 100)}%`, right, grid.top - 13);
    context.textAlign = "left";
    context.fillStyle = state.thermalPhase === "contracting" ? "#ffae91" : "#7de4ff";
    context.fillText(`${state.thermalPhaseLabel}  ·  ${Math.round(state.temperatureC)}°C`, grid.left, bottom + 15);

    if (!state.isTracing) {
      const start = nodeToWorld({ column: targetStart, row: 0 });
      context.save();
      context.setLineDash([5, 6]);
      context.strokeStyle = "rgba(98, 221, 255, 0.5)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(start.x, bottom);
      context.stroke();
      context.restore();
      context.fillStyle = "#a9f4ff";
      context.textAlign = "center";
      context.font = "7px 'DM Mono', monospace";
      context.fillText("START", start.x, grid.top + 12);
    }

    const cursor = nodeToWorld(state.visualCursor);
    const pulse = 8 + Math.sin(time * 4) * 1.4;
    if (state.isTracing && state.trace.length) {
      const tracePoints = state.trace.slice(0, -1).map(nodeToWorld);
      tracePoints.push(cursor);

      context.save();
      context.beginPath();
      tracePoints.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = "rgba(54, 220, 255, 0.45)";
      context.lineWidth = 10;
      context.shadowColor = "#40dcff";
      context.shadowBlur = 22;
      context.stroke();
      context.strokeStyle = "#48ddff";
      context.lineWidth = 4;
      context.shadowBlur = 12;
      context.stroke();
      context.strokeStyle = "#efffff";
      context.lineWidth = 1.4;
      context.shadowColor = "#b9f8ff";
      context.shadowBlur = 7;
      context.stroke();

      const start = tracePoints[0];
      context.beginPath();
      context.arc(start.x, start.y, 6 + Math.sin(time * 5) * 1.2, 0, Math.PI * 2);
      context.strokeStyle = "#bafaff";
      context.lineWidth = 1.5;
      context.shadowColor = "#40dcff";
      context.shadowBlur = 16;
      context.stroke();
      context.restore();
    }

    context.save();
    context.strokeStyle = "#c8faff";
    context.lineWidth = 1.5;
    context.shadowColor = "#38ccff";
    context.shadowBlur = 16;
    context.beginPath();
    context.arc(cursor.x, cursor.y, pulse, 0, Math.PI * 2);
    context.stroke();
    context.save();
    context.translate(cursor.x, cursor.y);
    context.rotate((state.wheelRotation + time * 0.08) % (Math.PI * 2));
    context.strokeStyle = "rgba(133, 239, 255, 0.88)";
    context.lineWidth = 1;
    context.shadowColor = "#54dcff";
    context.shadowBlur = 9;
    context.setLineDash([2, 3]);
    context.lineDashOffset = -state.wheelRotation * 2;
    context.beginPath();
    context.arc(0, 0, 13, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (Math.PI * 2 * spoke) / 8;
      context.beginPath();
      context.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
      context.lineTo(Math.cos(angle) * 14, Math.sin(angle) * 14);
      context.stroke();
    }
    context.restore();
    context.fillStyle = "#eaffff";
    context.beginPath();
    context.arc(cursor.x, cursor.y, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.strokeStyle = "rgba(139, 232, 255, 0.48)";
    context.lineWidth = 2;
    context.strokeRect(grid.left, grid.top, right - grid.left, bottom - grid.top);
    context.textAlign = "left";
    context.restore();
  }

  function draw(time = state.elapsed) {
    drawLabBackdrop(time);
    drawPlanGrid(time);
    drawIsotopeParticles(time);
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (state.lastFrame || timestamp)) / 1000, 0.033);
    state.lastFrame = timestamp;
    if (!reduceMotion) state.elapsed += delta;
    update(delta);
    draw(state.elapsed);
    window.requestAnimationFrame(frame);
  }

  function showInstructions() {
    menuScreen.hidden = true;
    instructionsScreen.hidden = false;
    backButton.focus();
  }

  function returnToMenu() {
    instructionsScreen.hidden = true;
    menuScreen.hidden = false;
    instructionsButton.focus();
  }

  function selectLevel(button) {
    if (!unlockedLevels.has(button.dataset.level)) return;
    state.selectedLevel = button.dataset.level;
    const levelNumber = getLevelNumber();
    menuEyebrow.textContent = `PLANIMETER RIG // LEVEL ${levelNumber}`;
    menuCopy.textContent = getLevelDescription();
    playButtonLabel.textContent = `Start level ${levelNumber}`;
    instructionsPlayLabel.textContent = `Start level ${levelNumber}`;
    nextLevelButton.hidden = true;
    resultSummary.hidden = true;
    completionBanner.hidden = true;
    menuPanel.classList.remove("is-complete");
    for (const levelButton of levelButtons) {
      const selected = levelButton === button;
      levelButton.classList.toggle("is-selected", selected);
      levelButton.setAttribute("aria-pressed", String(selected));
    }
    updateHud();
  }

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !instructionsScreen.hidden) {
      returnToMenu();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (state.mode !== "playing") return;
    if (key === " " || key === "Spacebar") {
      event.preventDefault();
      if (state.isTracing) cancelTrace();
      else beginTrace();
      return;
    }
    if (key === "Escape") {
      cancelTrace();
      return;
    }
    const direction = keyDirections[key];
    if (direction) {
      event.preventDefault();
      heldKeys.add(key);
      state.lastDirection = direction;
    }
  });
  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    heldKeys.delete(key);
  });
  window.addEventListener("blur", () => heldKeys.clear());
  canvas.addEventListener("pointerdown", (event) => {
    if (state.mode !== "playing") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    state.pointerActive = true;
    state.pointerMovedDuringPress = false;
    canvas.setPointerCapture(event.pointerId);
    const target = pointerGridNode(event);
    movePointerToNode(target);
    if (state.isTracing) {
      if (closesTrace(state.trace[0], state.cursor)) captureTrace();
    } else if (isBoundary(target)) {
      beginTrace();
    } else {
      state.statusMessage = "Click a boundary node to start tracing";
      updateHud();
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" && !state.pointerActive) return;
    const target = pointerGridNode(event);
    if (state.pointerActive && !sameNode(target, state.cursor)) state.pointerMovedDuringPress = true;
    movePointerToNode(target);
  });
  canvas.addEventListener("pointerup", () => {
    if (state.pointerMovedDuringPress && state.isTracing && isBoundary(state.cursor)) {
      if (closesTrace(state.trace[0], state.cursor)) captureTrace();
    }
    state.pointerActive = false;
    state.pointerMovedDuringPress = false;
  });
  canvas.addEventListener("pointercancel", () => {
    state.pointerActive = false;
    state.pointerMovedDuringPress = false;
  });
  canvas.addEventListener("wheel", (event) => {
    if (state.mode !== "playing") return;
    event.preventDefault();
    const wheelStep = 100;
    const multiplier = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : wheelStep;
    state.wheelRemainder += event.deltaY * multiplier;
    while (Math.abs(state.wheelRemainder) >= wheelStep) {
      const direction = Math.sign(state.wheelRemainder);
      moveCursor(0, direction);
      state.wheelRemainder -= direction * wheelStep;
    }
  }, { passive: false });
  playButton.addEventListener("click", startGame);
  instructionsPlayButton.addEventListener("click", startGame);
  nextLevelButton.addEventListener("click", () => {
    const levelTwoButton = [...levelButtons].find((button) => button.dataset.level === "containment");
    if (!levelTwoButton || !unlockedLevels.has("containment")) return;
    selectLevel(levelTwoButton);
    startGame();
  });
  traceButton.addEventListener("click", () => {
    if (state.isTracing) cancelTrace();
    else beginTrace();
  });
  instructionsButton.addEventListener("click", showInstructions);
  backButton.addEventListener("click", returnToMenu);
  for (const button of levelButtons) {
    button.addEventListener("click", () => selectLevel(button));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      state.lastFrame = 0;
      state.pointerActive = false;
      state.pointerMovedDuringPress = false;
      heldKeys.clear();
    }
  });

  updateLevelAvailability();
  resizeCanvas();
  updateHud();
  updateThermalHud();
  window.requestAnimationFrame(frame);
})();
