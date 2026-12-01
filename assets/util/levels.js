import { animals, goblins } from "./creatures.js";

export const levelPreview = async (levelData) => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const tiles = levelData.tiles.split(",");

  const SCALE = 32;

  ctx.canvas.width = levelData.width * SCALE - 1;
  ctx.canvas.height = Math.floor(tiles.length / levelData.width) * SCALE - 1;

  ctx.lineWidth = 1;

  tiles.forEach((tile, i) => {
    tile = isNaN(tile) ? tile.trim() : +tile;

    const [x, y] = [i % levelData.width, Math.floor(i / levelData.width)];

    switch (tile) {
      case 0:
        ctx.fillStyle = "#cecece";
        ctx.fillRect(x * SCALE, y * SCALE, SCALE - 1, SCALE - 1);
        ctx.fillStyle = "black";
        break;
      case 1:
        ctx.fillStyle = "#cecece";
        ctx.fillRect(x * SCALE, y * SCALE, SCALE - 1, SCALE - 1);
        ctx.fillStyle = "green";
        break;
      case 2:
        ctx.fillStyle = "#cecece";
        ctx.fillRect(x * SCALE, y * SCALE, SCALE - 1, SCALE - 1);
        ctx.fillStyle = "grey";
        break;
      case 3:
        ctx.fillStyle = "transparent";
        break;
      default:
        ctx.fillStyle = "#cecece";
        ctx.fillRect(x * SCALE, y * SCALE, SCALE - 1, SCALE - 1);
        const creature = animals[tile] || goblins[tile];
        ctx.fillStyle = creature ? creature.color : "red";
        break;
    }

    ctx.fillRect(x * SCALE + 1, y * SCALE + 1, SCALE - 3, SCALE - 3);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Failed to create blob"));

      const url = URL.createObjectURL(blob);
      const img = document.createElement("img");
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    }, "image/png");
  });
};

export const base = {
  data: {
    0: {
      song: "Loop2.mp3",
      width: 7,
      tiles:
        "2,2,2,2,2,2,2,2,0,0,0,0,0,2,2,0,mouse,0,1,0,2,2,0,0,0,0,0,2,2,2,2,2,2,2,2",
    },
    1: {
      song: "Loop2.mp3",
      width: 9,
      tiles:
        "2,2,2,2,2,2,2,2,2,2,0,0,0,0,0,0,0,2,2,0,mouse,0,grunt,0,1,0,2,2,0,0,0,0,0,0,0,2,2,2,2,2,2,2,2,2,2",
    },
    2: {
      song: "Loop2.mp3",
      width: 11,
      tiles:
        "2,2,2,2,2,2,2,2,2,2,2,2,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,grunt,0,2,2,0,0,0,3,3,3,0,0,0,2,2,0,mouse,0,3,3,3,0,0,0,2,2,0,0,0,3,3,3,0,0,0,2,2,0,0,0,0,0,0,0,1,0,2,2,0,0,0,0,0,0,0,0,0,2,2,2,2,2,2,2,2,2,2,2,2",
    },
    3: {
      song: "Loop2.mp3",
      width: 13,
      tiles:
        "2,mohawk,2,2,2,2,2,2,2,2,2,2,2,2,0,2,0,0,0,2,0,0,0,2,1,2,2,0,2,0,2,0,2,0,2,0,2,0,2,2,mouse,0,0,2,0,0,0,2,0,0,0,2,2,2,2,2,2,2,2,2,2,2,2,2,2",
    },
    4: {
      song: "Loop2.mp3",
      width: 7,
      tiles:
        "3,2,2,2,2,2,3,2,frog,0,0,0,frog,2,2,0,0,3,0,0,2,2,0,3,3,3,0,2,2,0,0,3,0,0,2,2,0,0,0,0,0,2,3,2,2,2,2,0,3,3,3,3,3,3,0,3,3,0,0,0,0,0,3,3,0,3,3,3,3,3,3,0,0,0,0,0,3,3,3,3,3,3,0,3,3,mohawk,0,0,0,frog,3,3,3,3,3,3,3,3",
    },
    5: {
      song: "Loop2.mp3",
      width: 14,
      tiles:
        "2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,0,0,0,0,0,0,0,0,0,0,2,2,2,2,0,frog,0,0,0,0,0,0,chicken,0,2,2,2,2,0,0,0,0,0,0,0,0,0,0,2,2,2,2,0,0,0,2,3,0,2,0,0,0,2,2,2,2,0,0,0,0,mohawk,grunt,3,0,0,0,2,2,2,2,0,0,0,3,grunt,mohawk,0,0,0,0,2,2,2,2,0,0,0,2,0,3,2,0,0,0,2,2,2,2,0,0,0,0,0,0,0,0,0,0,2,2,2,2,0,chicken,0,0,0,0,0,0,frog,0,2,2,2,2,0,0,0,0,0,0,0,0,0,0,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2",
    },
  },
};

export const dev = {
  hidden: true,
  data: {
    100: {
      song: "Loop1.mp3",
      width: 27,
      tiles:
        "bear,cat,chicken,cow,deer,dog,duck,elephant,fox,frog,giraffe,hippo,koala,lion,monkey,mouse,owl,panda,penguin,pig,rabbit,raccoon,red_panda,sheep,tiger,turtle,zebra,\
      0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,\
      archer,assassin,bandit,berserker,chieftain,cyclops,demon,grunt,horned,king,miner,mohawk,pirate,shaman,undead,vampire,warrior,wizard,0,0,0,0,0,0,0,0,0,\
      2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,0,2,\
      1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1",
    },
    101: {
      song: "Loop1.mp3",
      width: 8,
      tiles:
        "\
      1,1,1,1,1,1,1,1,\
      1,berserker,0,0,0,0,assassin,1,\
      1,0,0,0,0,0,0,1,\
      1,0,0,pig,pig,0,0,1,\
      1,0,0,pig,pig,0,0,1,\
      1,0,0,0,0,0,0,1,\
      1,cyclops,0,0,0,0,demon,1,\
      1,1,1,1,1,1,1,1",
    },
    102: {
      song: "Loop1.mp3",
      width: 12,
      tiles:
        "1,grunt,0,0,0,0,0,0,0,0,0,0,grunt,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,elephant,0,0,mouse,0,0,cow,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,giraffe,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,",
    },
    103: {
      song: "Loop1.mp3",
      width: 12,
      tiles:
        "1,mohawk,0,0,0,0,0,0,0,0,0,0,horned,bandit,assassin,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,2,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,giraffe,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,",
    },
  },
};

const packs = { dev, base };

export default packs;
