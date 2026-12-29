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
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(280, bounds.width);
    const height = Math.max(230, Math.min(290, width * 0.42));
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

    const side = Math.max(22, width * 0.065);
    const usableWidth = width - side * 2;
    const gap = usableWidth / 5;
    const beamY = height * 0.48;
    const beadRadius = Math.min(13, gap * 0.25);
    const beadHeight = Math.min(19, beadRadius * 1.46);
    const rowGap = Math.min(22, beadHeight + 4);
    const lowerY = beamY + 12;

    const frame = context.createLinearGradient(0, 0, 0, height);
    frame.addColorStop(0, "#353129");
    frame.addColorStop(0.5, "#201f1b");
    frame.addColorStop(1, "#302a20");
    roundedRect(side * 0.5, 9, width - side, height - 31, 8);
    context.fillStyle = frame;
    context.fill();
    context.strokeStyle = "#514333";
    context.lineWidth = 1;
    context.stroke();

    const topRail = context.createLinearGradient(0, beamY - 5, 0, beamY + 7);
    topRail.addColorStop(0, "#b98a4f");
    topRail.addColorStop(0.5, "#745633");
    topRail.addColorStop(1, "#342a20");
    roundedRect(side * 0.6, beamY - 5, width - side * 1.2, 12, 3);
    context.fillStyle = topRail;
    context.fill();

    const centers = [];
    for (let rod = 0; rod < 5; rod++) {
      const x = side + gap * (rod + 0.5);
      centers.push(x);

      const rodGradient = context.createLinearGradient(x - 2, 0, x + 2, 0);
      rodGradient.addColorStop(0, "#5e4327");
      rodGradient.addColorStop(0.5, "#c39250");
      rodGradient.addColorStop(1, "#503a25");
      roundedRect(x - 2, 21, 4, height - 63, 2);
      context.fillStyle = rodGradient;
      context.fill();

      for (let bead = 0; bead < BEADS_PER_ROD; bead++) {
        const active = bead < counts[rod];
        const y = active
          ? lowerY + bead * rowGap
          : beamY - 16 - (bead - counts[rod]) * rowGap;
        drawBead(x, y, beadRadius, beadHeight, active);
      }

      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = "#b9b1a0";
      context.font = "500 11px 'DM Mono', monospace";
      context.fillText(String(ROD_VALUES[rod]), x, height - 19);
    }

    // Keep rod centers and bead geometry together for precise mouse/touch hit testing.
    layout.board = { centers, beamY, beadRadius, beadHeight, rowGap, lowerY, side };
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
    const { centers, beamY, beadRadius, beadHeight, rowGap, lowerY } = layout.board;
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
        : beamY - 16 - (bead - counts[rod]) * rowGap;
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
