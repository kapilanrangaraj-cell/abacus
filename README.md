# Amber Abacus

A small, browser-based number puzzle built with HTML, CSS, JavaScript, and Canvas.
The cavern backdrop stays still; only bead moves animate.

## Play

Open `index.html` in a modern web browser and choose **Play**. In Level 01, click the 1-value
bead and move it down once for Node A's target of 3; then move the 4-value
bead down once for Node B's target of 12. Both nodes must balance before the
90-second ledger timer ends. A win unlocks **Continue** to Level 02. Click a
bead to select it, then use the **Up** or
**Down** control to move it across the beam.
Focus the abacus to use **Left/Right** to select a bead and **Up/Down** to move
it. Each column displays its value, current sum, and target sum; green marks a
match and amber marks a column to adjust. The selected rod also shows its
active-bead count; accepted and rejected moves use distinct status feedback.
Match each column and node target
before using all of your moves. Only the bead nearest the bar can move across
it, keeping counters in adjacent track positions. Use **Restart** or press
**R** to restart the current challenge instantly. Each
challenge has a 90-second ledger countdown; **Pause** freezes the countdown and
bead controls, and **Resume** continues with the remaining time. A victory or
loss message appears when the challenge ends.

Level 02 expands the board to seven columns across three nodes, with targets
of 3, 12, and 32. Use Left/Right to navigate between rods and nodes, then
Up/Down to slide beads while keeping the full board in view. A visible
A ↔ B ↔ C route and highlighted selected node show where navigation leads.
Match each column's target as well as every node target; the HUD lists columns
still off target, and victory waits until all are balanced. Its conveyor tracks
reverse direction after every third valid bead move; the HUD shows the current
flow and moves remaining until the next reversal. Resin drips
follow a fixed Node A → B → C loop: a 3-second warning precedes a 2-second
block on that node's bead moves. Blocked moves are rejected without spending
a move, and pausing also pauses the hazard cycle.
