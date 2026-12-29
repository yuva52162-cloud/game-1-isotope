"use strict";

(() => {
  const canvas = document.querySelector("#game-canvas");
  const context = canvas.getContext("2d");
  const scoreElement = document.querySelector("#score");
  const livesElement = document.querySelector("#lives");
  const overlay = document.querySelector("#game-overlay");
  const menuScreen = document.querySelector("#menu-screen");
  const instructionsScreen = document.querySelector("#instructions-screen");
  const menuEyebrow = document.querySelector("#menu-eyebrow");
  const menuCopy = document.querySelector("#menu-copy");
  const playButton = document.querySelector("#play-button");
  const playButtonLabel = document.querySelector("#play-button-label");
  const instructionsButton = document.querySelector("#instructions-button");
  const instructionsPlayButton = document.querySelector("#instructions-play-button");
  const backButton = document.querySelector("#back-button");
  const levelButtons = document.querySelectorAll("[data-level]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const world = { width: 800, height: 450 };
  const levels = {
    calibration: { speedMultiplier: 0.76, spawnInterval: 1.12, minimumInterval: 0.6 },
    containment: { speedMultiplier: 1, spawnInterval: 0.9, minimumInterval: 0.38 },
    critical: { speedMultiplier: 1.32, spawnInterval: 0.7, minimumInterval: 0.3 },
  };
  const player = { x: 400, y: 405, width: 86, height: 14, speed: 470 };
  const keys = new Set();
  const stars = [];
  const backgroundStars = Array.from({ length: 75 }, () => ({
    x: Math.random() * world.width,
    y: Math.random() * world.height,
    radius: Math.random() * 1.4 + 0.3,
    alpha: Math.random() * 0.6 + 0.15,
  }));
  const state = {
    mode: "ready",
    score: 0,
    lives: 3,
    spawnTimer: 0,
    lastFrame: 0,
    pointerActive: false,
    elapsed: 0,
    selectedLevel: "containment",
  };

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(
      canvas.width / world.width,
      0,
      0,
      canvas.height / world.height,
      0,
      0,
    );
    draw();
  }

  function updateHud() {
    scoreElement.textContent = String(state.score).padStart(3, "0");
    livesElement.textContent = `${"♥ ".repeat(state.lives).trim()}${state.lives ? "" : "—"}`;
  }

  function showOverlay(kind) {
    menuScreen.hidden = false;
    instructionsScreen.hidden = true;
    if (kind === "over") {
      menuEyebrow.textContent = "CONTAINMENT LOST // RESTART?";
      menuCopy.textContent = `Core offline. You collected ${state.score} ${state.score === 1 ? "particle" : "particles"}. Choose a sector and try again.`;
      playButtonLabel.textContent = "Run it again";
    } else {
      menuEyebrow.textContent = "NEON CYCLOTRON // FIELD TEST 04";
      menuCopy.textContent = "The containment field is unstable. Catch the particles before they breach the lab.";
      playButtonLabel.textContent = "Start mission";
    }
    overlay.classList.remove("is-hidden");
  }

  function startGame() {
    state.mode = "playing";
    state.score = 0;
    state.lives = 3;
    state.spawnTimer = 0;
    player.x = world.width / 2;
    stars.length = 0;
    updateHud();
    overlay.classList.add("is-hidden");
  }

  function spawnStar() {
    const radius = 8 + Math.random() * 5;
    const colors = ["#6df5ff", "#c5a5ff", "#8dffe1"];
    const level = levels[state.selectedLevel];
    stars.push({
      x: radius + Math.random() * (world.width - radius * 2),
      y: -radius,
      radius,
      speed: (115 + Math.random() * 85 + Math.min(state.score * 2, 130)) * level.speedMultiplier,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.5,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }

  function update(delta) {
    if (state.mode !== "playing") return;

    if (keys.has("ArrowLeft") || keys.has("a")) player.x -= player.speed * delta;
    if (keys.has("ArrowRight") || keys.has("d")) player.x += player.speed * delta;
    player.x = Math.max(player.width / 2, Math.min(world.width - player.width / 2, player.x));

    state.spawnTimer -= delta;
    if (state.spawnTimer <= 0) {
      spawnStar();
      const level = levels[state.selectedLevel];
      state.spawnTimer = Math.max(level.minimumInterval, level.spawnInterval - state.score * 0.012);
    }

    for (let index = stars.length - 1; index >= 0; index -= 1) {
      const star = stars[index];
      star.y += star.speed * delta;
      star.rotation += star.spin * delta;

      const caught =
        star.y + star.radius >= player.y &&
        star.y - star.radius <= player.y + player.height &&
        star.x >= player.x - player.width / 2 - star.radius &&
        star.x <= player.x + player.width / 2 + star.radius;

      if (caught) {
        stars.splice(index, 1);
        state.score += 1;
        updateHud();
      } else if (star.y - star.radius > world.height) {
        stars.splice(index, 1);
        state.lives -= 1;
        updateHud();
        if (state.lives === 0) {
          state.mode = "over";
          showOverlay("over");
          break;
        }
      }
    }
  }

  function drawParticle(x, y, radius, rotation, color) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.shadowColor = color;
    context.shadowBlur = 20;
    context.beginPath();
    context.ellipse(0, 0, radius * 1.7, radius * 0.72, 0, 0, Math.PI * 2);
    context.strokeStyle = `${color}aa`;
    context.lineWidth = 1.4;
    context.stroke();
    const glow = context.createRadialGradient(-radius * 0.35, -radius * 0.4, 1, 0, 0, radius);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.28, color);
    glow.addColorStop(1, `${color}33`);
    context.fillStyle = glow;
    context.beginPath();
    context.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
    context.fill();
    context.restore();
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
    fluid.addColorStop(1, "rgba(172, 103, 255, 0.22)");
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
      { rx: 113, ry: 78, angle: -time * 0.25, color: "rgba(187, 111, 255, 0.62)" },
      { rx: 88, ry: 61, angle: time * 0.34, color: "rgba(79, 255, 218, 0.58)" },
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
      context.fillStyle = index % 2 === 0 ? "#70efff" : "#df9cff";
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
    drawLightning(288, 245, 183, 278, time + 1.3, "#c377ff");
  }

  function drawLabBackdrop(time) {
    context.clearRect(0, 0, world.width, world.height);
    const background = context.createLinearGradient(0, 0, world.width, world.height);
    background.addColorStop(0, "#081c2c");
    background.addColorStop(0.48, "#091324");
    background.addColorStop(1, "#170f2b");
    context.fillStyle = background;
    context.fillRect(0, 0, world.width, world.height);

    const ambient = context.createRadialGradient(400, 190, 8, 400, 190, 290);
    ambient.addColorStop(0, "rgba(27, 142, 171, 0.2)");
    ambient.addColorStop(0.55, "rgba(45, 70, 131, 0.1)");
    ambient.addColorStop(1, "rgba(4, 12, 24, 0)");
    context.fillStyle = ambient;
    context.fillRect(0, 0, world.width, world.height);

    context.save();
    context.strokeStyle = "rgba(107, 207, 238, 0.055)";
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

  function draw(time = state.elapsed) {
    drawLabBackdrop(time);

    for (const star of stars) {
      drawParticle(star.x, star.y, star.radius, star.rotation, star.color);
    }

    context.save();
    context.shadowColor = "#55efff";
    context.shadowBlur = 20;
    context.fillStyle = "#72efff";
    context.beginPath();
    context.roundRect(
      player.x - player.width / 2,
      player.y,
      player.width,
      player.height,
      player.height / 2,
    );
    context.fill();
    context.restore();
    context.fillStyle = "rgba(226, 255, 255, 0.94)";
    context.fillRect(player.x - 16, player.y + 3, 32, 2);
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (state.lastFrame || timestamp)) / 1000, 0.033);
    state.lastFrame = timestamp;
    if (!reduceMotion) state.elapsed += delta;
    update(delta);
    draw(state.elapsed);
    window.requestAnimationFrame(frame);
  }

  function movePlayerToPointer(event) {
    if (!state.pointerActive || state.mode !== "playing") return;
    const bounds = canvas.getBoundingClientRect();
    const scale = world.width / bounds.width;
    player.x = Math.max(
      player.width / 2,
      Math.min(world.width - player.width / 2, (event.clientX - bounds.left) * scale),
    );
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
    state.selectedLevel = button.dataset.level;
    for (const levelButton of levelButtons) {
      const selected = levelButton === button;
      levelButton.classList.toggle("is-selected", selected);
      levelButton.setAttribute("aria-pressed", String(selected));
    }
  }

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !instructionsScreen.hidden) {
      returnToMenu();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  });
  window.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("pointerdown", (event) => {
    state.pointerActive = true;
    canvas.setPointerCapture(event.pointerId);
    movePlayerToPointer(event);
  });
  canvas.addEventListener("pointermove", movePlayerToPointer);
  canvas.addEventListener("pointerup", () => {
    state.pointerActive = false;
  });
  canvas.addEventListener("pointercancel", () => {
    state.pointerActive = false;
  });
  playButton.addEventListener("click", startGame);
  instructionsPlayButton.addEventListener("click", startGame);
  instructionsButton.addEventListener("click", showInstructions);
  backButton.addEventListener("click", returnToMenu);
  for (const button of levelButtons) {
    button.addEventListener("click", () => selectLevel(button));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      state.lastFrame = 0;
      keys.clear();
    }
  });

  resizeCanvas();
  updateHud();
  window.requestAnimationFrame(frame);
})();
