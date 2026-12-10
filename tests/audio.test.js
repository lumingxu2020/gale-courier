const assert = require('node:assert/strict');
const test = require('node:test');
const { Mixer } = require('../src/audio');

test('music uses one looping player and keeps its place through pause and mute', () => {
  const played = [];
  const paused = [];
  const clip = {
    position:0,
    play() { played.push(this.src); },
    pause() { paused.push(this.src); },
  };
  const mixer = new Mixer(() => clip);
  mixer.sync('harbor','home',false);
  assert.deepEqual(played,[]);
  mixer.sync('harbor','home',true);
  const menuVolume = clip.volume;
  mixer.sync('harbor','playing',true);
  assert.ok(clip.volume > menuVolume);
  assert.deepEqual(played,['audio/music-harbor.mp3']);
  assert.equal(clip.loop,true);

  clip.position = 7;
  mixer.sync('harbor','paused',true);
  mixer.sync('harbor','playing',true);
  mixer.sync('harbor','playing',false);
  assert.equal(clip.position,7);
  assert.equal(played.length,2);
  assert.equal(paused.length,2);

  mixer.sync('polar','home',true);
  mixer.sync('canyon','home',true);
  assert.deepEqual(played.slice(-2),['audio/music-polar.mp3','audio/music-canyon.mp3']);
  assert.equal(paused.at(-1),'audio/music-polar.mp3');
});

test('a rejected playback request allows a later user gesture to retry', async () => {
  let attempts = 0;
  const mixer = new Mixer(() => ({
    play() {
      attempts++;
      return attempts === 1 ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
    },
  }));
  mixer.sync('harbor','home',true);
  await Promise.resolve();
  mixer.sync('harbor','playing',true);
  assert.equal(attempts,2);
});
