(() => {
  "use strict";

  const ROD_VALUES = [1, 2, 4, 8, 16];
  const BEADS_PER_ROD = 4;
  const MAX_MOVES = 6;
  const PUZZLES = [
    { target: 13, start: [0, 1, 0, 1, 0], title: "A calm mind counts clearly." },
    { target: 25, start: [2, 0, 1, 0, 1], title: "Find the quiet path to twenty-five." },
    { target: 30, start: [0, 1, 1, 0, 0], title: "Every little slide adds up." }
  ];

  const canvas = document.getElementById("abacus");
  const context = canvas.getContext("2d");
  const currentNumber = document.getElementById("current-number");
  const targetNumber = document.getElementById("target-number");
  const movesLeftElement = document.getElementById("moves-left");
  const movesTotalElement = document.getElementById("moves-total");
  const progressFill = document.getElementById("progress-fill");
  const statusMessage = document.getElementById("status-message");
  const statusText = document.getElementById("status-text");
  const puzzleNumber = document.getElementById("puzzle-number");

  let puzzleIndex = 0;
  let counts = PUZZLES[0].start.slice();
  let movesLeft = MAX_MOVES;
  let finished = false;
  let layout = null;

  function total() {
    return counts.reduce((sum, count, index) => sum + count * ROD_VALUES[index], 0);
  }

  function sizeCanvas() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    layout = { width, height, pixelRatio };
    draw();
  }

  function roundedRect(x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  }

  function draw() {
    if (!layout) return;
    const { width, height } = layout;
    context.clearRect(0, 0, width, height);

    drawCavern(width, height);

    const boardWidth = Math.min(width - 52, 760);
    const boardHeight = Math.min(300, Math.max(height < 350 ? 155 : 205, height * 0.39));
    const boardLeft = (width - boardWidth) / 2;
    const boardCenterY = height < 350 ? height * 0.535 : height * 0.575;
    const boardTop = boardCenterY - boardHeight / 2;
    const verticalScale = Math.min(1, boardHeight / 205);
    const side = Math.max(20, boardWidth * 0.065);
    const usableWidth = boardWidth - side * 2;
    const gap = usableWidth / 5;
    const beamY = boardTop + boardHeight * 0.48;
    const beadRadius = Math.min(13, gap * 0.25);
    const beadHeight = Math.min(19, beadRadius * 1.46) * verticalScale;
    const rowGap = Math.min(22 * verticalScale, beadHeight + 4 * verticalScale);
    const lowerY = beamY + 12 * verticalScale;

    const frame = context.createLinearGradient(0, boardTop, 0, boardTop + boardHeight);
    frame.addColorStop(0, "#27251f");
    frame.addColorStop(0.5, "#171918");
    frame.addColorStop(1, "#252119");
    roundedRect(boardLeft, boardTop, boardWidth, boardHeight, 12);
    context.save();
    context.shadowColor = "#000000b5";
    context.shadowBlur = 30;
    context.shadowOffsetY = 12;
    context.fillStyle = frame;
    context.fill();
    context.restore();
    context.strokeStyle = "#bd8a4c80";
    context.lineWidth = 1;
    context.stroke();

    const topRail = context.createLinearGradient(0, beamY - 5, 0, beamY + 7);
    topRail.addColorStop(0, "#b98a4f");
    topRail.addColorStop(0.5, "#745633");
    topRail.addColorStop(1, "#342a20");
    roundedRect(boardLeft + 12, beamY - 5, boardWidth - 24, 12, 3);
    context.fillStyle = topRail;
    context.fill();

    const centers = [];
    for (let rod = 0; rod < 5; rod++) {
      const x = boardLeft + side + gap * (rod + 0.5);
      centers.push(x);

      const rodGradient = context.createLinearGradient(x - 2, 0, x + 2, 0);
      rodGradient.addColorStop(0, "#5e4327");
      rodGradient.addColorStop(0.5, "#c39250");
      rodGradient.addColorStop(1, "#503a25");
      roundedRect(x - 2, boardTop + 12, 4, boardHeight - 52, 2);
      context.fillStyle = rodGradient;
      context.fill();

      for (let bead = 0; bead < BEADS_PER_ROD; bead++) {
        const active = bead < counts[rod];
        const y = active
          ? lowerY + bead * rowGap
          : beamY - 16 * verticalScale - (bead - counts[rod]) * rowGap;
        drawBead(x, y, beadRadius, beadHeight, active);
      }

      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = "#b9b1a0";
      context.font = "500 11px 'DM Mono', monospace";
      context.fillText(String(ROD_VALUES[rod]), x, boardTop + boardHeight - 8);
    }

    // Keep rod centers and bead geometry together for precise mouse/touch hit testing.
    layout.board = { centers, beamY, beadRadius, beadHeight, rowGap, lowerY, verticalScale };
  }

  function drawCavern(width, height) {
    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#090d0e");
    background.addColorStop(0.48, "#181a17");
    background.addColorStop(1, "#090b0b");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const centerGlow = context.createRadialGradient(
      width * 0.5, height * 0.55, 12,
      width * 0.5, height * 0.55, Math.max(width, height) * 0.75
    );
    centerGlow.addColorStop(0, "#8c5a231f");
    centerGlow.addColorStop(0.55, "#39281918");
    centerGlow.addColorStop(1, "#050808c9");
    context.fillStyle = centerGlow;
    context.fillRect(0, 0, width, height);

    const ceiling = context.createLinearGradient(0, 0, 0, height * 0.3);
    ceiling.addColorStop(0, "#252823");
    ceiling.addColorStop(1, "#171a17");
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(width, 0);
    context.lineTo(width, height * 0.095);
    context.bezierCurveTo(width * 0.78, height * 0.16, width * 0.24, height * 0.12, 0, height * 0.19);
    context.closePath();
    context.fillStyle = ceiling;
    context.fill();

    const floor = context.createLinearGradient(0, height * 0.82, 0, height);
    floor.addColorStop(0, "#171a17");
    floor.addColorStop(1, "#292821");
    context.beginPath();
    context.moveTo(0, height * 0.91);
    context.bezierCurveTo(width * 0.2, height * 0.84, width * 0.78, height * 0.91, width, height * 0.86);
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    context.fillStyle = floor;
    context.fill();

    drawCaveWall(width, height, true);
    drawCaveWall(width, height, false);
    drawCaveTeeth(width, height);
    drawAmberSeams(width, height);
    drawAmberDeposits(width, height);
    drawCaveDust(width, height);
  }

  function drawCaveWall(width, height, leftSide) {
    const edge = leftSide ? 0 : width;
    const inward = leftSide ? 1 : -1;
    const wall = context.createLinearGradient(leftSide ? 0 : width, 0, leftSide ? width * 0.2 : width * 0.8, height);
    wall.addColorStop(0, "#282a24");
    wall.addColorStop(0.48, "#171a18");
    wall.addColorStop(1, "#111514");
    context.beginPath();
    context.moveTo(edge, height * 0.12);
    context.bezierCurveTo(edge + inward * width * 0.07, height * 0.27, edge + inward * width * 0.025, height * 0.39, edge + inward * width * 0.1, height * 0.55);
    context.bezierCurveTo(edge + inward * width * 0.035, height * 0.7, edge + inward * width * 0.09, height * 0.85, edge, height * 0.93);
    context.lineTo(edge, height);
    context.lineTo(edge, 0);
    context.closePath();
    context.fillStyle = wall;
    context.fill();

    context.strokeStyle = "#92908018";
    context.lineWidth = 1;
    for (let seam = 0; seam < 4; seam++) {
      const x = edge + inward * width * (0.035 + seam * 0.022);
      context.beginPath();
      context.moveTo(x, height * (0.18 + seam * 0.06));
      context.bezierCurveTo(x + inward * 14, height * 0.38, x - inward * 9, height * 0.59, x + inward * 5, height * 0.78);
      context.stroke();
    }
  }

  function drawCaveTeeth(width, height) {
    const formations = [
      [0.09, 0.14, 0.11, true], [0.28, 0.1, 0.075, true],
      [0.73, 0.13, 0.09, true], [0.92, 0.16, 0.12, true],
      [0.16, 0.9, 0.1, false], [0.4, 0.93, 0.08, false],
      [0.78, 0.91, 0.1, false], [0.96, 0.88, 0.12, false]
    ];

    formations.forEach(([anchor, extent, toothWidth, hangs]) => {
      const x = width * anchor;
      const y = height * extent;
      const w = Math.max(18, width * toothWidth);
      const h = Math.max(24, height * (hangs ? 0.14 : 0.12));
      const pointY = y + (hangs ? h : -h);
      const gradient = context.createLinearGradient(x, y, x + w * 0.3, pointY);
      gradient.addColorStop(0, "#34342b");
      gradient.addColorStop(0.65, "#252820");
      gradient.addColorStop(1, "#151817");
      context.beginPath();
      context.moveTo(x - w * 0.5, y);
      context.lineTo(x + w * 0.5, y);
      context.bezierCurveTo(x + w * 0.35, y + (hangs ? h * 0.35 : -h * 0.35), x + w * 0.12, pointY, x, pointY);
      context.bezierCurveTo(x - w * 0.12, pointY, x - w * 0.35, y + (hangs ? h * 0.35 : -h * 0.35), x - w * 0.5, y);
      context.closePath();
      context.fillStyle = gradient;
      context.fill();

      context.strokeStyle = "#d39a4825";
      context.lineWidth = Math.max(1, width * 0.002);
      context.beginPath();
      context.moveTo(x + w * 0.18, y + (hangs ? 5 : -5));
      context.lineTo(x + w * 0.04, pointY - (hangs ? 5 : -5));
      context.stroke();
    });
  }

  function drawAmberSeams(width, height) {
    context.save();
    context.lineCap = "round";
    const seams = [
      [0.015, 0.32, 0.07, 0.37, 0.035, 0.48],
      [0.96, 0.27, 0.91, 0.35, 0.985, 0.46],
      [0.04, 0.78, 0.1, 0.71, 0.025, 0.62],
      [0.98, 0.7, 0.92, 0.77, 0.97, 0.84]
    ];
    seams.forEach(([x1, y1, cx, cy, x2, y2], index) => {
      context.beginPath();
      context.moveTo(width * x1, height * y1);
      context.quadraticCurveTo(width * cx, height * cy, width * x2, height * y2);
      context.strokeStyle = index % 2 ? "#cb863a70" : "#f0b65875";
      context.lineWidth = Math.max(2, width * 0.006);
      context.shadowColor = "#df9a3e75";
      context.shadowBlur = 12;
      context.stroke();
      context.shadowBlur = 0;
      context.lineWidth = Math.max(1, width * 0.002);
      context.strokeStyle = "#ffe0a050";
      context.stroke();
    });
    context.restore();
  }

  function drawAmberDeposits(width, height) {
    const deposits = [
      [0.055, 0.48, 0.055], [0.09, 0.69, 0.04],
      [0.945, 0.42, 0.05], [0.91, 0.72, 0.055],
      [0.19, 0.105, 0.035], [0.82, 0.89, 0.04]
    ];

    deposits.forEach(([anchorX, anchorY, scale]) => {
      const x = width * anchorX;
      const y = height * anchorY;
      const radius = Math.max(11, Math.min(width, height) * scale);
      const facets = [
        [-0.9, -0.22], [-0.55, -0.78], [-0.08, -0.62], [0.2, -0.92],
        [0.78, -0.48], [0.62, 0.12], [0.88, 0.58], [0.25, 0.9],
        [-0.18, 0.66], [-0.72, 0.75], [-0.98, 0.25]
      ];
      const gradient = context.createRadialGradient(x, y, 1, x, y, radius * 1.2);
      gradient.addColorStop(0, "#f7c566bb");
      gradient.addColorStop(0.45, "#c77b31a8");
      gradient.addColorStop(1, "#74442110");

      context.beginPath();
      facets.forEach(([px, py], index) => {
        const pointX = x + px * radius;
        const pointY = y + py * radius;
        if (index === 0) context.moveTo(pointX, pointY);
        else context.lineTo(pointX, pointY);
      });
      context.closePath();
      context.fillStyle = gradient;
      context.fill();
      context.strokeStyle = "#f4c5779c";
      context.lineWidth = 1;
      context.stroke();

      context.beginPath();
      context.moveTo(x - radius * 0.55, y + radius * 0.18);
      context.lineTo(x - radius * 0.08, y - radius * 0.62);
      context.lineTo(x + radius * 0.2, y + radius * 0.18);
      context.lineTo(x + radius * 0.78, y - radius * 0.48);
      context.moveTo(x + radius * 0.2, y + radius * 0.18);
      context.lineTo(x + radius * 0.25, y + radius * 0.9);
      context.strokeStyle = "#ffe1a45c";
      context.stroke();
    });
  }

  function drawCaveDust(width, height) {
    for (let mote = 0; mote < 42; mote++) {
      const x = ((mote * 197 + 31) % 997) / 997 * width;
      const y = ((mote * 131 + 67) % 991) / 991 * height;
      const radius = mote % 5 === 0 ? 1.2 : 0.65;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = mote % 3 === 0 ? "#edbd6c45" : "#b5b5a030";
      context.fill();
    }
  }

  function drawBead(x, y, radius, beadHeight, active) {
    const gradient = context.createLinearGradient(x - radius, y - beadHeight / 2, x + radius, y + beadHeight / 2);
    if (active) {
      gradient.addColorStop(0, "#f5c678");
      gradient.addColorStop(0.48, "#d99539");
      gradient.addColorStop(1, "#a96828");
    } else {
      gradient.addColorStop(0, "#987249");
      gradient.addColorStop(0.5, "#705438");
      gradient.addColorStop(1, "#4e3b2a");
    }

    context.beginPath();
    context.ellipse(x, y, radius, beadHeight / 2, 0, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.shadowColor = active ? "#f5b5534a" : "transparent";
    context.shadowBlur = active ? 8 : 0;
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = active ? "#ffd78b80" : "#c49b6540";
    context.lineWidth = 0.8;
    context.stroke();
    context.beginPath();
    context.ellipse(x - radius * 0.16, y - beadHeight * 0.12, radius * 0.52, beadHeight * 0.13, 0, Math.PI, Math.PI * 2);
    context.strokeStyle = active ? "#fff0cb65" : "#f2d6a11c";
    context.stroke();
  }

  function updateStatus(text, state) {
    statusText.textContent = text;
    statusMessage.classList.remove("success", "failed");
    if (state) statusMessage.classList.add(state);
  }

  function updateInterface() {
    const number = total();
    const puzzle = PUZZLES[puzzleIndex];
    currentNumber.textContent = String(number);
    targetNumber.textContent = String(puzzle.target);
    movesLeftElement.textContent = String(movesLeft);
    movesTotalElement.textContent = String(MAX_MOVES);
    puzzleNumber.textContent = String(puzzleIndex + 1).padStart(2, "0");
    progressFill.style.width = `${(movesLeft / MAX_MOVES) * 100}%`;
    progressFill.style.background = movesLeft <= 2
      ? "linear-gradient(90deg, #a96142, #e9a47e)"
      : "linear-gradient(90deg, #b5782e, #edb45e)";

    document.querySelectorAll(".challenge-tab").forEach((tab, index) => {
      const selected = index === puzzleIndex;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });

    if (number === puzzle.target) {
      finished = true;
      updateStatus("Beautifully balanced. Choose another challenge.", "success");
    } else if (movesLeft === 0) {
      finished = true;
      updateStatus("Out of moves. Reset and give it another go.", "failed");
    }
    draw();
  }

  function startPuzzle(index) {
    puzzleIndex = index;
    counts = PUZZLES[index].start.slice();
    movesLeft = MAX_MOVES;
    finished = false;
    updateStatus(PUZZLES[index].title);
    updateInterface();
  }

  function selectBead(event) {
    if (finished || !layout || !layout.board) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * (layout.width / bounds.width);
    const y = (event.clientY - bounds.top) * (layout.height / bounds.height);
    const { centers, beamY, beadRadius, beadHeight, rowGap, lowerY, verticalScale } = layout.board;
    let rod = -1;
    let bestDistance = Infinity;

    centers.forEach((center, index) => {
      const distance = Math.abs(x - center);
      if (distance < bestDistance && distance < beadRadius + 10) {
        rod = index;
        bestDistance = distance;
      }
    });
    if (rod < 0) return;

    let clickedBead = -1;
    let beadDistance = Infinity;
    for (let bead = 0; bead < BEADS_PER_ROD; bead++) {
      const isActive = bead < counts[rod];
      const beadY = isActive
        ? lowerY + bead * rowGap
        : beamY - 16 * verticalScale - (bead - counts[rod]) * rowGap;
      const distance = Math.hypot(x - centers[rod], y - beadY);
      if (distance < beadDistance && distance <= Math.max(beadRadius, beadHeight / 2) + 10) {
        beadDistance = distance;
        clickedBead = bead;
      }
    }
    if (clickedBead < 0) return;

    const activeCount = counts[rod];
    counts[rod] = clickedBead < activeCount
      ? clickedBead
      : clickedBead + 1;
    movesLeft--;
    updateInterface();
  }

  document.querySelectorAll(".challenge-tab").forEach((tab) => {
    tab.addEventListener("click", () => startPuzzle(Number(tab.dataset.level)));
  });
  document.getElementById("reset-button").addEventListener("click", () => startPuzzle(puzzleIndex));
  document.getElementById("how-button").addEventListener("click", () => {
    document.getElementById("help-dialog").showModal();
  });
  canvas.addEventListener("click", selectBead);
  canvas.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      startPuzzle(puzzleIndex);
    }
  });
  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();
  updateInterface();
})();
