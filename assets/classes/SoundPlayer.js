export default class SoundPlayer {
  constructor() {
    this.playing = [];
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

  playMusic(audio, loop = false, volume = 0.1, tag) {
    audio = `/music/${audio}`;

    if (!this.isPlaying(audio)) {
      this.stopByTag("music");

      // Start playing music if it isn't already
      this.play(audio, loop, volume, tag);
    }
  }

  play(audio, loop = false, volume = 0.5, tag) {
    const player = document.createElement("audio");
    player.loop = loop;
    player.volume = Math.min(1, Math.max(0, volume));

    const source = document.createElement("source");
    source.src = new URL(`assets/sounds/${audio}`, document.baseURI);
    source.type = `audio/${audio.split(".")[1]}`;

    player.appendChild(source);

    player.play();

    const playing = { audio, player, tag };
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
