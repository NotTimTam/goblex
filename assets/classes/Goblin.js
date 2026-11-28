import { EMOTIONS, goblins } from "../util/creatures.js";
import { capitalizeWords } from "../util/display.js";
import findPath from "../util/pathfinding.js";

import Creature from "./Creature.js";

export default class Goblin extends Creature {
  constructor(board, i, type) {
    if (!(type in goblins))
      throw new Error(`No goblins exists with type "${type}"`);

    super(board, i, "goblin", type);

    this.health = this.config.health;
    this.maxHealth = this.config.health;
    this.attack = this.config.attack;
  }

  get config() {
    return goblins[this.type];
  }

  animate() {
    const FEAR_THRESHHOLD = 2;

    const neighbors = this.neighbors.filter((c) => !c.dead);
    const animals = neighbors.filter((c) => c.creatureType === "animal").length;
    const allies = neighbors.filter((c) => c.creatureType === "goblin").length;

    const scared = animals - allies >= FEAR_THRESHHOLD;

    if (this.dead) this.frame = EMOTIONS.dead;
    else if (this.lastKill) this.frame = EMOTIONS.happy;
    else if (animals) {
      this.frame = scared ? EMOTIONS.scared : EMOTIONS.scheming;
    } else this.frame = EMOTIONS.normal;
  }

  get attackableAnimals() {
    return this.neighbors.filter((n) => n.creatureType === "animal" && !n.dead);
  }

  possibleMoves() {
    /*
    Goblin AI breakdown:
    - A goblin that has the ability to attack on the board always attacks first.
    - A goblin who does not have the ability to attack, but does have another
    behavior 'ability' will default to that.
    - Otherwise, a goblin will do nothing.
     */

    delete this.lastKill;

    const possibleMoves = [];

    this.attackableAnimals.forEach((edible) =>
      possibleMoves.push({
        goblin: this,
        move: "attack",
        target: edible,
      }),
    );

    if (this.config.movement) {
      const targets = this.board.animals
        .filter((a) => !a.dead)
        .sort(
          (a, b) =>
            this.board.distance(this.i, a.i, "chebyshev") -
            this.board.distance(this.i, b.i, "chebyshev"),
        );

      if (
        targets.length &&
        this.board.distance(this.i, targets[0].i, "chebyshev") > 1
      ) {
        const path = findPath(
          this.board.toXY(this.i),
          this.board.toXY(targets[0].i),
          [
            ...this.board.creatures
              .filter((c) => c !== this && c !== targets[0])
              .map((c) => this.board.toXY(c.i)),
            ...this.board.exits.map((i) => this.board.toXY(i)),
            ...this.board.walls.map((i) => this.board.toXY(i)),
          ],
          this.board.width,
          this.board.height,
        );

        if (path)
          possibleMoves.push({
            goblin: this,
            move: "chase",
            path,
            target: targets[0],
          });
      }
    }

    return possibleMoves;
  }

  async move(data) {
    const { move, target } = data;

    if (move === "attack") {
      const { fromMove } = data;

      target.health -= this.attack;

      this.board.logs.push(
        `${fromMove ? "The" : "A"} goblin ${this.type} attacked ${fromMove ? "the " : "a "}${target.type} for ${this.attack}HP`,
      );

      if (target.health <= 0) {
        this.board.logs.push(`${capitalizeWords(target.type)} died!`);

        this.lastKill = true;

        this.board.game.soundPlayer.play(
          "Gore1.mp3",
          false,
          this.board.game.settings.effects,
          "effect",
        );
      } else {
        this.board.game.soundPlayer.play(
          "Gore2.mp3",
          false,
          this.board.game.settings.effects,
          "effect",
        );
      }
    } else if (move === "chase") {
      const { path } = data;
      const subPath = path.slice(0, this.config.movement);

      this.board.logs.push(
        `A goblin ${this.type} is moving towards a ${target.type}`,
      );

      if (this.board.delayGoblinTurn) {
        for (let i = 0; i < subPath.length; i++) {
          if (i > 0) {
            await new Promise((resolve) => setTimeout(resolve, 250));
          }

          await this.board.moveCreature(
            this,
            this.board.toIndex(...subPath[i]),
          );
        }
      } else if (subPath.length) {
        await this.board.moveCreature(
          this,
          this.board.toIndex(...subPath[subPath.length - 1]),
        );
      }

      // Attack after a move if possible
      if (this.attackableAnimals.length) {
        if (this.board.delayGoblinTurn)
          await new Promise((resolve) => setTimeout(resolve, 500));
        await this.move({
          move: "attack",
          target: this.attackableAnimals[0],
          fromMove: true,
        });
      }
    }
  }
}
