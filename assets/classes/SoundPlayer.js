export default class SoundPlayer {
  constructor(game) {
    this.game = game;
    this.playing = [];
  }

  updateVolume(c, v) {
    v = Math.min(1, Math.max(0, v));

    if (c === "master")
      this.playing.forEach(
        ({ player, volume }) => (player.volume = v * volume),
      );
    else if (c === "music")
      this.playing
        .filter((f) => f.tag === "music")
        .forEach((s) => (s.player.volume = v * this.game.settings.master));
    else
      this.playing
        .filter((f) => f.tag !== "music")
        .forEach((s) => (s.player.volume = v * this.game.settings.master));
  }

  isPlaying(audio) {
    return Boolean(this.playing.find((p) => p.audio === audio));
  }

  stop(audio, inverse = false) {
    this.playing
      .filter((p) => (inverse ? p.audio !== audio : p.audio === audio))
      .forEach((p) => p.player.pause());
  }

  stopAll() {
    this.playing.forEach((p) => p.player.pause());
  }

  stopByTag(tag, inverse = false) {
    this.playing
      .filter((p) => (inverse ? p.tag !== tag : p.tag === tag))
      .forEach((p) => p.player.pause());
  }

  playMusic(
    audio,
    loop = true,
    volume = this.game.settings.music,
    tag = "music",
  ) {
    audio = `/music/${audio}`;

    if (!this.isPlaying(audio)) {
      this.stopByTag("music");

      // Start playing music if it isn't already
      this.play(audio, loop, volume, tag);
    }
  }

  play(audio, loop = false, volume = this.game.settings.effects, tag) {
    console.log(volume);
    const player = document.createElement("audio");
    player.loop = loop;
    player.volume =
      this.game.settings.master * Math.min(1, Math.max(0, volume));

    const source = document.createElement("source");
    source.src = new URL(`assets/sounds/${audio}`, document.baseURI);
    source.type = `audio/${audio.split(".")[1]}`;

    player.appendChild(source);

    player.play();

    const playing = { audio, player, tag, volume };
    this.playing.push(playing);

    player.addEventListener(
      "ended",
      () => (this.playing = this.playing.filter((p) => p !== playing)),
    );
    player.addEventListener(
      "pause",
      () => (this.playing = this.playing.filter((p) => p !== playing)),
    );
  }
}
