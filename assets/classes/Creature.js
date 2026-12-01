import { healthbar } from "../util/creatures.js";

let nextCreatureId = 0;

export default class Creature {
  constructor(board, i, creatureType, type) {
    this.id = ++nextCreatureId;
    this.board = board;
    this.creatureType = creatureType;
    this.type = type;

    this.__rawI = null;
    this.i = i;
  }

  get health() {
    return this.__rawHealth;
  }

  set health(n) {
    if (n < this.__rawHealth) {
      this.element.addEventListener("animationend", (e) => {
        if (e.animationName === "shake")
          e.target.classList.toggle("hit", false);
      });
      this.element.classList.toggle("hit", true);
    }

    this.__rawHealth = Math.min(Math.max(n, 0), this.maxHealth || Infinity);

    if (this.dead) {
      if (this.board.removeDeadCreatures) {
        this.board.addGhost(this);
        this.board.removeCreature(this);
      } else {
        this.element.classList.toggle("dead", true);
      }
    }
  }

  get maxHealth() {
    return this.__rawMaxHealth || 0;
  }

  set maxHealth(n) {
    this.__rawMaxHealth = n;
  }

  get dead() {
    return this.health <= 0;
  }

  get i() {
    return this.__rawI;
  }

  set i(n) {
    if (this.__rawI !== null && this.element) {
      this.clear();
    }

    this.__rawI = n;

    this.graphic();
  }

  get frame() {
    return this.__rawFrame ?? 0;
  }

  set frame(n) {
    this.__rawFrame = n;
    this.element.style.setProperty("--frame", this.__rawFrame);
  }

  get element() {
    return this.board.board.querySelector(
      `button.tile:nth-child(${this.i + 1})`,
    );
  }

  get neighbors() {
    return this.board.creatures.filter(
      (f) => f !== this && this.board.distance(f.i, this.i, "chebyshev") < 2,
    );
  }

  get livingNeighbors() {
    return this.neighbors.filter((c) => !c.dead);
  }

  get goblinNeighbors() {
    return this.neighbors.filter((g) => g.creatureType === "goblin");
  }

  get animalNeighbors() {
    return this.neighbors.filter((a) => a.creatureType === "animal");
  }

  get livingGoblinNeighbors() {
    return this.neighbors.filter((g) => g.creatureType === "goblin" && !g.dead);
  }

  get livingAnimalNeighbors() {
    return this.neighbors.filter((a) => a.creatureType === "animal" && !a.dead);
  }

  clear() {
    this.element.style = null;
    this.element.removeAttribute("type");
    this.element.classList.toggle("dead", false);
    this.element.innerHTML = null;

    // If the tile is an exit, swap it back to display as such.
    this.board.restoreExit(this.i);
  }

  get healthbar() {
    return (
      this.element.querySelector("div.healthbar") ||
      (() => {
        const hb = healthbar();

        this.element.appendChild(hb);
        hb.style.viewTransitionName = `creature-hb-${this.id}`;

        return hb;
      })()
    );
  }

  graphic() {
    this.element.setAttribute("type", this.creatureType);

    const sprite = document.createElement("span");
    sprite.className = "sprite";

    const url = new URL(
      `assets/images/${this.creatureType}s/${this.type}.png`,
      document.baseURI,
    );
    sprite.style.backgroundImage = `url("${url}")`;

    sprite.style.viewTransitionName = `creature-sprite-${this.id}`;
    this.element.appendChild(sprite);

    this.genericAnimate();
  }

  genericAnimate() {
    this.healthbar.children[0].style.width = `${Math.max((this.health / this.maxHealth) * 100, 0)}%`;
  }
}
