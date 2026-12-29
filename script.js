"use strict";

(() => {
  const canvas = document.querySelector("#game-canvas");
  const context = canvas.getContext("2d");
  const scoreElement = document.querySelector("#score");
  const livesElement = document.querySelector("#lives");
  const overlay = document.querySelector("#game-overlay");
  const overlayEyebrow = document.querySelector("#overlay-eyebrow");
  const overlayTitle = document.querySelector("#overlay-title");
  const overlayCopy = document.querySelector("#overlay-copy");
  const playButton = document.querySelector("#play-button");

  const world = { width: 800, height: 450 };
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
    if (kind === "over") {
      overlayEyebrow.textContent = "NICE RUN";
      overlayTitle.textContent = "Night's over.";
      overlayCopy.textContent = `You caught ${state.score} ${state.score === 1 ? "star" : "stars"}. Want another round?`;
      playButton.innerHTML = 'Play again <span aria-hidden="true">→</span>';
    } else {
      overlayEyebrow.textContent = "READY WHEN YOU ARE";
      overlayTitle.textContent = "Make a little magic.";
      overlayCopy.textContent = "Catch falling stars. Miss three and the night is over.";
      playButton.innerHTML = 'Start game <span aria-hidden="true">→</span>';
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
    stars.push({
      x: radius + Math.random() * (world.width - radius * 2),
      y: -radius,
      radius,
      speed: 115 + Math.random() * 85 + Math.min(state.score * 2, 130),
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.5,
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
      state.spawnTimer = Math.max(0.38, 0.9 - state.score * 0.012);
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

  function drawStar(x, y, radius, rotation, color) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.beginPath();
    for (let point = 0; point < 10; point += 1) {
      const angle = (Math.PI * point) / 5 - Math.PI / 2;
      const pointRadius = point % 2 === 0 ? radius : radius * 0.44;
      const px = Math.cos(angle) * pointRadius;
      const py = Math.sin(angle) * pointRadius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.shadowColor = color;
    context.shadowBlur = 17;
    context.fillStyle = color;
    context.fill();
    context.restore();
  }

  function draw() {
    context.clearRect(0, 0, world.width, world.height);
    const background = context.createLinearGradient(0, 0, 0, world.height);
    background.addColorStop(0, "#11152d");
    background.addColorStop(1, "#0b1022");
    context.fillStyle = background;
    context.fillRect(0, 0, world.width, world.height);

    for (const point of backgroundStars) {
      context.globalAlpha = point.alpha;
      context.fillStyle = "#d9d4ff";
      context.beginPath();
      context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    const glow = context.createRadialGradient(world.width / 2, world.height, 0, world.width / 2, world.height, 260);
    glow.addColorStop(0, "rgba(138, 101, 214, 0.14)");
    glow.addColorStop(1, "rgba(138, 101, 214, 0)");
    context.fillStyle = glow;
    context.fillRect(0, world.height - 260, world.width, 260);

    for (const star of stars) {
      drawStar(star.x, star.y, star.radius, star.rotation, "#f5d992");
    }

    context.save();
    context.shadowColor = "#b68aff";
    context.shadowBlur = 19;
    context.fillStyle = "#c5a5ff";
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
    context.fillStyle = "rgba(229, 211, 255, 0.9)";
    context.fillRect(player.x - 16, player.y + 3, 32, 2);
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (state.lastFrame || timestamp)) / 1000, 0.033);
    state.lastFrame = timestamp;
    update(delta);
    draw();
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

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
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
