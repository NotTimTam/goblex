export default class Ghost {
  constructor(board, x, y, creatureType, type) {
    this.board = board;

    this.x = x;
    this.y = y;
    this.creatureType = creatureType;
    this.type = type;

    this.graphic();
  }

  fly() {
    const maxX =
      Math.max(0, window.innerWidth - this.element.offsetWidth) - 100;
    const maxY =
      Math.max(0, window.innerHeight - this.element.offsetHeight) - 100;

    this.element.style.setProperty("--left", 100 + Math.random() * maxX + "px");
    this.element.style.setProperty("--top", 100 + Math.random() * maxY + "px");

    setTimeout(() => this.fly(), Math.random() * 2000 + 3000);
  }

  graphic() {
    this.element = document.createElement("div");
    this.element.className = "ghost fade-in";
    this.element.setAttribute("type", this.creatureType);

    const sprite = document.createElement("span");
    sprite.className = "sprite";

    const url = new URL(
      `assets/images/${this.creatureType}s/${this.type}.png`,
      document.baseURI,
    );
    sprite.style.backgroundImage = `url("${url}")`;
    this.element.appendChild(sprite);

    const wingURL = new URL(`assets/images/wing.png`, document.baseURI);
    this.element.style.setProperty("--wing", `url("${wingURL}")`);

    this.element.style.setProperty("--left", `${this.x}px`);
    this.element.style.setProperty("--top", `${this.y - 200}px`);
    document.body.appendChild(this.element);

    this.element.addEventListener("animationend", (e) => {
      if (e.animationName === "ghost-fade-in") {
        this.element.classList.toggle("fade-in", false);
        this.element.style.setProperty("--top", `${this.y - 200}px`);
        this.fly();
      }
    });
  }
}
