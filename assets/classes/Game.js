import Board from "./Board.js";
import packs, { levelPreview } from "../util/levels.js";
import LevelBuilder from "./LevelBuilder.js";
import SoundPlayer from "./SoundPlayer.js";
import { capitalizeWords } from "../util/display.js";

export default class Game {
  constructor(debug = false) {
    this.soundPlayer = new SoundPlayer(this);
    this.debug = debug;
    this.screen = "menu";

    this.__keys = [];
    this.__hacks = {};
    window.addEventListener("keydown", (e) => {
      this.__keys = [
        ...this.__keys,
        (() => {
          switch (e.key) {
            case "ArrowUp":
            case "ArrowDown":
            case "ArrowLeft":
            case "ArrowRight":
              return e.key.replace("Arrow", "").toLowerCase();
            default:
              return e.key.toLowerCase();
          }
        })(),
      ].slice(-20);

      const keyMap = this.__keys.join("-");

      if (
        keyMap.includes("up-up-down-down-left-right-left-right-b-a-enter") &&
        this.screen === "levels"
      ) {
        this.__keys = [];

        this.__hacks.unlockHiddenPacks = true;
        this.screen = "levels";
      }
    });
  }

  get settings() {
    const settingsObject = localStorage.getItem("goblex_settings");

    if (!settingsObject) {
      this.settings = {
        master: 1,
        effects: 0.5,
        music: 0.1,
      };
    }

    return JSON.parse(localStorage.getItem("goblex_settings"));
  }

  set settings(n) {
    localStorage.setItem("goblex_settings", JSON.stringify(n));
    this.__rawSettings = n;
  }

  get packs() {
    const thisPacks = { ...packs };

    const playerPack = this.validatePlayerPack();

    if (playerPack) thisPacks.player = playerPack;

    try {
      let customPacks = localStorage.getItem("goblex_custom_packs");

      customPacks = customPacks ? JSON.parse(customPacks) : [];

      for (const pack of customPacks) {
        if (thisPacks[pack.title]) return;

        thisPacks[pack.title] = { custom: true, data: pack.data };
      }
    } catch (err) {
      console.error("Failed to import custom packs", err);
    }

    return thisPacks;
  }

  validatePlayerPack() {
    const playerPackKey = "goblex_player_levels";
    const storedPlayerPack = localStorage.getItem(playerPackKey);
    const playerPack = storedPlayerPack ? JSON.parse(storedPlayerPack) : null;

    if (playerPack && Object.keys(playerPack).length) {
      const entries = Object.entries(playerPack);
      const numericEntries = entries
        .filter(([key]) => /^(0|[1-9]\d*)$/.test(key))
        .sort(([a], [b]) => Number(a) - Number(b));
      const otherEntries = entries.filter(
        ([key]) => !/^(0|[1-9]\d*)$/.test(key),
      );

      const normalizedPlayerPack = Object.fromEntries(
        [...numericEntries, ...otherEntries].map(([, value], index) => [
          String(index),
          value,
        ]),
      );
      const needsNormalization = entries.some(
        ([key], index) => key !== String(index),
      );

      if (needsNormalization)
        localStorage.setItem(
          playerPackKey,
          JSON.stringify(normalizedPlayerPack),
        );

      return {
        data: Object.fromEntries(
          Object.entries(normalizedPlayerPack).map(([key, value]) => [
            key,
            { song: "We-Shop-Song-PM-Music.mp3", ...value },
          ]),
        ),
        custom: true,
      };
    }

    return null;
  }

  saveGame() {
    if (!this.save) return;

    localStorage.setItem(
      `goblex_slot_${this.currentSlot + 1}`,
      JSON.stringify({
        ...this.save,
        playTime: this.save.playTime + performance.now(),
      }),
    );

    if (this.board) this.board.logs.push("Progress saved!");
  }

  get screen() {
    return this.__rawCurrentScreen;
  }

  set screen(obj) {
    if (this.board) {
      this.board.cleanup();
      this.board = null;
    }

    const { name, ...rest } = typeof obj === "string" ? { name: obj } : obj;

    document.body.innerHTML = `<main class="loading"><p>LOADING</p></main>`;

    switch (name) {
      case "saves":
        this.loadSaves();
        return;
      case "menu":
        this.loadMenu();
        break;
      case "level_builder":
        this.loadLevelBuilder(rest || {});
        break;
      case "levels":
        this.loadLevels(rest || {});
        break;
      case "level":
        this.loadLevel(...rest.level);
        break;
      case "settings":
        this.loadSettings();
        break;
      default:
        this.loadError();
        break;
    }

    this.__rawCurrentScreen = name;
  }

  loadError() {
    if (this.debug) {
      console.error("A fatal error occured, game state below for preview:");
    }
    document.body.innerHTML =
      "<main class='error'><h2>Uh oh!</h2><p>A fatal error occured.</p></main>";
  }

  loadSaves() {
    const slots = [
      localStorage.getItem("goblex_slot_1"),
      localStorage.getItem("goblex_slot_2"),
      localStorage.getItem("goblex_slot_3"),
    ].map((slot) => {
      if (slot) {
        try {
          const save = JSON.parse(slot);

          if (!save.level || typeof save.level !== "object")
            throw new Error("Invalid save structure");

          return save;
        } catch (err) {
          return "error";
        }
      } else {
        return null;
      }
    });

    document.body.innerHTML = `<main class="saves"></main>`;

    const slotsDisplay = document.createElement("div");
    slotsDisplay.className = "slots";

    for (const i in slots) {
      const slot = slots[i];

      const slotDisplay = document.createElement("div");
      slotDisplay.className = "slot";

      const slotButton = document.createElement("button");
      slotButton.className = "select";
      slotButton.innerHTML = `<h2>Slot ${+i + 1}</h2>`;

      if (slot === "error") {
        slotDisplay.classList.toggle("corrupted", true);
        slotButton.innerHTML += `<p>!SAVE CORRUPTED!</p>`;
      } else if (slot) {
        slotButton.innerHTML += `<p>${(slot.playTime < 1000 * 60 * 60 ? `<1H` : `${Math.floor(slot.playTime / 1000 / 60 / 60)}H`) + " of playtime"}</p><p>LEVEL - ${slot.level.join("-").toUpperCase()}</p>`;
      } else {
        slotButton.innerHTML += `<p>(empty)</p>`;
      }

      if (slot !== "error")
        slotButton.onclick = () => {
          this.currentSlot = +i;
          if (!slot) {
            this.save = {
              playTime: 0,
              level: ["base", 0],
              levels: {},
            };

            localStorage.setItem(
              `goblex_slot_${this.currentSlot + 1}`,
              JSON.stringify(this.save),
            );
            this.screen = { name: "level", level: ["base", 0] };
          } else {
            this.save = slot;

            this.screen = { name: "levels", from: "saves" };
          }
        };

      slotDisplay.appendChild(slotButton);

      if (slot) {
        const slotClear = document.createElement("button");
        slotClear.className = "clear default";
        slotClear.innerHTML = "erase";
        slotClear.onclick = (e) => {
          e.stopPropagation();
          const conf = confirm(
            "Are you sure you want to erase this slot? This action is irreversable!",
          );

          if (conf) {
            localStorage.removeItem(`goblex_slot_${+i + 1}`);
            this.screen = "saves";
          }
        };
        slotDisplay.appendChild(slotClear);
      }

      slotsDisplay.appendChild(slotDisplay);
    }

    document.body.children[0].appendChild(slotsDisplay);

    const back = document.createElement("button");
    back.innerHTML = "back";
    back.onclick = () => (this.screen = "menu");
    back.className = "default back";
    document.body.children[0].appendChild(back);
  }

  loadMenu() {
    this.soundPlayer.playMusic("Loop2.mp3");

    document.body.innerHTML = `<main class="screen">
        <header>
            <h1>GOBLEX</h1>
            <p>( goblin + codex )</p>
        </header>
    </main>`;

    const images = {
      a: [
        "assets/images/animals/bear.png",
        "assets/images/animals/cat.png",
        "assets/images/animals/chicken.png",
        "assets/images/animals/frog.png",
        "assets/images/animals/elephant.png",
        "assets/images/animals/red_panda.png",
      ],
      b: [
        "assets/images/goblins/archer.png",
        "assets/images/goblins/assassin.png",
        "assets/images/goblins/wizard.png",
        "assets/images/goblins/vampire.png",
        "assets/images/goblins/grunt.png",
        "assets/images/goblins/king.png",
      ],
    };

    const main = document.body.querySelector("main.screen");

    for (const index in images.a) {
      main.style.setProperty(
        `--url-a-${+index + 1}`,
        `url(${new URL(images.a[+index], document.baseURI)})`,
      );
    }

    for (const index in images.b) {
      main.style.setProperty(
        `--url-b-${+index + 1}`,
        `url(${new URL(images.b[+index], document.baseURI)})`,
      );
    }

    const buttons = [
      {
        label: "play",
        action: () => {
          this.screen = "saves";
        },
      },
      {
        label: "level builder",
        action: () => {
          this.screen = "level_builder";
        },
      },
      {
        label: "settings",
        action: () => {
          this.screen = "settings";
        },
      },
    ];

    buttons.forEach((b) => {
      const button = document.createElement("button");
      button.innerHTML = b.label;
      button.onclick = b.action;
      button.disabled = b.disabled;

      main.appendChild(button);
    });
  }

  loadSettings() {
    document.body.innerHTML = `<main class="settings"><h1>Settings</h1></main>`;

    // Build settings view
    const settingsList = document.createElement("div");
    settingsList.className = "settings-list";
    document.body.children[0].appendChild(settingsList);

    // Build options
    const setVolume = (c, v) => {
      this.settings = { ...this.settings, [c]: v };

      this.soundPlayer.updateVolume(c, v);
    };
    const sliders = [
      {
        label: "master",
        onchange: (v) => {
          setVolume("master", Math.max(0, Math.min(1, v)));
        },
        value: this.settings.master,
      },
      {
        label: "music",
        onchange: (v) => {
          setVolume("music", Math.max(0, Math.min(1, v)));
        },
        value: this.settings.music,
      },
      {
        label: "effects",
        onchange: (v) => {
          setVolume("effects", Math.max(0, Math.min(1, v)));
        },
        value: this.settings.effects,
      },
    ];

    settingsList.innerHTML += "<h2>Volume</h2>";

    for (const slider of sliders) {
      const label = document.createElement("label");
      label.innerHTML = capitalizeWords(slider.label);
      settingsList.appendChild(label);

      const sliderContainer = document.createElement("div");
      sliderContainer.className = "slider";
      settingsList.appendChild(sliderContainer);

      const element = document.createElement("input");
      element.setAttribute("type", "range");
      element.setAttribute("value", !isNaN(slider.value) ? slider.value : 1);
      element.step = 0.01;
      element.min = 0;
      element.max = 1;

      sliderContainer.appendChild(element);

      const disp = document.createElement("p");
      sliderContainer.appendChild(disp);

      const updateDisp = (v) =>
        (disp.innerHTML = !isNaN(v) ? Math.round(v * 100) + "%" : "100%");

      updateDisp(slider.value);

      element.oninput = (e) => {
        updateDisp(+e.target.value);
        slider.onchange(+e.target.value);
      };
    }

    // Pack importer
    const packImporter = document.createElement("button");
    packImporter.className = "default import-pack";
    packImporter.innerHTML = "Import custom level pack";
    packImporter.onclick = () => {
      const pack = prompt(
        "Paste your exported level pack here. BE CAREFUL: Only paste level packs you trust. Anyone telling you to paste something here is taking advantage of you.",
      );

      if (!pack) return;

      try {
        const packData = JSON.parse(pack);

        if (!packData.hasOwnProperty("__v"))
          throw new Error("Pack does not include an api version.");

        packData.title = packData.title.trim();
        if (
          !packData.title ||
          typeof packData.title !== "string" ||
          packData.title === ""
        )
          throw new Error("Invalid pack title provided");

        if (!packData.data) throw new Error("No levels provided in pack");

        const packs = localStorage.getItem("goblex_custom_packs") || [];

        packs.push(packData);

        localStorage.setItem("goblex_custom_packs", JSON.stringify(packs));

        alert(
          `Successfully imported pack "${packData.title}" with ${Object.keys(packData.data).length} level(s).`,
        );
      } catch (err) {
        console.error(err);
        alert("Failed to import pack. " + err.message);
      }
    };
    settingsList.appendChild(packImporter);

    const clearPacks = document.createElement("button");
    clearPacks.className = "default import-pack";
    clearPacks.innerHTML = "Remove all custom packs";
    clearPacks.onclick = () => {
      const conf = confirm(
        "Are you sure you want to remove all custom packs? This is permanent.",
      );
      if (conf) localStorage.removeItem("goblex_custom_packs");
    };
    settingsList.appendChild(clearPacks);

    // Build back button
    const back = document.createElement("button");
    back.innerHTML = "back";
    back.onclick = () => (this.screen = "menu");
    back.className = "default back";
    document.body.children[0].appendChild(back);
  }

  loadLevel(pack, level) {
    document.body.innerHTML = `<main class="game">
      <p class="turn-display">YOUR TURN</p>
      <div class="board"></div>
    </main>
    <footer class="logs"></footer>`;

    this.save.level = [pack, level];

    this.board = new Board(this, {
      // delayGoblinTurn: false,
      level: this.packs[pack].data[level],
    });
  }

  loadLevels({ from }) {
    if (!this.save) return;

    document.body.innerHTML = `<main class="packs"><h1>Select level pack</h1></main>`;

    // Build packs view
    const packsList = document.createElement("div");
    packsList.className = "packs-list";

    const loadPackView = (pack, packData) => {
      const packSave = this.save.levels[pack] || {};

      document.body.innerHTML = `<main class="levels"><h1>Select level</h1></main>`;

      const levelList = document.createElement("div");
      levelList.className = "levels-list";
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

      const entries = Object.entries(packData.data);

      for (const index in entries) {
        const [i, level] = entries[index];

        const levelButton = document.createElement("button");

        const levelUnlocked =
          packData.hidden ||
          pack === "player" ||
          +index === 0 ||
          (packSave[+i - 1] && packSave[+i - 1].w);
        const levelCompleted = packSave && packSave[+i]?.w;

        levelButton.className = "level default";
        levelButton.innerHTML = `<p>${pack}-${i}</p>`;

        if (levelCompleted) levelButton.classList.toggle("completed", true);

        if (levelUnlocked)
          levelButton.onclick = (e) => {
            e.stopPropagation();
            this.screen = { name: "level", level: [pack, +i] };
          };
        else levelButton.disabled = true;

        levelList.appendChild(levelButton);

        setTimeout(async () => {
          levelButton.appendChild(await levelPreview(level));
        }, 0);
      }

      document.body.children[0].appendChild(levelList);

      // Build back button
      const back = document.createElement("button");
      back.innerHTML = "back";
      back.onclick = () => (this.screen = { name: "levels", from });
      back.className = "default back";
      document.body.children[0].appendChild(back);
    };

    Object.entries(this.packs)
      .filter(([_, d]) => (this.__hacks.unlockHiddenPacks ? true : !d.hidden))
      .forEach(([pack, packData]) => {
        const packButton = document.createElement("button");

        const numLevels = Object.keys(packData.data).length;
        const packSave = this.save.levels[pack];
        const progressInPack = packSave ? Object.keys(packSave).length : 0;

        packButton.className = "pack default";
        if (packData.custom) packButton.classList.add("custom");
        if (pack === "player") packButton.classList.add("player");

        packButton.innerHTML = `
          <h2>${pack}</h2>
        `;

        if (progressInPack === numLevels && numLevels > 0) {
          packButton.classList.toggle("completed", true);
          packButton.innerHTML += `<p>Completed ${numLevels} level${numLevels === 1 ? "" : "s"}!</p>`;
        } else if (pack === "player") {
          packButton.innerHTML += `<p>${numLevels} level${numLevels === 1 ? "" : "s"}</p>`;
        } else {
          packButton.innerHTML += `<p>${progressInPack} / ${numLevels} level${numLevels === 1 ? "" : "s"}</p>`;
        }

        if (numLevels > 0) {
          packButton.onclick = () => loadPackView(pack, packData);
        } else {
          packButton.disabled = true;
        }

        packsList.appendChild(packButton);
      });

    document.body.children[0].appendChild(packsList);

    // Build back button
    const back = document.createElement("button");
    back.innerHTML = "back";
    back.onclick = () => (this.screen = from ?? "menu");
    back.className = "default back";
    document.body.children[0].appendChild(back);
  }

  nextLevel() {
    if (!this.save) return;

    const [currentPack, currentLevel] = this.save.level;

    const nextLevel = this.packs[currentPack].data[currentLevel + 1];

    if (nextLevel)
      this.screen = { name: "level", level: [currentPack, currentLevel + 1] };
    else this.screen = "levels";

    this.saveGame();
  }

  resetLevel() {
    if (!this.save) return;

    const [currentPack, currentLevel] = this.save.level;

    this.screen = { name: "level", level: [currentPack, currentLevel] };
  }

  completeLevel(points) {
    if (!this.save) return;

    const [currentPack, currentLevel] = this.save.level;

    if (currentPack === "player") return this.saveGame();

    if (!this.save.levels[currentPack]) this.save.levels[currentPack] = {};

    const currentLevelData = this.save.levels[currentPack][currentLevel];

    this.save.levels[currentPack][currentLevel] = {
      ...(currentLevelData || {}),
      w: true,
    };

    // Only modify the saved points value if the
    // user managed to extract more points on this turn,
    // and the current pack isn't a custom one.
    if (
      !this.packs[currentPack].custom &&
      (!currentLevelData ||
        (currentLevelData && points > currentLevelData.points))
    )
      this.save.levels[currentPack][currentLevel].points = points;

    this.saveGame();
  }

  loadLevelBuilder({}) {
    this.soundPlayer.playMusic("2PM-PM-Music.mp3");

    new LevelBuilder(this);
  }
}
