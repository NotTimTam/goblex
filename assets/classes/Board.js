import Animal from "./Animal.js";
import Goblin from "./Goblin.js";
import {
  animals as animalTypes,
  goblins as goblinTypes,
} from "../util/creatures.js";
import Logs from "./Logs.js";
import Fight from "./Fight.js";
import { getRandom, logs } from "../util/dialogue.js";
import Ghost from "./Ghost.js";

export default class Board {
  static wallTexture = `url("data:image/svg+xml,%3Csvg width='40' height='12' viewBox='0 0 40 12' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 6.172L6.172 0h5.656L0 11.828V6.172zm40 5.656L28.172 0h5.656L40 6.172v5.656zM6.172 12l12-12h3.656l12 12h-5.656L20 3.828 11.828 12H6.172zm12 0L20 10.172 21.828 12h-3.656z' fill='%239c92ac' fill-opacity='0.4' fill-rule='evenodd'/%3E%3C/svg%3E")`;

  /**
   * @param {*} config
   * @param {*} config.level
   * @param {Array<number>} config.level.tiles
   * @param {number} config.level.width
   * @param {boolean} config.delayGoblinTurn
   * @param {boolean} config.removeDeadCreatures
   */
  constructor(game, config) {
    const {
      level,
      level: { width, tiles },

      delayGoblinTurn = true,
      removeDeadCreatures = true,
    } = config;

    this.game = game;
    this.__levelSource = level;

    this.delayGoblinTurn = delayGoblinTurn;
    this.removeDeadCreatures = removeDeadCreatures;

    this.level =
      typeof tiles === "string"
        ? tiles.split(",").map((c) => (!isNaN(+c) ? +c : c.trim()))
        : tiles;
    this.size = this.level.length;

    this.gameElement = document.querySelector("main.game");
    this.gameElement.style.setProperty("--wall-texture", Board.wallTexture);
    this.turnDisplay = this.gameElement.querySelector("p.turn-display");
    this.board = this.gameElement.querySelector("div.board");
    this.width = width;

    this.calculateMaxTileSize();

    this.rerenderListener = () => {
      this.calculateMaxTileSize();
    };
    window.addEventListener("resize", this.rerenderListener);

    this.clickListener = () => {
      if (this.turn !== "player") return;

      if (this.turnData) this.turnData.selectedAnimal = null;
      this.__lastClick = null;
    };
    window.addEventListener("click", this.clickListener);

    this.turns = 0;
    this.turnData = {};

    this.exits = [];
    this.escapes = 0;
    this.walls = [];
    this.creatures = [];
    this.ghosts = [];

    this.logs = new Logs();

    this.buildBoard();

    this.keydownListener = (e) => {
      if (this.turn !== "player") return;

      if (e.key === "Escape") this.selectionFocus = null;
    };
    window.addEventListener("keydown", this.keydownListener);
  }

  cleanup() {
    window.removeEventListener("resize", this.rerenderListener);
    window.removeEventListener("click", this.clickListener);
    window.removeEventListener("keydown", this.keydownListener);
    document.body.style.removeProperty("--max-tile-width");
  }

  calculateMaxTileSize() {
    this.tileGap = window.innerWidth >= 1024 ? 12 : 4;
    this.board.style.setProperty("--gap", this.tileGap + "px");

    document.body.style.setProperty(
      "--max-tile-width",
      `${Math.min(
        76,
        (this.gameElement.getBoundingClientRect().width -
          (this.width - 1) * this.tileGap) /
          this.width,
      )}px`,
    );
  }

  get height() {
    return Math.floor(this.size / this.width);
  }

  get points() {
    return this.__rawPoints ?? 0;
  }

  set points(n) {
    this.__rawPoints = n;

    if (this.pointsDisplay) this.pointsDisplay.children[0].innerHTML = n;
  }

  get endTurnButton() {
    return this.gameElement.querySelector("button#end-turn");
  }

  set turn(t) {
    if (t === "goblin" && !this.goblins.find((g) => !g.dead)) t = "player";

    this.turns++;

    this.__lastClick = null;
    this.__rawTurn = t;
    if (this.endTurnButton) this.endTurnButton.remove();
    if (this.turnData) {
      if (this.turnData.clearMove) this.turnData.clearMove();
      if (this.turnData.clearAttack) this.turnData.clearAttack();
    }
    document.activeElement.blur();

    this.animateCreatures();

    // Before triggering turn, test if game is in a win or loss state.
    const end = this.endCondition;
    if (end) this.__rawTurn = end;

    // For styling purposes, indicate the turn to the board.
    this.board.setAttribute("turn", this.__rawTurn);

    // Clear previous turn's data.
    this.turnData = {};

    if (end) {
      this.logs.push(end === "win" ? "You win!" : "You lost!");
      this.turnDisplay.innerHTML = end === "win" ? "YOU WIN!" : "YOU LOSE :(";

      const button = document.createElement("button");
      button.className = "game-trigger default";

      if (end === "win") {
        // Record to save that this level is complete.
        this.game.completeLevel(this.points);

        // Create next-level button.
        button.id = "next-level";
        button.innerHTML = "NEXT LEVEL";
        button.onclick = (e) => {
          e.stopPropagation();
          this.game.nextLevel();
        };
      } else {
        button.id = "retry";
        button.innerHTML = "RETRY";
        button.onclick = (e) => {
          e.stopPropagation();
          this.game.resetLevel();
        };
      }

      this.gameElement.appendChild(button);
    } else {
      this.logs.push(`${t === "player" ? "Your" : "Gobby"} turn...`);
      this.turnDisplay.innerHTML =
        t === "goblin" ? "GOBLIN'S TURN" : "YOUR TURN";

      if (t === "goblin") {
        if (this.delayGoblinTurn)
          this.logs.push(`The goblin(s) are considering their options...`);
        setTimeout(
          () => this.goblinTurn(),
          this.delayGoblinTurn ? Math.random() * 100 + 100 : 0,
        );
      } else if (t === "player") {
        // Setup player turn.
        const button = document.createElement("button");
        button.className = "game-trigger default";
        button.id = "end-turn";
        button.innerHTML = "END TURN";
        button.onclick = () => {
          if (this.turn === "player") this.turn = "goblin";
        };

        this.gameElement.appendChild(button);

        // If the player only has one animal, we auto-select it.
        const livingAnimals = this.animals.filter((f) => !f.dead);
        if (livingAnimals.length === 1) {
          livingAnimals[0].element.click();
          livingAnimals[0].element.focus();
        }
      }
    }
  }

  get turn() {
    return this.__rawTurn || "player";
  }

  get animals() {
    return this.creatures.filter((c) => c.creatureType === "animal");
  }

  get livingAnimals() {
    return this.animals.filter((a) => !a.dead);
  }

  get goblins() {
    return this.creatures.filter((c) => c.creatureType === "goblin");
  }

  get livingGoblins() {
    return this.goblins.filter((g) => !g.dead);
  }

  get endCondition() {
    /*
    WIN CONDITIONS:
    - One or more animals have escaped, and the rest (if any) are dead.
    or
    - All goblins are dead. (if the level has goblins)
    */
    if (this.escapes && !this.livingAnimals.length) return "win";

    if (this.hasGoblins && !this.goblins.find((g) => !g.dead)) return "win";

    /*
    LOSS CONDITIONS:
    - All animals are dead.
    */
    if (!this.animals.find((a) => !a.dead)) return "loss";

    return false;
  }

  toIndex = (x, y) => y * this.width + x;
  toXY = (i) => [i % this.width, Math.floor(i / this.width)];
  /**
   * Distance between two board indices.
   *
   * Modes:
   * - "manhattan": dx + dy. Counts orthogonal steps only (up, down, left, right),
   *   so a diagonal neighbor is 2 away. Use for 4-directional movement.
   * - "chebyshev": max(dx, dy). Counts steps where diagonals cost the same as
   *   orthogonal moves, so a diagonal neighbor is 1 away. Use for 8-directional
   *   movement (like a chess king).
   * - "euclidean": sqrt(dx² + dy²). Straight-line distance, so a diagonal neighbor
   *   is ~1.41 away. Use for ranges, radii, or line-of-sight, not step counts.
   *
   * @param {number} a - Index of the first tile.
   * @param {number} b - Index of the second tile.
   * @param {"manhattan" | "chebyshev" | "euclidean"} [mode="manhattan"] - How
   *   distance is measured (see above). Defaults to "manhattan".
   * @returns {number} The distance between the two tiles.
   */
  distance = (a, b, mode = "manhattan") => {
    const [x1, y1] = this.toXY(a);
    const [x2, y2] = this.toXY(b);

    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);

    switch (mode) {
      case "chebyshev":
        return Math.max(dx, dy);
      case "euclidean":
        return Math.hypot(dx, dy);
      default:
        return dx + dy;
    }
  };

  getTile(i, y) {
    if (y) i = this.toIndex(i, y);

    return this.board.querySelector(`button.tile:nth-child(${i + 1})`);
  }

  restoreExit(i) {
    if (!this.exits.includes(i)) return;

    const exit = this.getTile(i);

    const url = new URL(`assets/images/exit.png`, document.baseURI);
    exit.style.backgroundImage = `url("${url}")`;
  }

  getCreature(i, y) {
    if (y) i = this.toIndex(i, y);

    return this.creatures.find((x) => x.i === i);
  }

  removeCreature(creature) {
    creature.clear();

    this.creatures = this.creatures.filter((c) => c !== creature);
  }

  addGhost(creature) {
    const rect = creature.element.getBoundingClientRect();

    this.ghosts.push(
      new Ghost(
        this,
        rect.left,
        rect.top,
        creature.creatureType,
        creature.type,
      ),
    );
  }

  moveCreature(creature, destination) {
    const updatePosition = () => {
      creature.i = destination;

      this.game.soundPlayer.play("Move1.mp3", false, undefined, "effect");

      if (this.turnData?.clearAttack) this.turnData.clearAttack();
    };

    if (!document.startViewTransition) {
      updatePosition();
      return Promise.resolve();
    }

    return document.startViewTransition(updatePosition).updateCallbackDone;
  }

  goblin(i, type) {
    const creature = new Goblin(this, i, type);

    this.creatures.push(creature);

    return creature;
  }

  animal(i, type) {
    const creature = new Animal(this, i, type);

    this.creatures.push(creature);

    return creature;
  }

  convertToContextualLevel() {
    const board = [];

    this.exits.forEach((exit) => (board[exit] = 1));
    this.walls.forEach((wall) => (board[wall] = 2));
    this.creatures.forEach(
      ({ i, creatureType, type, health, maxHealth, dead, attack, id }) => {
        board[i] = { creatureType, type, health, maxHealth, dead, attack, id };
      },
    );

    return board;
  }

  async goblinTurn() {
    const possibleMoves = [];

    // Gather moves.
    for (const goblin of this.goblins.filter((g) => !g.dead)) {
      possibleMoves.push(...goblin.possibleMoves());
    }

    if (!possibleMoves.length) {
      this.logs.push(getRandom(logs.goblin.noMove));
      this.turn = "player";
    } else {
      const currentBoard = this.convertToContextualLevel();

      // Weigh options, and select a move.
      const WIN_SCORE = 10_000;

      const terminalUtility = (board, escapes) => {
        const pieces = board.filter(Boolean);
        const animals = pieces.filter((p) => p.creatureType === "animal");
        const livingAnimals = animals.filter((a) => a.health > 0);
        const livingGoblins = pieces.filter(
          (p) => p.creatureType === "goblin" && p.health > 0,
        );

        // Match this.endCondition's ordering and rules.
        if (animals.length === 0) return -WIN_SCORE;
        if (escapes > 0 && livingAnimals.length === 0) return -WIN_SCORE;
        if (livingGoblins.length === 0) return -WIN_SCORE;
        if (livingAnimals.length === 0) return WIN_SCORE;

        return null; // Non-terminal; zero is a valid utility.
      };

      const calculateBoardUtility = (board) => {
        const terminal = terminalUtility(board, this.escapes);
        if (terminal !== null) return terminal;

        const pieces = board.filter(Boolean);

        const damageFor = (creatureType) =>
          pieces
            .filter((p) => p.creatureType === creatureType)
            .reduce((sum, p) => sum + (1 - p.health / p.maxHealth), 0);

        const animalDamage = damageFor("animal");
        const goblinDamage = damageFor("goblin");

        const positioned = board.flatMap((piece, i) =>
          piece && typeof piece === "object" ? [{ ...piece, i }] : [],
        );

        const livingAnimals = positioned.filter(
          (p) => p.creatureType === "animal" && p.health > 0,
        );
        const livingGoblins = positioned.filter(
          (p) => p.creatureType === "goblin" && p.health > 0,
        );

        const goblinPressure = livingAnimals.reduce((sum, animal) => {
          const nearestGoblinDistance = Math.min(
            ...livingGoblins.map((goblin) =>
              this.distance(animal.i, goblin.i, "chebyshev"),
            ),
          );
          return sum + 1 / (nearestGoblinDistance + 1);
        }, 0);

        const exitProgress = livingAnimals.reduce((sum, animal) => {
          if (!this.exits.length) return sum;

          const nearestExitDistance = Math.min(
            ...this.exits.map((exit) =>
              this.distance(animal.i, exit, "chebyshev"),
            ),
          );
          return sum + 1 / (nearestExitDistance + 1);
        }, 0);

        return (
          10 * animalDamage -
          10 * goblinDamage +
          2 * goblinPressure -
          2 * exitProgress
        );
      };

      const calculateNeighbors = (i, board) => {
        const col = i % this.width;
        const offsets = [
          -this.width - 1,
          -this.width,
          -this.width + 1,
          -1,
          1,
          this.width - 1,
          this.width,
          this.width + 1,
        ];

        const indices = offsets
          .map((offset) => i + offset)
          .filter(
            (j) =>
              j >= 0 &&
              j < board.length &&
              j !== i &&
              Math.abs((j % this.width) - col) <= 1,
          );

        return indices
          .map((j) => [j, board[j]])
          .filter(([_, value]) => value && typeof value === "object")
          .map(([i, value]) => ({ ...value, i }));
      };

      const calculateMoveOutcome = (move) => {
        const outcome = JSON.parse(JSON.stringify(currentBoard));

        if (move.move === "attack") {
          const target = outcome[move.target.i];
          outcome[move.target.i] = {
            ...target,
            health: Math.max(target.health - move.goblin.attack, 0),
            dead: target.health - move.goblin.attack <= 0,
          };
        } else if (move.move === "chase") {
          const subPath = move.path.slice(0, move.goblin.config.movement);
          const target = this.toIndex(...subPath[subPath.length - 1]);

          const adjacentAnimals = calculateNeighbors(target, outcome).filter(
            (a) => a.creatureType === "animal",
          );

          const reachedTarget = adjacentAnimals.find(
            (a) => a.id === move.target.id,
          );

          outcome[target] = outcome[move.goblin.i];
          outcome[move.goblin.i] = 0;

          if (reachedTarget) {
            outcome[reachedTarget.i] = {
              ...reachedTarget,
              health: Math.max(reachedTarget.health - move.goblin.attack, 0),
              dead: reachedTarget.health - move.goblin.attack <= 0,
            };
          }
        }

        return outcome;
      };

      for (const i in possibleMoves) {
        const move = possibleMoves[i];

        const before = calculateBoardUtility(currentBoard);

        move.utility =
          calculateBoardUtility(calculateMoveOutcome(move)) - before;
      }

      const idealMove = possibleMoves.sort((a, b) => b.utility - a.utility)[0];

      await idealMove.goblin.move(idealMove);

      this.turn = "player";
    }
  }

  animateCreatures() {
    this.creatures.forEach((creature) => {
      creature.genericAnimate();
      creature.animate();
    });
  }

  canAnimalAttack(animal) {
    return !animal.dead && animal.hasLivingGoblinNeighbors;
  }

  hasPossibleAnimalAttack() {
    return this.animals.some((animal) => this.canAnimalAttack(animal));
  }

  async triggerAttack(attacker, creature) {
    this.game.soundPlayer.play("UI1.mp3", false, undefined, "effect");

    if (
      attacker.creatureType !== "animal" ||
      creature.creatureType !== "goblin"
    )
      throw new Error("Fight triggered in the wrong direction");

    const attackingAnimals = attacker.livingAnimalNeighbors;

    const attackableGoblins = attacker.livingGoblinNeighbors.filter(
      (g) => g !== creature,
    );

    this.logs.push(
      `Your ${attackingAnimals.map((a) => a.type).join(", ")} ${attackingAnimals.length > 1 ? "are" : "is"} attacking a ${creature.type} goblin!`,
    );

    this.turnData.fight = new Fight(
      this,
      [attacker, ...attackingAnimals],
      [creature, ...attackableGoblins],
    );

    const result = await this.turnData.fight.start();
    this.logs.push(
      `You ${result === "win" ? "won" : "lost"} that encounter...`,
    );

    this.turnData.fight.cleanup();

    this.turn = result === "win" ? "player" : "goblin";
  }

  async click(i) {
    if (this.turn !== "player") return;

    const lastClick =
      !isNaN(this.__lastClick) && this.getCreature(this.__lastClick);

    const creature = this.getCreature(i);

    const setupMove = (creature) => {
      if (this.turnData.moved) return;
      this.turnData.clearMove?.();

      const moves = creature.getPossibleMoves();
      const selectedElement = creature.element;

      const clearMove = () => {
        moves.forEach((tile) => {
          const element = this.getTile(tile);
          element.classList.remove("moveable");
          element.style.setProperty("--delay", null);
        });

        selectedElement.removeEventListener("blur", clearMove);
      };

      moves.forEach((tile) => {
        const element = this.getTile(tile);
        element.classList.toggle("moveable", true);

        const distance = this.distance(creature.i, tile, "chebyshev");

        element.style.setProperty("--delay", `${distance * 50}ms`);
      });

      this.turnData.clearMove = clearMove;
      selectedElement.addEventListener("blur", clearMove);
    };

    const setupAttack = (creature) => {
      this.turnData.clearAttack?.();

      const possibleEnemies = creature.livingGoblinNeighbors;

      const possibleAllies = creature.livingAnimalNeighbors;

      const selectedElement = creature.element;

      const clearAttack = () => {
        possibleEnemies.forEach((enemy) => {
          enemy.element.classList.remove("attackable");
          enemy.element.style.setProperty("--delay", null);
        });
        possibleAllies.forEach((ally) => {
          ally.element.classList.remove("ally");
          ally.element.style.setProperty("--delay", null);
        });
        selectedElement.removeEventListener("blur", keepFocus);
      };

      const keepFocus = (event) => {
        const isAttackTarget =
          event.relatedTarget?.classList.contains("attackable");

        if (
          this.turnData.selectedAnimal === creature &&
          isAttackTarget &&
          this.turn === "player" &&
          this.turnData.clearAttack === clearAttack
        ) {
          selectedElement.focus();
        } else clearAttack();
      };

      this.turnData.clearAttack = clearAttack;

      possibleEnemies.forEach((enemy, i) => {
        enemy.element.classList.add("attackable");
        enemy.element.style.setProperty("--delay", `${i * 100}ms`);
      });

      if (possibleEnemies.length) {
        possibleAllies.forEach((ally, i) => {
          ally.element.classList.add("ally");
          ally.element.style.setProperty("--delay", `${i * 100}ms`);
        });

        selectedElement.addEventListener("blur", keepFocus);
        selectedElement.focus();
      }
    };

    // Tile is empty.
    if (!creature) {
      // If an animal is selected, lets try to move it.
      if (
        lastClick &&
        lastClick.creatureType === "animal" &&
        !lastClick.dead &&
        !this.turnData.moved
      ) {
        const moveable = lastClick.getPossibleMoves().includes(i);

        if (moveable) {
          // Move the animal.
          this.logs.push(
            `Moved ${lastClick.type} to (${this.toXY(lastClick.i).join(", ")})`,
          );
          this.turnData.clearAttack?.();
          this.turnData.clearMove?.();
          this.turnData.moved = true;
          await this.moveCreature(lastClick, i);

          // Check if the player moved to an exit. If so end their turn.
          if (this.exits.includes(i)) {
            lastClick.exit();
            this.turn = "goblin";
            return;
          }

          this.animateCreatures();

          if (!this.hasPossibleAnimalAttack()) {
            this.turn = "goblin";
            return;
          }

          setupAttack(lastClick);
        } else {
          this.logs.push("Tile unreachable...");

          // Clear the move
          this.turnData.clearMove?.();
          this.turnData.clearAttack?.();
          this.turnData.clearMove = null;
          this.turnData.clearAttack = null;
          this.turnData.selectedAnimal = null;
          this.__lastClick = null;
          return;
        }
      }
    } else {
      // Tile is not empty.
      if (creature.creatureType === "animal" && !creature.dead) {
        // Handle animal click.
        this.turnData.selectedAnimal = creature;
        setupMove(creature);
        setupAttack(creature);
      } else if (
        this.turnData.selectedAnimal &&
        this.turnData.selectedAnimal.livingGoblinNeighbors.includes(creature) &&
        !creature.dead
      ) {
        this.triggerAttack(this.turnData.selectedAnimal, creature);
      }
    }

    this.__lastClick = i;
  }

  pause() {
    if (this.pauseMenu) {
      this.pauseMenu.classList.toggle("close", true);
      this.pauseMenu.children[0].addEventListener("animationend", (e) => {
        if (e.animationName === "fight-end") {
          this.pauseMenu.parentNode.removeChild(this.pauseMenu);
          this.pauseMenu = null;
        }
      });
    } else {
      this.pauseMenu = document.createElement("div");
      this.pauseMenu.className = "pause-menu";

      this.pauseMenu.innerHTML = `
        <div class="menu-inner">
          <h2>PAUSED</h2>
        </div>
      `;

      this.pauseMenu.addEventListener("click", () => this.pause());

      this.pauseMenu.children[0].addEventListener("click", (e) =>
        e.stopPropagation(),
      );

      const buttons = [
        {
          label: "resume",
          onclick: () => this.pause(),
        },
        {
          label: "restart",
          onclick: () => this.game.resetLevel(),
        },
        {
          label: "levels",
          onclick: () => (this.game.screen = "levels"),
        },
        {
          label: "home",
          onclick: () => {
            this.game.screen = "menu";
          },
        },
      ];

      for (const b of buttons) {
        const button = document.createElement("button");
        button.className = "default";
        button.onclick = b.onclick;
        button.innerHTML = b.label;

        this.pauseMenu.children[0].appendChild(button);
      }

      document.body.appendChild(this.pauseMenu);
    }
  }

  buildBoard() {
    const { level, size } = this;

    // Create elements.
    this.board.style.gridTemplateColumns = "1fr ".repeat(this.width).trim();
    this.board.innerHTML = null;

    for (let i = 0; i < size; i++) {
      const button = document.createElement("button");
      button.className = "tile";
      button.onclick = (e) => {
        e.stopPropagation();

        this.click(i);
      };

      this.board.appendChild(button);
    }

    // Build level items.
    level.forEach((n, i) => {
      switch (n) {
        case 1:
          const exit = this.getTile(i);

          exit.classList.toggle("exit", true);
          const url = new URL(`assets/images/exit.png`, document.baseURI);
          exit.style.backgroundImage = `url("${url}")`;
          this.exits.push(i);
          break;

        case 2:
        case 3:
          const wall = this.getTile(i);
          wall.classList.toggle("wall", true);
          if (n === 3) wall.classList.toggle("hidden", true);
          this.walls.push(i);
          break;

        case 0:
          break;

        default:
          if (Object.keys(goblinTypes).includes(n)) {
            this.hasGoblins = true;
            this.goblin(i, n);
          } else if (Object.keys(animalTypes).includes(n)) {
            this.animal(i, n);
          }
      }
    });

    // Build pause button/menu and points display.
    const header = document.createElement("header");

    this.pointsDisplay = document.createElement("p");
    this.pointsDisplay.className = "points";
    this.pointsDisplay.innerHTML = `<b>0</b>PTS`;

    this.pauseButton = document.createElement("button");
    this.pauseButton.className = "pause default";
    this.pauseButton.innerHTML =
      "<span></span><span></span><p>Pause the game</p>";
    this.pauseButton.onclick = () => this.pause();

    header.appendChild(this.pointsDisplay);
    header.appendChild(this.pauseButton);

    document.body.prepend(header);

    this.logs.push("Kill all goblins or move all animals to the exit.");
    this.turn = "player";

    // Stop playing music
    if (this.__levelSource.song) {
      this.game.soundPlayer.playMusic(this.__levelSource.song);
    } else {
      this.game.soundPlayer.stopByTag("music");
    }
  }
}
