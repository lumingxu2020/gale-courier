(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GaleAudio = factory();
})(globalThis, function () {
  'use strict';

  const cues = {
    start:'start', tap:'coin', coin:'coin', jump:'jump', slide:'slide',
    power:'power', block:'power', crash:'crash', finish:'finish', land:'land', spring:'spring',
  };
  const musicVolume = {home:0.32, shop:0.23, help:0.23, playing:0.5, result:0.26};

  class Mixer {
    constructor(createClip, restartEffect) {
      this.createClip = createClip;
      this.restartEffect = restartEffect;
      this.effects = new Map();
      this.music = null;
      this.track = null;
      this.playback = null;
    }

    pauseMusic() {
      if (!this.playback) return;
      this.playback = null;
      this.music.pause();
    }

    sync(route, screen, enabled) {
      try {
        if (!enabled || screen === 'paused') {
          this.pauseMusic();
          for (const clip of this.effects.values()) clip.pause();
          return;
        }
        if (!this.music) {
          this.music = this.createClip();
          this.music.loop = true;
        }
        if (route !== this.track) {
          this.pauseMusic();
          this.music.src = 'audio/music-' + route + '.mp3';
          this.track = route;
        }
        this.music.volume = musicVolume[screen];
        if (this.playback) return;
        const attempt = {};
        this.playback = attempt;
        const pending = this.music.play();
        if (pending) pending.catch(() => {
          if (this.playback === attempt) this.playback = null;
        });
      } catch (_) {
        // Some environments provide the game surface without usable audio.
        this.playback = null;
      }
    }

    play(key) {
      const name = cues[key];
      if (!name) return;
      try {
        if (!this.effects.has(name)) {
          const clip = this.createClip();
          clip.src = 'audio/' + name + '.wav';
          clip.volume = 0.42;
          this.effects.set(name,clip);
        }
        const pending = this.restartEffect(this.effects.get(name));
        if (pending) pending.catch(() => {});
      } catch (_) {
        // A failed sound effect does not interrupt gameplay.
      }
    }
  }

  return { Mixer };
});
