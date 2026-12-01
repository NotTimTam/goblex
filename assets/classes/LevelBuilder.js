import { animals, goblins } from "../util/creatures.js";
import { levelPreview } from "../util/levels.js";
import Board from "./Board.js";

export default class LevelBuilder {
  constructor(game) {
    this.game = game;

    this.btns = [];
    this.tiles = [];
    this.currentTool = null;

    this.buildUI();
    this.unsavedChanges = false;
  }

  set playerLevels(n) {
    localStorage.setItem("goblex_player_levels", JSON.stringify(n));
  }

  get playerLevels() {
    let levels = localStorage.getItem("goblex_player_levels");

    if (levels) levels = JSON.parse(levels);
    else levels = {};

    return levels;
  }

  set levelIndex(n) {
    if (n === null) {
      const indices = Object.keys(this.playerLevels)
        .map(Number)
        .filter(Number.isInteger);
      this.__rawLevelIndex = indices.length ? Math.max(...indices) + 1 : 0;
    } else {
      this.__rawLevelIndex = n;
    }
  }

  get levelIndex() {
    if (this.__rawLevelIndex !== undefined) return this.__rawLevelIndex;

    this.__rawLevelIndex = Object.keys(this.playerLevels).length;
    return this.__rawLevelIndex;
  }

  get level() {
    return {
      width: this.size[0],
      tiles: "0"
        .repeat(this.size[0] * this.size[1])
        .split("")
        .map((n, i) => this.tiles[i] || +n)
        .join(","),
    };
  }

  get size() {
    return this.__rawSize ?? [0, 0];
  }

  set size(n) {
    const [oldWidth, oldHeight] = this.size;
    const previousTiles = this.tiles;
    const [width, height] = [
      Math.max(1, Math.min(n[0] ?? 1, 24)),
      Math.max(1, Math.min(n[1] ?? 1, 24)),
    ];
    const remappedTiles = [];

    if (oldWidth > 0) {
      previousTiles.forEach((tile, oldIndex) => {
        if (tile == null) return;

        const x = oldIndex % oldWidth;
        const y = Math.floor(oldIndex / oldWidth);
        if (x >= width || y >= height || y >= oldHeight) return;

        remappedTiles[y * width + x] = tile;
      });
    }

    this.__rawSize = [width, height];
    this.tiles = remappedTiles;

    this.canvas.style.gridTemplateColumns = `repeat(${this.__rawSize[0]}, var(--tile-size))`;
    this.canvas.style.gridTemplateRows = `repeat(${this.__rawSize[1]}, var(--tile-size))`;

    this.rebuildTiles();

    const previousTool = this.currentTool;
    this.tiles.forEach((tile, i) => {
      if (tile === null) return;
      this.currentTool = !isNaN(+tile) ? +tile : tile;
      this.setTile(i);
    });
    this.currentTool = previousTool;

    this.updateStage?.(this.centerScroll);
  }

  toIndex = (x, y) => y * this.size[0] + x;
  toXY = (i) => [i % this.size[0], Math.floor(i / this.size[0])];

  getTile(i, y) {
    if (y) i = this.toIndex(i, y);

    return this.canvas.querySelectorAll("button.tile")[i] ?? null;
  }

  clearTile(i) {
    this.tiles[i] = null;

    const element = this.getTile(i);

    element.className = "tile";
    element.style = null;
  }

  setTile(i) {
    if (this.currentTool === "loading") return;

    this.clearTile(i);
    const element = this.getTile(i);

    if (!isNaN(this.currentTool)) {
      this.tiles[i] = this.currentTool;

      if (this.currentTool === 1) element.classList.toggle("exit", true);
      else if (this.currentTool === 2) {
        element.style.setProperty("--icon", Board.wallTexture);
        element.classList.toggle("wall", true);
      } else if (this.currentTool === 3) {
        element.classList.toggle("wall", true);
        element.classList.toggle("hidden", true);
      }
    } else {
      const type =
        (Object.keys(animals).includes(this.currentTool) && "animals") ||
        (Object.keys(goblins).includes(this.currentTool) && "goblins");

      if (type) {
        this.tiles[i] = this.currentTool;
        element.style.setProperty(
          "--icon",
          `url(${new URL(`assets/images/${type}/${this.currentTool}.png`, document.baseURI)}) `,
        );
        element.classList.toggle("creature", true);
        element.classList.toggle(type, true);
      }
    }
  }

  rebuildTiles() {
    const [width, height] = this.size;

    this.canvas.querySelectorAll("button.tile").forEach((t) => t.remove());

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tile = document.createElement("button");
        tile.className = "tile";

        tile.onmouseenter = (e) => {
          e.stopPropagation();

          if (this.btns[0]) this.leftClick(this.toIndex(x, y));
          else if (this.btns[2]) this.rightClick(this.toIndex(x, y));
        };
        tile.onmousedown = (e) => {
          if (e.button === 0) this.leftClick(this.toIndex(x, y));
          else if (e.button === 2) this.rightClick(this.toIndex(x, y));
        };

        tile.onmouseover = () => {
          if (this.currentTool)
            this.tooltip.innerHTML = "Click to set. Right click to clear.";
        };
        tile.onmouseleave = () => {
          this.tooltip.innerHTML = null;
        };

        this.canvas.appendChild(tile);
      }
    }
  }

  openCreatures(creatureType, creatures, toolButton) {
    const creaturePopup = document.createElement("div");
    creaturePopup.className = "creatures";

    this.toolbar.prepend(creaturePopup);

    creaturePopup.innerHTML = null;

    for (const [type, creature] of Object.entries(creatures)) {
      const button = document.createElement("button");
      button.className = `creature ${creatureType}`;
      button.style.backgroundImage = `url(${new URL(
        `assets/images/${creatureType}/${type}.png`,
        document.baseURI,
      )})`;
      button.style.backgroundSize =
        creatureType === "animals" ? "400%" : "500%";
      button.onclick = () => {
        this.currentTool = type;
        toolButton.style.setProperty("--icon", button.style.backgroundImage);

        creaturePopup.remove();
      };

      const stats = document.createElement("p");
      stats.className = "stats";
      stats.innerHTML = `HP ${creature.health} \u2013 ATK ${creature.attack}\
      <br>${creatureType === "goblins" && creature.movement ? `CAN MOVE` : ""}`;

      button.appendChild(stats);

      creaturePopup.appendChild(button);
    }
  }

  buildUI() {
    this.canvasResizeObserver?.disconnect();

    if (this._outsideMenuHandler) {
      document.removeEventListener("pointerdown", this._outsideMenuHandler);
    }

    document.body.innerHTML = `<main class="level-builder"></main>`;

    // Create context menu
    this.contextMenu = document.createElement("header");
    this.contextMenu.className = "context-menu";
    document.body.prepend(this.contextMenu);

    const buttons = [
      {
        label: "File",
        menu: [
          {
            label: "New level",
            onclick: () => {
              const conf =
                !this.tiles.length ||
                !this.unsavedChanges ||
                confirm(
                  "Clear the board and reset? Make sure you save your current editor first!",
                );

              if (conf) {
                this.btns = [];
                this.tiles = [];
                this.currentTool = null;
                this.levelIndex = null;

                this.buildUI();
              }
            },
          },

          {
            label: "Open level",
            onclick: () => {
              const popup = document.createElement("div");
              popup.className = "level-dialog";
              popup.innerHTML = `<div class="dialog-inner"><h2>Open level</h2><p>Right click levels to erase them.</p><div class="levels"></div></div>`;

              popup.onclick = () => {
                popup.remove();
              };

              popup.children[0].addEventListener("click", (e) =>
                e.stopPropagation(),
              );

              const levelList = popup.children[0].children[2];

              levelList.addEventListener(
                "wheel",
                (e) => {
                  // Ignore if the user is already scrolling horizontally
                  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

                  // Let the page scroll normally once we hit either edge
                  const atStart = levelList.scrollLeft <= 0 && e.deltaY < 0;
                  const atEnd =
                    Math.ceil(levelList.scrollLeft + levelList.clientWidth) >=
                      levelList.scrollWidth && e.deltaY > 0;
                  if (atStart || atEnd) return;

                  e.preventDefault();
                  levelList.scrollLeft += e.deltaY;
                },
                { passive: false },
              );

              const loadLevels = () => {
                levelList.innerHTML = null;

                if (!Object.keys(this.playerLevels).length) {
                  levelList.innerHTML = "Create some levels first!";
                } else
                  for (const [index, level] of Object.entries(
                    this.playerLevels,
                  )) {
                    const levelButton = document.createElement("button");
                    levelButton.className = "level default";
                    levelButton.innerHTML = `<p>PLAYER-${index}</p>`;
                    levelButton.onclick = (e) => {
                      const conf =
                        !this.tiles.length ||
                        !this.unsavedChanges ||
                        confirm(
                          "Opening this level will erase the current level. Make sure you save it first!",
                        );

                      if (!conf) return;

                      popup.remove();

                      const tiles = level.tiles.split(",");
                      const newTiles = [];

                      this.size = [
                        level.width,
                        Math.floor(tiles.length / level.width),
                      ];

                      for (const i in tiles) {
                        const tile = tiles[i];

                        if (tile === "0") continue;

                        if (
                          ![
                            "1",
                            "2",
                            "3",
                            ...Object.keys(animals),
                            ...Object.keys(goblins),
                          ].includes(tile)
                        )
                          throw new Error(`Invalid tile '${tile}'`);

                        newTiles[i] = tile;
                      }

                      this.tiles = newTiles;
                      this.size = this.size;
                      this.levelIndex = index;
                    };
                    levelButton.oncontextmenu = (e) => {
                      e.preventDefault();
                      e.stopPropagation();

                      const conf = confirm(
                        "Are you sure you want to delete this level?",
                      );

                      if (conf) {
                        const newLevels = { ...this.playerLevels };
                        delete newLevels[index];

                        this.playerLevels = newLevels;
                        loadLevels();
                      }
                    };

                    setTimeout(async () => {
                      levelButton.appendChild(await levelPreview(level));
                    }, 0);

                    levelList.appendChild(levelButton);
                  }
              };

              loadLevels();

              const back = document.createElement("button");
              back.className = "default back";
              back.innerHTML = "Cancel";
              back.onclick = () => popup.remove();
              popup.children[0].appendChild(back);

              document.body.appendChild(popup);
            },
          },

          {
            label: "Save level",
            onclick: () => {
              const levels = { ...this.playerLevels };
              levels[this.levelIndex] = this.level;

              this.playerLevels = levels;
              this.unsavedChanges = false;
            },
            disabled: () => !this.tiles.length,
          },

          {
            label: "Copy level to clipboard",
            onclick: async () => {
              await navigator.clipboard.writeText(JSON.stringify(this.level));
            },
            disabled: () => !this.tiles.length,
          },

          {
            label: "Paste level from clipboard",
            onclick: async () => {
              const data = await navigator.clipboard.readText();

              try {
                const parsed = JSON.parse(data);

                if (!parsed.width || typeof parsed.width !== "number")
                  throw new Error(
                    "Pasted level has no valid 'width' parameter",
                  );

                if (!parsed.tiles || typeof parsed.tiles !== "string")
                  throw new Error(
                    "Pasted level has no valid 'tiles' parameter",
                  );

                const tiles = parsed.tiles.split(",");
                const newTiles = [];

                this.size = [
                  parsed.width,
                  Math.floor(tiles.length / parsed.width),
                ];

                for (const i in tiles) {
                  const tile = tiles[i];

                  if (tile === "0") continue;

                  if (
                    ![
                      "1",
                      "2",
                      "3",
                      ...Object.keys(animals),
                      ...Object.keys(goblins),
                    ].includes(tile)
                  )
                    throw new Error(`Invalid tile '${tile}'`);

                  newTiles[i] = tile;
                }

                this.tiles = newTiles;
                this.size = this.size;
              } catch (err) {
                alert("No valid level data in clipboard: " + err.message);
              }
            },
          },

          {
            label: "Create level pack",
            onclick: () => {
              const popup = document.createElement("div");
              popup.className = "pack-dialog";
              popup.innerHTML = `<div class="dialog-inner"><h2>Create pack</h2><p>Name your pack, pick your levels, and click export.</p><input maxlength="32" type="text" placeholder="Pack name"></input><div class="levels"></div></div>`;

              popup.onclick = () => {
                popup.remove();
              };

              popup.children[0].addEventListener("click", (e) =>
                e.stopPropagation(),
              );

              const levelList = popup.children[0].children[3];

              let levelChoices = [];

              levelList.addEventListener(
                "wheel",
                (e) => {
                  // Ignore if the user is already scrolling horizontally
                  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

                  // Let the page scroll normally once we hit either edge
                  const atStart = levelList.scrollLeft <= 0 && e.deltaY < 0;
                  const atEnd =
                    Math.ceil(levelList.scrollLeft + levelList.clientWidth) >=
                      levelList.scrollWidth && e.deltaY > 0;
                  if (atStart || atEnd) return;

                  e.preventDefault();
                  levelList.scrollLeft += e.deltaY;
                },
                { passive: false },
              );

              const loadLevels = () => {
                levelList.innerHTML = null;

                if (!Object.keys(this.playerLevels).length) {
                  levelList.innerHTML = "Create some levels first!";
                } else
                  for (const [index, level] of Object.entries(
                    this.playerLevels,
                  )) {
                    const levelButton = document.createElement("button");
                    levelButton.className = "level default";
                    levelButton.innerHTML = `<p>PLAYER-${index}</p><div class="checkbox"></div>`;
                    levelButton.setAttribute("index", +index);
                    levelButton.onclick = (e) => {
                      if (levelChoices.includes(+index)) {
                        levelChoices = levelChoices.filter((c) => c !== +index);
                        levelButton.children[1].classList.toggle(
                          "active",
                          false,
                        );
                      } else {
                        levelChoices.push(+index);
                        levelButton.children[1].classList.toggle(
                          "active",
                          true,
                        );
                      }

                      for (const button of levelList.querySelectorAll(
                        "button.level",
                      )) {
                        const index = +button.getAttribute("index");
                        button.children[1].innerHTML =
                          levelChoices.indexOf(+index) !== -1
                            ? levelChoices.indexOf(+index) + 1
                            : null;
                      }
                    };

                    setTimeout(async () => {
                      levelButton.appendChild(await levelPreview(level));
                    }, 0);

                    levelList.appendChild(levelButton);
                  }
              };

              loadLevels();

              const back = document.createElement("button");
              back.className = "default back";
              back.innerHTML = "Cancel";
              back.onclick = () => popup.remove();

              const confirm = document.createElement("button");
              confirm.className = "default confirm";
              confirm.innerHTML = "Create";
              confirm.onclick = () => {
                const title = popup.querySelector("input").value.trim();

                if (title === "") return alert("You must create a pack name");

                if (!levelChoices.length)
                  return alert("You must pick at least one level");

                const pack = {
                  __v: 0,
                  title,
                  data: Object.fromEntries(
                    levelChoices.map((index, i) => [
                      i,
                      this.playerLevels[index],
                    ]),
                  ),
                };

                const html = `
                  <!DOCTYPE html>
                  <html>
                    <head>
                      <title>Pack Export</title>
                    </head>
                    <body style="color: #fff; background: #000;">
                      <h1>Your pack export</h1>
                      <code>
                      ${JSON.stringify(pack, null, 2)}
                      </code>
                      <button onclick='copyToClipboard()'>Copy to clipboard</button>

                      <script>
                        async function copyToClipboard() {
                          const pack = \`${JSON.stringify(pack)}\`;
                          await navigator.clipboard.writeText(pack);
                        }
                      </script>
                    </body>
                  </html>
                `;

                const blob = new Blob([html], { type: "text/html" });
                const url = URL.createObjectURL(blob);

                popup.remove();
                window.open(url, "_blank");
              };

              const view = document.createElement("div");
              view.className = "view";
              view.appendChild(back);

              if (Object.keys(this.playerLevels).length)
                view.appendChild(confirm);

              popup.children[0].appendChild(view);

              document.body.appendChild(popup);
            },
          },

          {
            label: "Exit builder",
            onclick: async () => {
              const conf =
                !this.tiles.length ||
                !this.unsavedChanges ||
                confirm("Exit level builder without saving?");

              if (conf) this.game.screen = "menu";
            },
          },
        ],
      },
    ];

    for (const i in buttons) {
      const button = buttons[i];

      const contextButton = document.createElement("button");
      contextButton.className = "default";
      contextButton.innerHTML = button.label;

      const closeMenu = () => {
        contextButton.removeAttribute("aria-expanded");

        const dropdown = this.contextMenu.querySelector(
          `div.dropdown[id="${i}"]`,
        );

        if (dropdown) dropdown.remove();
      };

      this._outsideMenuHandler = (e) => {
        if (!this.contextMenu.contains(e.target)) closeMenu();
      };

      document.addEventListener("pointerdown", this._outsideMenuHandler);

      const buildMenu = () => {
        contextButton.setAttribute("aria-expanded", true);

        const dropdown = document.createElement("div");
        dropdown.className = "dropdown";
        dropdown.setAttribute("id", i);
        const buttonRect = contextButton.getBoundingClientRect();
        const menuRect = this.contextMenu.getBoundingClientRect();
        dropdown.style.left = `${buttonRect.left - menuRect.left}px`;

        dropdown.onclick = (e) => e.stopPropagation();

        for (const item of button.menu) {
          const itemButton = document.createElement("button");
          itemButton.className = "default";
          itemButton.innerHTML = item.label;
          itemButton.disabled = item.disabled && item.disabled();
          itemButton.onclick = async (e) => {
            try {
              await item.onclick?.(e);
            } finally {
              closeMenu();
            }
          };

          dropdown.appendChild(itemButton);
        }

        this.contextMenu.appendChild(dropdown);
      };

      contextButton.onclick = () => {
        if (!contextButton.getAttribute("aria-expanded")) buildMenu();
        else closeMenu();
      };

      contextButton.onmouseenter = () => {
        // If more menus are added, here we would swap to this menu only if another menu is already open.
        // if (!contextButton.ariaExpanded) buildMenu();
      };

      this.contextMenu.appendChild(contextButton);
    }

    // Create canvas
    const canvasContainer = document.createElement("div");
    canvasContainer.className = "canvas-container";
    document.body.children[1].appendChild(canvasContainer);

    const canvasWrapper = document.createElement("div");
    canvasWrapper.className = "canvas-wrapper";
    canvasWrapper.style.setProperty("--scale", 1.5);
    canvasContainer.appendChild(canvasWrapper);

    canvasContainer.onwheel = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const oldScale =
        Number(canvasWrapper.style.getPropertyValue("--scale")) || 1;
      const rect = canvasContainer.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const anchorX =
        (canvasContainer.scrollLeft +
          pointerX -
          canvasWrapper.offsetWidth / 2) /
        oldScale;
      const anchorY =
        (canvasContainer.scrollTop +
          pointerY -
          canvasWrapper.offsetHeight / 2) /
        oldScale;

      const dir = e.wheelDelta > 0 ? 1 : -1;
      const newScale = Math.max(0.5, Math.min(4, oldScale + dir * 0.1));
      canvasWrapper.style.setProperty("--scale", newScale);

      this.updateStage(() => {
        const maxX = canvasContainer.scrollWidth - canvasContainer.clientWidth;
        const maxY =
          canvasContainer.scrollHeight - canvasContainer.clientHeight;

        canvasContainer.scrollLeft = Math.max(
          0,
          Math.min(
            maxX,
            canvasWrapper.offsetWidth / 2 + anchorX * newScale - pointerX,
          ),
        );
        canvasContainer.scrollTop = Math.max(
          0,
          Math.min(
            maxY,
            canvasWrapper.offsetHeight / 2 + anchorY * newScale - pointerY,
          ),
        );
      });
    };

    canvasContainer.oncontextmenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    canvasContainer.onscroll = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    canvasContainer.onmousedown = (e) => {
      this.btns[e.button] = true;

      if (e.button === 1) {
        e.preventDefault();
        this.dragging = [
          e.clientX,
          e.clientY,
          canvasContainer.scrollLeft,
          canvasContainer.scrollTop,
        ];
      }
    };

    canvasContainer.onmouseup = (e) => {
      this.btns[e.button] = false;

      if (e.button === 1) this.dragging = null;
    };

    canvasContainer.onmousemove = (e) => {
      if (!this.btns[1] || !this.dragging) return;

      const [startX, startY, scrollLeft, scrollTop] = this.dragging;
      canvasContainer.scrollLeft = scrollLeft - (e.clientX - startX);
      canvasContainer.scrollTop = scrollTop - (e.clientY - startY);
    };

    this.canvas = document.createElement("div");
    this.canvas.className = "canvas";
    this.canvas.style.setProperty("--tile-size", "32px");

    canvasWrapper.appendChild(this.canvas);

    const gutter = 512;

    this.updateStage = (afterLayout) => {
      const scale =
        Number(canvasWrapper.style.getPropertyValue("--scale")) || 1;

      canvasWrapper.style.width = `${Math.max(canvasContainer.clientWidth, this.canvas.offsetWidth * scale + gutter * 2)}px`;
      canvasWrapper.style.height = `${Math.max(canvasContainer.clientHeight, this.canvas.offsetHeight * scale + gutter * 2)}px`;

      requestAnimationFrame(() => {
        if (afterLayout) afterLayout();
      });
    };

    // Populate
    this.size = [7, 7];

    this.canvasResizeObserver = new ResizeObserver(() =>
      this.updateStage(this.centerScroll),
    );
    this.canvasResizeObserver.observe(this.canvas);

    this.centerScroll = () => {
      canvasContainer.scrollLeft =
        (canvasContainer.scrollWidth - canvasContainer.clientWidth) / 2;
      canvasContainer.scrollTop =
        (canvasContainer.scrollHeight - canvasContainer.clientHeight) / 2;
    };

    // Create resizer
    const resizer = document.createElement("div");
    resizer.className = "resizer";
    this.canvas.appendChild(resizer);

    const width = document.createElement("input");
    width.value = this.size[0];
    width.type = "number";
    width.min = 1;
    width.max = 24;
    width.step = 1;
    width.oninput = (e) => {
      this.size = [+e.target.value, this.size[1]];
    };

    const divider = document.createElement("p");
    divider.innerText = "\u00D7";

    const height = document.createElement("input");
    height.value = this.size[1];
    height.type = "number";
    height.min = 1;
    height.max = 24;
    height.step = 1;
    height.oninput = (e) => {
      this.size = [this.size[0], +e.target.value];
    };

    resizer.appendChild(width);
    resizer.appendChild(divider);
    resizer.appendChild(height);

    // Create tooling
    this.toolbar = document.createElement("div");
    this.toolbar.className = "toolbar";
    canvasContainer.appendChild(this.toolbar);

    const tools = [
      {
        icon: `url(${new URL(
          `assets/images/animals/mouse.png`,
          document.baseURI,
        )}) `,
        backgroundSize: "400%",
        activator: (toolButton) => {
          this.currentTool = "loading";

          this.openCreatures("animals", animals, toolButton);
        },
      },
      {
        icon: `url(${new URL(
          `assets/images/goblins/grunt.png`,
          document.baseURI,
        )})`,
        backgroundSize: "500%",
        activator: (toolButton) => {
          this.currentTool = "loading";

          this.openCreatures("goblins", goblins, toolButton);
        },
      },
      {
        icon: Board.wallTexture,
        backgroundSize: "50%",
        activator: () => {
          this.currentTool = 2;
        },
      },
      {
        icon: `url(${new URL(`assets/images/hidden.png`, document.baseURI)})`,
        backgroundSize: "100%",
        activator: () => {
          this.currentTool = 3;
        },
      },
      {
        icon: "#5599553c",
        border: "#559955",
        activator: () => {
          this.currentTool = 1;
        },
      },
    ];

    for (const tool of tools) {
      const toolButton = document.createElement("button");
      toolButton.className = "tool";

      if (tool.icon) toolButton.style.setProperty("--icon", tool.icon);
      if (tool.backgroundSize)
        toolButton.style.backgroundSize = tool.backgroundSize;
      if (tool.border) toolButton.style.borderColor = tool.border;
      toolButton.onclick = () => {
        if (tool.icon) toolButton.style.setProperty("--icon", tool.icon);
        this.toolbar.querySelector("div.creatures")?.remove();

        tool.activator(toolButton);

        this.toolbar
          .querySelector("button.tool.active")
          ?.classList.toggle("active", false);
        toolButton.classList.toggle("active", true);
      };

      this.toolbar.appendChild(toolButton);
    }

    this.tooltip = document.createElement("p");
    this.tooltip.className = "tooltip";
    document.body.children[1].appendChild(this.tooltip);
  }

  rightClick(i) {
    this.unsavedChanges = true;
    this.clearTile(i);
  }

  leftClick(i) {
    this.unsavedChanges = true;
    this.setTile(i);
  }
}
