(() => {
  "use strict";

  const COLUMN_VALUES = [1, 2, 4, 8, 16];
  const BEADS_PER_ROD = 4;
  const MAX_MOVES = 6;
  const PUZZLES = [
    {
      timeLimitSeconds: 90,
      targetSum: 15,
      startCounts: [0, 1, 0, 1, 0],
      targetCounts: [1, 1, 1, 1, 0],
      nodes: [
        { label: "NODE A", targetSum: 3, columnIndices: [0, 1] },
        { label: "NODE B", targetSum: 12, columnIndices: [2, 3, 4] }
      ],
      instructions: "Click a bead, then slide it down. Balance Node A (3) and Node B (12) before time runs out.",
      title: "Slide 1 down for Node A (3), then 4 down for Node B (12)."
    },
    {
      timeLimitSeconds: 90,
      columnValues: [1, 2, 4, 8, 16, 32, 64],
      targetSum: 47,
      startCounts: [0, 1, 0, 1, 1, 0, 0],
      targetCounts: [1, 1, 1, 1, 0, 1, 0],
      nodes: [
        { label: "NODE A", targetSum: 3, columnIndices: [0, 1] },
        { label: "NODE B", targetSum: 12, columnIndices: [2, 3] },
        { label: "NODE C", targetSum: 32, columnIndices: [4, 5, 6] }
      ],
      conveyor: { initialDirection: "right", reverseEvery: 3 },
      resinHazard: { warningSeconds: 3, blockedSeconds: 2, routeNodeIndices: [0, 1, 2] },
      instructions: "Travel A ↔ B ↔ C with Left/Right. Match all targets; use Up/Down to slide beads.",
      title: "Balance Node A (3), Node B (12), and Node C (32)."
    },
    {
      timeLimitSeconds: 90,
      targetSum: 30,
      startCounts: [0, 1, 1, 0, 0],
      targetCounts: [2, 0, 1, 1, 1],
      nodes: [{ label: "NODE A", targetSum: 30, columnIndices: [0, 1, 2, 3, 4] }],
      instructions: "Slide the beads along five rods to reach 30 before time runs out.",
      title: "Every little slide adds up."
    }
  ];

  const canvas = document.getElementById("abacus");
  const context = canvas.getContext("2d");
  const currentNumber = document.getElementById("current-number");
  const targetNumber = document.getElementById("target-number");
  const levelDescription = document.getElementById("level-description");
  const rodSummary = document.getElementById("rod-summary");
  const columnFeedback = document.getElementById("column-feedback");
  const incorrectColumns = document.getElementById("incorrect-columns");
  const conveyorReadout = document.getElementById("conveyor-readout");
  const conveyorDirection = document.getElementById("conveyor-direction");
  const conveyorCountdown = document.getElementById("conveyor-countdown");
  const resinReadout = document.getElementById("resin-readout");
  const resinIcon = resinReadout.querySelector(".resin-icon");
  const resinMessage = document.getElementById("resin-message");
  const movesLeftElement = document.getElementById("moves-left");
  const movesTotalElement = document.getElementById("moves-total");
  const timeLeftElement = document.getElementById("time-left");
  const pauseButton = document.getElementById("pause-button");
  const titleScreen = document.getElementById("title-screen");
  const gameShell = document.getElementById("game-shell");
  const playButton = document.getElementById("play-button");
  const continueButton = document.getElementById("continue-button");
  const progressFill = document.getElementById("progress-fill");
  const statusMessage = document.getElementById("status-message");
  const statusIcon = statusMessage.querySelector(".status-icon");
  const statusText = document.getElementById("status-text");
  const puzzleNumber = document.getElementById("puzzle-number");
  const hintText = document.getElementById("hint-text");
  const selectionLabel = document.getElementById("selection-label");
  const moveUpButton = document.getElementById("move-up");
  const moveDownButton = document.getElementById("move-down");

  let puzzleIndex = 0;
  let gameState = createGameState(PUZZLES[0]);
  let selectedBead = null;
  let layout = null;
  let animationFrame = 0;
  let animationVersion = 0;
  let countdownInterval = 0;
  let gameStarted = false;
  let level1Completed = false;

  function createGameState(puzzle) {
    const columnValues = puzzle.columnValues || COLUMN_VALUES;
    const state = {
      targetSum: puzzle.targetSum,
      totalSum: 0,
      remainingMoves: MAX_MOVES,
      remainingTimeMs: puzzle.timeLimitSeconds * 1000,
      lastTimerUpdateAt: performance.now(),
      finished: false,
      isPaused: false,
      isAnimating: false,
      conveyor: puzzle.conveyor ? {
        direction: puzzle.conveyor.initialDirection,
        activationsSinceReversal: 0,
        reversalInterval: puzzle.conveyor.reverseEvery
      } : null,
      resinHazard: puzzle.resinHazard ? {
        phase: "warning",
        routeNodeIndices: puzzle.resinHazard.routeNodeIndices.slice(),
        routePosition: 0,
        phaseRemainingMs: puzzle.resinHazard.warningSeconds * 1000,
        warningDurationMs: puzzle.resinHazard.warningSeconds * 1000,
        blockedDurationMs: puzzle.resinHazard.blockedSeconds * 1000
      } : null,
      columns: columnValues.map((value, index) => {
        const activationCount = puzzle.startCounts[index];
        return {
          value,
          activationCount,
          targetActivationCount: puzzle.targetCounts[index],
          currentSum: 0,
          targetSum: 0,
          isBalanced: false,
          beads: Array.from({ length: BEADS_PER_ROD }, (_, position) => ({
            index: position,
            position: position < activationCount
              ? { track: "lower", slot: activationCount - position - 1 }
              : { track: "upper", slot: position - activationCount },
            visualY: null,
            animation: null
          }))
        };
      }),
      nodes: puzzle.nodes.map((node) => ({
        label: node.label,
        targetSum: node.targetSum,
        columnIndices: node.columnIndices.slice(),
        currentSum: 0
      }))
    };
    refreshSums(state);
    return state;
  }

  function refreshSums(state) {
    state.columns.forEach((column) => {
      column.currentSum = column.value * column.activationCount;
      column.targetSum = column.value * column.targetActivationCount;
      column.isBalanced = column.currentSum === column.targetSum;
    });
    state.totalSum = state.columns.reduce(
      (sum, column) => sum + column.currentSum,
      0
    );
    state.nodes.forEach((node) => {
      node.currentSum = node.columnIndices.reduce((sum, index) => {
        return sum + state.columns[index].currentSum;
      }, 0);
    });
  }

  function setActivationCount(columnIndex, activationCount) {
    const column = gameState.columns[columnIndex];
    column.activationCount = Math.max(0, Math.min(BEADS_PER_ROD, activationCount));
    column.beads.forEach((bead) => {
      bead.position = bead.index < column.activationCount
        ? { track: "lower", slot: column.activationCount - bead.index - 1 }
        : { track: "upper", slot: bead.index - column.activationCount };
    });
    refreshSums(gameState);
  }

  function getTargetBeadY(rod, beadIndex, columnLayout) {
    const column = gameState.columns[rod];
    const bead = column.beads[beadIndex];
    return bead.position.track === "lower"
      ? columnLayout.lowerY + bead.position.slot * columnLayout.rowGap
      : columnLayout.beamY - 16 * columnLayout.verticalScale - bead.position.slot * columnLayout.rowGap;
  }

  function getAllowedMoveDirection(bead) {
    if (bead.position.slot !== 0) return null;
    return bead.position.track === "upper" ? "down" : "up";
  }

  function getDisplayedBeadY(bead, targetY) {
    if (!bead.animation) {
      if (bead.visualY === null) bead.visualY = targetY;
      return bead.visualY;
    }

    const progress = Math.min(1, (performance.now() - bead.animation.startedAt) / bead.animation.duration);
    const easedProgress = progress * progress * (3 - 2 * progress);
    bead.visualY = bead.animation.fromY + (bead.animation.toY - bead.animation.fromY) * easedProgress;
    if (progress === 1) {
      bead.visualY = bead.animation.toY;
      bead.animation = null;
    }
    return bead.visualY;
  }

  function animateActivationChange(rod, activationCount) {
    if (!layout || !layout.board) {
      setActivationCount(rod, activationCount);
      return;
    }

    const startingPositions = gameState.columns.map((column, columnIndex) => (
      column.beads.map((bead, beadIndex) => getDisplayedBeadY(bead, getTargetBeadY(columnIndex, beadIndex, layout.board[columnIndex])))
    ));
    setActivationCount(rod, activationCount);

    const startedAt = performance.now();
    let hasMovement = false;
    gameState.columns.forEach((column, columnIndex) => {
      column.beads.forEach((bead, beadIndex) => {
        const fromY = startingPositions[columnIndex][beadIndex];
        const toY = getTargetBeadY(columnIndex, beadIndex, layout.board[columnIndex]);
        bead.visualY = fromY;
        if (Math.abs(toY - fromY) > 0.5) {
          bead.animation = { fromY, toY, startedAt, duration: 280 };
          hasMovement = true;
        } else {
          bead.animation = null;
          bead.visualY = toY;
        }
      });
    });

    gameState.isAnimating = hasMovement;
    if (!hasMovement) return;

    const version = ++animationVersion;
    animationFrame = requestAnimationFrame(() => animateBeadPositions(version));
  }

  function animateBeadPositions(version) {
    if (version !== animationVersion) return;

    draw();
    const hasMovement = gameState.columns.some((column) => column.beads.some((bead) => bead.animation));
    if (hasMovement) {
      animationFrame = requestAnimationFrame(() => animateBeadPositions(version));
      return;
    }

    animationFrame = 0;
    gameState.isAnimating = false;
    updateSelectionControls();
  }

  function puzzleSolved() {
    const allColumnsBalanced = gameState.columns.every((column) => column.isBalanced);
    const allNodesBalanced = gameState.nodes.every((node) => node.currentSum === node.targetSum);
    return allColumnsBalanced && allNodesBalanced;
  }

  function updateColumnFeedback() {
    if (puzzleIndex !== 1) {
      columnFeedback.hidden = true;
      return;
    }

    const incorrect = gameState.columns.flatMap((column, index) => (
      column.isBalanced ? [] : [`C${index + 1} ${column.currentSum}→${column.targetSum}`]
    ));
    const balanced = incorrect.length === 0;
    columnFeedback.hidden = false;
    columnFeedback.classList.toggle("balanced", balanced);
    incorrectColumns.textContent = balanced ? "ALL COLUMNS BALANCED" : incorrect.join(" · ");
  }

  function sizeCanvas() {
    animationVersion++;
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    gameState.isAnimating = false;
    gameState.columns.forEach((column) => {
      column.beads.forEach((bead) => {
        bead.animation = null;
        bead.visualY = null;
      });
    });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    layout = { width, height, pixelRatio };
    draw();
    updateSelectionControls();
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
    const boardCenterY = height < 350
      ? height * 0.535
      : height * (gameState.resinHazard ? 0.61 : 0.575);
    const boardTop = boardCenterY - boardHeight / 2;
    const board = { left: boardLeft, top: boardTop, width: boardWidth, height: boardHeight };
    layout.board = drawNodeAbacus(board);
    if (gameState.isPaused) drawPauseOverlay(width, height);
  }

  function drawPauseOverlay(width, height) {
    context.fillStyle = "#080a09b8";
    context.fillRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#f0d7a7";
    context.font = "600 20px 'DM Sans', sans-serif";
    context.fillText("PAUSED", width / 2, height / 2 - 8);
    context.fillStyle = "#d2c4ac";
    context.font = "11px 'DM Mono', monospace";
    context.fillText("LEDGER STOPPED · PRESS RESUME", width / 2, height / 2 + 17);
  }

  function drawNodeAbacus(board) {
    const compactHeader = gameState.nodes.length > 2;
    const nodeGap = gameState.nodes.length > 1
      ? compactHeader
        ? Math.max(18, Math.min(26, board.width * 0.035))
        : Math.max(10, Math.min(18, board.width * 0.025))
      : 0;
    const availableWidth = board.width - nodeGap * (gameState.nodes.length - 1);
    const totalColumns = gameState.nodes.reduce((total, node) => total + node.columnIndices.length, 0);
    const nodeWidths = gameState.nodes.map((node) => compactHeader
      ? availableWidth * node.columnIndices.length / totalColumns
      : availableWidth / gameState.nodes.length);
    const columns = [];
    let nodeOffset = 0;

    gameState.nodes.forEach((node, nodeIndex) => {
      const nodeWidth = nodeWidths[nodeIndex];
      const left = board.left + nodeOffset;
      nodeOffset += nodeWidth + nodeGap;
      roundedRect(left, board.top, nodeWidth, board.height, 9);
      const selectedNode = selectedBead
        && node.columnIndices.includes(selectedBead.rod);
      context.fillStyle = selectedNode ? "#1e211cfa" : "#171b19ed";
      context.fill();
      context.strokeStyle = selectedNode ? "#ffd78b" : "#c18a456b";
      context.lineWidth = selectedNode ? 2 : 1;
      context.stroke();

      context.textBaseline = "middle";
      if (compactHeader) {
        context.font = "500 7px 'DM Mono', monospace";
        context.textAlign = "left";
        context.fillStyle = "#d8d1c1";
        context.fillText(node.label, left + 7, board.top + 12);
        context.textAlign = "right";
        context.fillStyle = node.currentSum === node.targetSum ? "#b8ddb4" : "#fff0ce";
        context.fillText(`SUM ${node.currentSum}`, left + nodeWidth - 7, board.top + 12);
        context.textAlign = "center";
        context.font = "500 8px 'DM Mono', monospace";
        const targetText = `TARGET ${node.targetSum}`;
        const targetWidth = context.measureText(targetText).width + 12;
        roundedRect(left + (nodeWidth - targetWidth) / 2, board.top + 18, targetWidth, 12, 4);
        context.fillStyle = node.currentSum === node.targetSum ? "#203529" : "#38291e";
        context.fill();
        context.strokeStyle = node.currentSum === node.targetSum ? "#80b98a" : "#d59b53";
        context.lineWidth = 0.7;
        context.stroke();
        context.fillStyle = node.currentSum === node.targetSum ? "#c4e7b9" : "#ffe0a6";
        context.fillText(targetText, left + nodeWidth * 0.5, board.top + 24);
      } else {
        context.textAlign = "left";
        context.fillStyle = "#d8d1c1";
        context.font = "500 10px 'DM Mono', monospace";
        context.fillText(node.label, left + 9, board.top + 17);
        context.textAlign = "center";
        context.fillStyle = node.currentSum === node.targetSum ? "#b8ddb4" : "#fff0ce";
        context.fillText(`SUM ${node.currentSum}`, left + nodeWidth * 0.5, board.top + 17);
        context.font = "500 12px 'DM Mono', monospace";
        const targetText = `TARGET ${node.targetSum}`;
        const targetWidth = context.measureText(targetText).width + 14;
        roundedRect(left + nodeWidth - targetWidth - 4, board.top + 9, targetWidth, 16, 5);
        context.fillStyle = node.currentSum === node.targetSum ? "#203529" : "#38291e";
        context.fill();
        context.strokeStyle = node.currentSum === node.targetSum ? "#80b98a" : "#d59b53";
        context.lineWidth = 0.8;
        context.stroke();
        context.textAlign = "right";
        context.fillStyle = node.currentSum === node.targetSum ? "#c4e7b9" : "#ffe0a6";
        context.fillText(targetText, left + nodeWidth - 11, board.top + 17);
      }

      context.strokeStyle = "#ffffff20";
      context.beginPath();
      context.moveTo(left + 8, board.top + (compactHeader ? 32 : 29));
      context.lineTo(left + nodeWidth - 8, board.top + (compactHeader ? 32 : 29));
      context.stroke();

      const count = node.columnIndices.length;
      const columnGap = (nodeWidth - 20) / count;
      const beamY = board.top + board.height * 0.65;
      const verticalScale = Math.min(1, board.height / 205);
      const beadRadius = Math.min(12, columnGap * 0.25);
      const beadHeight = Math.min(18, beadRadius * 1.45) * verticalScale;
      const rowGap = Math.min(16 * verticalScale, beadHeight + 3 * verticalScale);
      const lowerY = beamY + 12 * verticalScale;

      const rail = context.createLinearGradient(0, beamY - 4, 0, beamY + 7);
      rail.addColorStop(0, "#b98a4f");
      rail.addColorStop(0.5, "#745633");
      rail.addColorStop(1, "#342a20");
      roundedRect(left + 7, beamY - 4, nodeWidth - 14, 10, 3);
      context.fillStyle = rail;
      context.fill();

      node.columnIndices.forEach((rod, position) => {
        const x = left + columnGap * (position + 0.5) + 10;
        const labelFontSize = Math.max(7, Math.min(10, columnGap / 5));
        const badgeFontSize = compactHeader
          ? Math.max(5.5, Math.min(7, columnGap / 4.8))
          : labelFontSize;
        const column = { center: x, beamY, beadRadius, beadHeight, rowGap, lowerY, verticalScale, labelFontSize, badgeFontSize };
        columns[rod] = column;
        drawRod(x, rod, column, board);
      });
      if (gameState.conveyor) {
        drawConveyorTrack(left, nodeWidth, board, gameState.conveyor.direction);
      }
      if (gameState.resinHazard && getHazardNodeIndex() === nodeIndex) {
        drawResinHazard(left, nodeWidth, board, gameState.resinHazard);
      }
      if (compactHeader && nodeIndex < gameState.nodes.length - 1) {
        context.save();
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = "500 10px 'DM Mono', monospace";
        context.fillStyle = "#f0c77b";
        context.fillText("↔", left + nodeWidth + nodeGap / 2, board.top + 18);
        context.restore();
      }
    });

    return columns;
  }

  function drawConveyorTrack(left, nodeWidth, board, direction) {
    const trackLeft = left + 9;
    const trackWidth = nodeWidth - 18;
    const trackY = board.top + board.height - 9;
    const arrowDirection = direction === "right" ? 1 : -1;
    const arrowCount = Math.max(2, Math.floor(trackWidth / 30));

    context.save();
    roundedRect(trackLeft, trackY - 4, trackWidth, 8, 4);
    context.fillStyle = "#25251f";
    context.fill();
    context.strokeStyle = "#bd8b4e8c";
    context.lineWidth = 1;
    context.stroke();
    context.strokeStyle = "#edbd6c";
    context.lineWidth = 1.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (let arrow = 0; arrow < arrowCount; arrow++) {
      const x = trackLeft + trackWidth * (arrow + 1) / (arrowCount + 1);
      context.beginPath();
      context.moveTo(x - arrowDirection * 2, trackY - 2.5);
      context.lineTo(x + arrowDirection * 2, trackY);
      context.lineTo(x - arrowDirection * 2, trackY + 2.5);
      context.stroke();
    }
    context.restore();
  }

  function drawResinHazard(left, nodeWidth, board, hazard) {
    const trackLeft = left + 9;
    const trackWidth = nodeWidth - 18;
    const trackY = board.top + board.height - 9;
    const dropX = left + nodeWidth - 15;

    context.save();
    roundedRect(left + 3, board.top + 3, nodeWidth - 6, board.height - 6, 7);
    context.lineWidth = 2;
    if (hazard.phase === "warning") {
      context.setLineDash([5, 4]);
      context.strokeStyle = "#ffd18a";
      context.stroke();
      context.setLineDash([]);

      const progress = 1 - hazard.phaseRemainingMs / hazard.warningDurationMs;
      const startY = board.top + 39;
      const endY = trackY - 12;
      const dropY = startY + (endY - startY) * progress;
      drawResinDrop(dropX, dropY, Math.min(10, Math.max(7, nodeWidth * 0.09)));
    } else {
      context.strokeStyle = "#f3a65c";
      context.stroke();
      const hardenedResin = context.createLinearGradient(0, trackY - 10, 0, trackY + 8);
      hardenedResin.addColorStop(0, "#ffe4a3");
      hardenedResin.addColorStop(0.35, "#d99539");
      hardenedResin.addColorStop(1, "#8c4e20");
      roundedRect(trackLeft, trackY - 9, trackWidth, 15, 7);
      context.fillStyle = hardenedResin;
      context.shadowColor = "#f0ac51a0";
      context.shadowBlur = 12;
      context.fill();
      context.shadowBlur = 0;
      context.strokeStyle = "#ffda8b";
      context.lineWidth = 1;
      context.stroke();
      context.fillStyle = "#d99539";
      context.beginPath();
      context.ellipse(trackLeft + trackWidth * 0.3, trackY + 3, 4, 4, 0, 0, Math.PI * 2);
      context.ellipse(trackLeft + trackWidth * 0.72, trackY + 2, 5, 3, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawResinDrop(x, y, radius) {
    context.save();
    context.beginPath();
    context.moveTo(x, y - radius * 1.8);
    context.bezierCurveTo(
      x - radius * 0.3, y - radius * 0.8,
      x - radius, y - radius * 0.2,
      x - radius, y + radius * 0.3
    );
    context.arc(x, y + radius * 0.3, radius, Math.PI, 0, false);
    context.bezierCurveTo(
      x + radius, y - radius * 0.2,
      x + radius * 0.3, y - radius * 0.8,
      x, y - radius * 1.8
    );
    context.closePath();
    const resin = context.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
    resin.addColorStop(0, "#fff0bc");
    resin.addColorStop(0.45, "#f2b64f");
    resin.addColorStop(1, "#a85d21");
    context.fillStyle = resin;
    context.shadowColor = "#ffc75d";
    context.shadowBlur = 13;
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "#fff0bc";
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawRod(x, rod, column, board) {
    const rodGradient = context.createLinearGradient(x - 2, 0, x + 2, 0);
    rodGradient.addColorStop(0, "#5e4327");
    rodGradient.addColorStop(0.5, "#c39250");
    rodGradient.addColorStop(1, "#503a25");
    const rodTop = board.top + (gameState.nodes.length > 2 ? 48 : 46);
    const rodBottom = board.top + board.height - 4;
    roundedRect(x - 2, rodTop, 4, rodBottom - rodTop, 2);
    context.fillStyle = rodGradient;
    context.fill();

    for (let bead = 0; bead < BEADS_PER_ROD; bead++) {
      const beadState = gameState.columns[rod].beads[bead];
      const active = beadState.position.track === "lower";
      const y = getDisplayedBeadY(beadState, getTargetBeadY(rod, bead, column));
      const selected = selectedBead && selectedBead.rod === rod && selectedBead.bead === bead;
      if (selected) {
        context.beginPath();
        context.arc(x, y, column.beadRadius + 7, 0, Math.PI * 2);
        context.fillStyle = "#f3c36f26";
        context.shadowColor = "#ffd78b";
        context.shadowBlur = 14;
        context.fill();
        context.shadowBlur = 0;
        context.beginPath();
        context.arc(x, y, column.beadRadius + 5, 0, Math.PI * 2);
        context.strokeStyle = "#111513";
        context.lineWidth = 4;
        context.stroke();
      }
      drawBead(x, y, column.beadRadius, column.beadHeight, active, selected);
      if (selected) {
        context.beginPath();
        context.arc(x, y, column.beadRadius + 5, 0, Math.PI * 2);
        context.strokeStyle = "#fff0bf";
        context.lineWidth = 2;
        context.stroke();
      }
    }

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `500 ${column.badgeFontSize}px 'DM Mono', monospace`;
    const columnState = gameState.columns[rod];
    const badgeText = `${columnState.value}:${columnState.currentSum}→${columnState.targetSum}`;
    const balanced = columnState.isBalanced;
    const badgeWidth = context.measureText(badgeText).width + (gameState.nodes.length > 2 ? 8 : 13);
    const badgeTop = board.top + (gameState.nodes.length > 2 ? 34 : 32);
    roundedRect(x - badgeWidth / 2, badgeTop, badgeWidth, 13, 4);
    context.fillStyle = balanced ? "#1d3d2c" : "#482b1d";
    context.fill();
    context.strokeStyle = balanced ? "#8bd49b" : "#f2ae55";
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = balanced ? "#d2f0c6" : "#ffe3af";
    context.fillText(badgeText, x, badgeTop + 6.5);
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

  function drawBead(x, y, radius, beadHeight, active, selected) {
    const gradient = context.createLinearGradient(x - radius, y - beadHeight / 2, x + radius, y + beadHeight / 2);
    if (active) {
      gradient.addColorStop(0, selected ? "#fff1bd" : "#f5c678");
      gradient.addColorStop(0.48, selected ? "#efb957" : "#d99539");
      gradient.addColorStop(1, selected ? "#bc742b" : "#a96828");
    } else {
      gradient.addColorStop(0, "#987249");
      gradient.addColorStop(0.5, "#705438");
      gradient.addColorStop(1, "#4e3b2a");
    }

    context.beginPath();
    context.ellipse(x, y, radius, beadHeight / 2, 0, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.shadowColor = selected ? "#ffe09a" : active ? "#f5b5534a" : "transparent";
    context.shadowBlur = selected ? 13 : active ? 8 : 0;
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = selected ? "#fff7dc" : active ? "#ffd78b" : "#c49b65a0";
    context.lineWidth = selected ? 1.4 : 0.9;
    context.stroke();
    context.beginPath();
    context.ellipse(x - radius * 0.16, y - beadHeight * 0.12, radius * 0.52, beadHeight * 0.13, 0, Math.PI, Math.PI * 2);
    context.strokeStyle = active ? "#fff0cb65" : "#f2d6a11c";
    context.stroke();
  }

  function updateStatus(text, state) {
    statusText.textContent = text;
    statusMessage.classList.remove("success", "failed", "moved", "invalid");
    if (state) statusMessage.classList.add(state);
    statusIcon.textContent = state === "success" || state === "moved"
      ? "✓"
      : state === "failed" || state === "invalid"
        ? "!"
        : "✦";
  }

  function updateSelectionControls() {
    hintText.textContent = gameState.resinHazard
      ? "←/→ nodes · ↑/↓ beads"
      : "←/→ select · ↑/↓ move";
    if (!selectedBead) {
      selectionLabel.textContent = "No bead selected";
      selectionLabel.removeAttribute("title");
      moveUpButton.disabled = true;
      moveDownButton.disabled = true;
      return;
    }

    const rod = selectedBead.rod;
    const column = gameState.columns[rod];
    const node = gameState.nodes.find((entry) => entry.columnIndices.includes(rod));
    const nodeLabel = node ? node.label : `COLUMN ${rod + 1}`;
    const nodeIndex = gameState.nodes.indexOf(node);
    const blocked = isNodeBlocked(nodeIndex);
    if (blocked) hintText.textContent = `${nodeLabel} blocked · wait for resin`;
    selectionLabel.textContent = `${nodeLabel.replace("NODE ", "")} ${column.value} · ${column.activationCount}/${BEADS_PER_ROD} ON`;
    selectionLabel.title = `Selected ${nodeLabel}; ${column.activationCount} of ${BEADS_PER_ROD} beads active. ${column.beads[selectedBead.bead].position.track} track, slot ${column.beads[selectedBead.bead].position.slot + 1} of ${BEADS_PER_ROD}.`;
    const disabled = gameState.finished || gameState.isPaused || gameState.isAnimating || blocked;
    moveUpButton.disabled = disabled;
    moveDownButton.disabled = disabled;
  }

  function updateTimerDisplay() {
    const totalSeconds = Math.ceil(gameState.remainingTimeMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const display = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    if (timeLeftElement.textContent !== display) timeLeftElement.textContent = display;
    timeLeftElement.classList.toggle("low-time", totalSeconds <= 20);
    timeLeftElement.classList.toggle("paused", gameState.isPaused);
    timeLeftElement.parentElement.classList.toggle("low-time", totalSeconds <= 20);
    timeLeftElement.parentElement.classList.toggle("paused", gameState.isPaused);
  }

  function updateConveyorDisplay() {
    if (!gameState.conveyor) {
      conveyorReadout.hidden = true;
      return;
    }

    const { direction, activationsSinceReversal, reversalInterval } = gameState.conveyor;
    const movesUntilReversal = reversalInterval - activationsSinceReversal;
    conveyorReadout.hidden = false;
    conveyorDirection.classList.toggle("flow-right", direction === "right");
    conveyorDirection.classList.toggle("flow-left", direction === "left");
    conveyorDirection.textContent = direction === "right" ? "→ RIGHT" : "← LEFT";
    conveyorCountdown.textContent = `REVERSES IN ${movesUntilReversal} VALID ${movesUntilReversal === 1 ? "MOVE" : "MOVES"}`;
  }

  function getHazardNodeIndex() {
    const hazard = gameState.resinHazard;
    return hazard ? hazard.routeNodeIndices[hazard.routePosition] : -1;
  }

  function isNodeBlocked(nodeIndex) {
    return Boolean(
      gameState.resinHazard
      && gameState.resinHazard.phase === "blocked"
      && getHazardNodeIndex() === nodeIndex
    );
  }

  function advanceResinHazard(elapsedMs) {
    const hazard = gameState.resinHazard;
    if (!hazard) return false;

    let remainingMs = elapsedMs;
    let phaseChanged = false;
    while (remainingMs >= hazard.phaseRemainingMs) {
      remainingMs -= hazard.phaseRemainingMs;
      if (hazard.phase === "warning") {
        hazard.phase = "blocked";
        hazard.phaseRemainingMs = hazard.blockedDurationMs;
      } else {
        hazard.phase = "warning";
        hazard.routePosition = (hazard.routePosition + 1) % hazard.routeNodeIndices.length;
        hazard.phaseRemainingMs = hazard.warningDurationMs;
      }
      phaseChanged = true;
    }
    hazard.phaseRemainingMs -= remainingMs;
    return phaseChanged;
  }

  function updateResinDisplay(phaseChanged) {
    const hazard = gameState.resinHazard;
    if (!hazard) {
      resinReadout.hidden = true;
      resinReadout.classList.remove("warning", "blocked");
      return;
    }

    const node = gameState.nodes[getHazardNodeIndex()];
    const seconds = Math.ceil(hazard.phaseRemainingMs / 1000);
    const warning = hazard.phase === "warning";
    const message = warning
      ? `RESIN WARNING · ${node.label} ROUTE BLOCKS IN ${seconds} SECONDS`
      : `HARDENED RESIN · ${node.label} BLOCKED · CLEARS IN ${seconds} SECONDS`;
    resinReadout.hidden = false;
    resinReadout.classList.toggle("warning", warning);
    resinReadout.classList.toggle("blocked", !warning);
    resinIcon.textContent = warning ? "!" : "×";
    if (resinMessage.textContent !== message) resinMessage.textContent = message;

    if (phaseChanged) {
      updateStatus(warning
        ? `Resin warning: ${node.label} will be blocked in ${seconds} seconds.`
        : `Hardened resin blocks ${node.label} for ${seconds} seconds.`);
    }
  }

  function stopCountdown() {
    if (countdownInterval) window.clearInterval(countdownInterval);
    countdownInterval = 0;
  }

  function tickCountdown() {
    if (gameState.finished || gameState.isPaused) return;
    const now = performance.now();
    const elapsedMs = now - gameState.lastTimerUpdateAt;
    gameState.remainingTimeMs = Math.max(
      0,
      gameState.remainingTimeMs - elapsedMs
    );
    gameState.lastTimerUpdateAt = now;
    const hazardPhaseChanged = advanceResinHazard(elapsedMs);
    updateTimerDisplay();
    updateResinDisplay(hazardPhaseChanged);
    if (gameState.remainingTimeMs === 0) {
      gameState.finished = true;
      stopCountdown();
      updateStatus("Time is up. You lose! Press Restart or R to try again.", "failed");
      updatePauseButton();
      updateSelectionControls();
      draw();
    } else {
      if (hazardPhaseChanged) updateSelectionControls();
      if (gameState.resinHazard) draw();
    }
  }

  function startCountdown() {
    stopCountdown();
    if (gameState.finished || gameState.isPaused) return;
    gameState.lastTimerUpdateAt = performance.now();
    updateTimerDisplay();
    countdownInterval = window.setInterval(tickCountdown, gameState.resinHazard ? 100 : 200);
  }

  function updatePauseButton() {
    pauseButton.textContent = gameState.isPaused ? "Resume" : "Pause";
    pauseButton.setAttribute("aria-pressed", String(gameState.isPaused));
    pauseButton.disabled = gameState.finished;
  }

  function togglePause() {
    if (gameState.finished) return;
    if (gameState.isPaused) {
      gameState.isPaused = false;
      gameState.lastTimerUpdateAt = performance.now();
      updateStatus("Resumed. The ledger is running.");
      startCountdown();
    } else {
      tickCountdown();
      if (gameState.finished) return;
      gameState.isPaused = true;
      stopCountdown();
      updateStatus("Paused. The ledger countdown has stopped.");
    }
    updateTimerDisplay();
    updatePauseButton();
    updateSelectionControls();
    draw();
  }

  function updateInterface() {
    currentNumber.textContent = String(gameState.totalSum);
    targetNumber.textContent = String(gameState.targetSum);
    movesLeftElement.textContent = String(gameState.remainingMoves);
    movesTotalElement.textContent = String(MAX_MOVES);
    updateTimerDisplay();
    updateConveyorDisplay();
    updateResinDisplay(false);
    updateColumnFeedback();
    puzzleNumber.textContent = String(puzzleIndex + 1).padStart(2, "0");
    levelDescription.textContent = PUZZLES[puzzleIndex].instructions;
    rodSummary.textContent = `${gameState.columns.length} RODS · ${BEADS_PER_ROD} BEADS EACH`;
    hintText.textContent = gameState.resinHazard
      ? "←/→ nodes · ↑/↓ beads"
      : "←/→ select · ↑/↓ move";
    const nodeInstructions = gameState.nodes.map((node) => `${node.label} target ${node.targetSum}`).join(", ");
    const conveyorInstructions = gameState.conveyor
      ? ` Conveyor flow is ${gameState.conveyor.direction}; it reverses every ${gameState.conveyor.reversalInterval} valid bead moves.`
      : "";
    const hazardInstructions = gameState.resinHazard
      ? " Use left and right arrows to move between Node A, Node B, and Node C; use up and down to move beads. Resin drips warn for 3 seconds, then block the affected node for 2 seconds."
      : "";
    const columnSums = gameState.columns.map((column, index) => (
      `column ${index + 1}: current sum ${column.currentSum}, target sum ${column.targetSum}, ${column.activationCount} of ${BEADS_PER_ROD} beads active, ${column.isBalanced ? "balanced" : "needs adjustment"}`
    )).join("; ");
    const movementInstructions = gameState.resinHazard
      ? ""
      : " Use left and right arrows to select a bead, then up or down to move it.";
    canvas.setAttribute("aria-label", `Interactive abacus. ${nodeInstructions}.${conveyorInstructions}${hazardInstructions} Column sums: ${columnSums}. Each track has four slots; only the bead nearest the bar can cross.${movementInstructions}`);
    progressFill.style.width = `${(gameState.remainingMoves / MAX_MOVES) * 100}%`;
    progressFill.style.background = gameState.remainingMoves <= 2
      ? "linear-gradient(90deg, #a96142, #e9a47e)"
      : "linear-gradient(90deg, #b5782e, #edb45e)";

    if (puzzleSolved()) {
      gameState.finished = true;
      stopCountdown();
      if (puzzleIndex === 0) level1Completed = true;
      updateStatus("Victory! Every column and node target is balanced.", "success");
    } else if (gameState.remainingMoves === 0) {
      gameState.finished = true;
      stopCountdown();
      updateStatus("Out of moves. You lose! Press Restart or R to try again.", "failed");
    }
    document.querySelectorAll(".challenge-tab").forEach((tab, index) => {
      const selected = index === puzzleIndex;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-pressed", String(selected));
      if (index === 1) tab.disabled = !level1Completed;
    });
    continueButton.hidden = !level1Completed || puzzleIndex !== 0;
    updatePauseButton();
    updateSelectionControls();
    draw();
  }

  function startPuzzle(index) {
    stopCountdown();
    animationVersion++;
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    puzzleIndex = index;
    gameState = createGameState(PUZZLES[index]);
    selectedBead = null;
    updateStatus(PUZZLES[index].title);
    updateInterface();
    startCountdown();
  }

  function selectBead(event) {
    if (gameState.finished || gameState.isPaused || !layout || !layout.board) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * (layout.width / bounds.width);
    const y = (event.clientY - bounds.top) * (layout.height / bounds.height);
    const columns = layout.board;
    let rod = -1;
    let bestDistance = Infinity;

    columns.forEach((column, index) => {
      const distance = Math.abs(x - column.center);
      if (distance < bestDistance && distance < column.beadRadius + 10) {
        rod = index;
        bestDistance = distance;
      }
    });
    if (rod < 0) return;

    const column = columns[rod];
    let clickedBead = -1;
    let beadDistance = Infinity;
    for (let bead = 0; bead < BEADS_PER_ROD; bead++) {
      const beadY = getDisplayedBeadY(
        gameState.columns[rod].beads[bead],
        getTargetBeadY(rod, bead, column)
      );
      const distance = Math.hypot(x - column.center, y - beadY);
      if (distance < beadDistance && distance <= Math.max(column.beadRadius, column.beadHeight / 2) + 10) {
        beadDistance = distance;
        clickedBead = bead;
      }
    }
    if (clickedBead < 0) return;

    selectedBead = { rod, bead: clickedBead };
    canvas.focus({ preventScroll: true });
    updateSelectionControls();
    updateStatus(PUZZLES[puzzleIndex].title);
    draw();
  }

  function moveSelected(direction) {
    if (gameState.finished) return;
    if (gameState.isPaused) {
      showMoveHint("Resume the puzzle before moving beads.");
      return;
    }
    if (gameState.isAnimating) {
      showMoveHint("Wait for the bead to finish sliding.");
      return;
    }
    if (!selectedBead) {
      showMoveHint("Select a bead first.");
      return;
    }

    const { rod, bead } = selectedBead;
    const column = gameState.columns[rod];
    const nodeIndex = gameState.nodes.findIndex((node) => node.columnIndices.includes(rod));
    if (isNodeBlocked(nodeIndex)) {
      const node = gameState.nodes[nodeIndex];
      showMoveHint(`Hardened resin blocks ${node.label}. Wait for it to clear.`);
      return;
    }
    const position = column.beads[bead].position;
    const allowedDirection = getAllowedMoveDirection(column.beads[bead]);
    if (allowedDirection !== direction) {
      if (!allowedDirection) {
        showMoveHint("Move the bead nearest the bar first.");
      } else {
        showMoveHint(position.track === "upper"
          ? "This bead is above the bar; move it down."
          : "This bead is below the bar; move it up.");
      }
      return;
    }

    animateActivationChange(rod, direction === "up"
      ? column.activationCount - 1
      : column.activationCount + 1);
    gameState.remainingMoves--;
    let status = "Bead moved to the next track position.";
    if (gameState.conveyor) {
      const conveyor = gameState.conveyor;
      conveyor.activationsSinceReversal++;
      if (conveyor.activationsSinceReversal === conveyor.reversalInterval) {
        conveyor.direction = conveyor.direction === "right" ? "left" : "right";
        conveyor.activationsSinceReversal = 0;
        status = `Conveyor direction reversed. Flow is now ${conveyor.direction}.`;
      }
    }
    updateStatus(status, "moved");
    updateInterface();
  }

  function showMoveHint(message) {
    hintText.textContent = message;
    updateStatus(message, "invalid");
  }

  function navigateSelection(direction) {
    if (gameState.finished || gameState.isPaused) return;
    if (!selectedBead) {
      const rod = direction === "left" ? gameState.columns.length - 1 : 0;
      const activationCount = gameState.columns[rod].activationCount;
      selectedBead = { rod, bead: activationCount > 0 ? activationCount - 1 : 0 };
    } else {
      const offset = direction === "left" ? -1 : 1;
      const rod = Math.max(0, Math.min(gameState.columns.length - 1, selectedBead.rod + offset));
      selectedBead = { rod, bead: selectedBead.bead };
    }
    updateSelectionControls();
    draw();
  }

  function handleCanvasKeydown(event) {
    if (gameState.isPaused) {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " ", "Escape"].includes(event.key)) {
        event.preventDefault();
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      navigateSelection(event.key === "ArrowLeft" ? "left" : "right");
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      moveSelected(event.key === "ArrowUp" ? "up" : "down");
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!selectedBead) {
        navigateSelection("right");
      } else {
        moveSelected(gameState.columns[selectedBead.rod].beads[selectedBead.bead].position.track === "lower" ? "up" : "down");
      }
    } else if (event.key === "Escape" && selectedBead) {
      event.preventDefault();
      selectedBead = null;
      updateSelectionControls();
      draw();
    }
  }

  function handleRestartKeydown(event) {
    if (event.key.toLowerCase() !== "r" || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!gameStarted || !titleScreen.hidden) return;
    if (document.getElementById("help-dialog").open) return;
    event.preventDefault();
    startPuzzle(puzzleIndex);
  }

  document.querySelectorAll(".challenge-tab").forEach((tab) => {
    tab.addEventListener("click", () => startPuzzle(Number(tab.dataset.level)));
  });
  playButton.addEventListener("click", () => {
    gameStarted = true;
    titleScreen.hidden = true;
    gameShell.hidden = false;
    startPuzzle(0);
  });
  continueButton.addEventListener("click", () => startPuzzle(1));
  pauseButton.addEventListener("click", togglePause);
  document.getElementById("restart-button").addEventListener("click", () => startPuzzle(puzzleIndex));
  moveUpButton.addEventListener("click", () => {
    moveSelected("up");
    canvas.focus({ preventScroll: true });
  });
  moveDownButton.addEventListener("click", () => {
    moveSelected("down");
    canvas.focus({ preventScroll: true });
  });
  document.getElementById("how-button").addEventListener("click", () => {
    document.getElementById("help-dialog").showModal();
  });
  canvas.addEventListener("click", selectBead);
  canvas.addEventListener("focus", () => {
    if (!selectedBead) {
      selectedBead = { rod: 0, bead: 0 };
      updateSelectionControls();
      draw();
    }
  });
  canvas.addEventListener("keydown", handleCanvasKeydown);
  window.addEventListener("keydown", handleRestartKeydown);
  window.addEventListener("resize", sizeCanvas);
  updateStatus(PUZZLES[puzzleIndex].title);
  sizeCanvas();
  updateInterface();
})();
