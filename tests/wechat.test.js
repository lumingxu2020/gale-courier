const assert = require('node:assert/strict');
const test = require('node:test');

test('WeChat entry boots, handles touch and lifecycle, and saves purchases and rewards', () => {
  const labels = [];
  const raf = [];
  const listeners = {};
  const storage = new Map();
  const clips = [];
  const tracks = { draw:0, upload:0 };
  function stub(methods = {}) {
    return new Proxy(methods,{
      get(target,key) {
        if (key in target) return target[key];
        if (typeof key === 'string' && /^[A-Z_0-9]+$/.test(key)) return 1;
        return () => {};
      },
    });
  }
  const layer = stub({
    measureText:value => ({width:value.length*8}), createLinearGradient:() => stub(),
    clearRect:() => { labels.length = 0; }, fillText:value => labels.push(value),
    getImageData:(_x,_y,width,height) => ({width,height,data:new Uint8Array(width*height*4)}),
  });
  const gl = stub({
    getError:() => 1, getShaderParameter:() => true,getProgramParameter:() => true,
    getAttribLocation:(_p,name) => name === 'color' ? 1 : 0,
    createProgram:() => ({}),createShader:() => ({}),createBuffer:() => ({}),createTexture:() => ({}),
    drawingBufferWidth:390,drawingBufferHeight:844,
    drawArrays:() => { tracks.draw++; },
    texImage2D:(_a,_b,_c,_d,_e,_f,source) => {
      if (source && source.getContext) throw new Error('Direct canvas upload unavailable');
      tracks.upload++;
    },
  });
  let next = 0;
  global.requestAnimationFrame = cb => raf.push(cb);
  global.wx = {
    createCanvas() {
      const index = next++;
      return {width:1,height:1,getContext:type => index === 0 && type === 'webgl' ? gl : layer};
    },
    getWindowInfo:() => ({windowWidth:390,windowHeight:844,pixelRatio:1,statusBarHeight:42,safeArea:{top:42,left:0,right:390,bottom:810}}),
    getMenuButtonBoundingClientRect:() => ({bottom:54}),
    getStorageSync:key => storage.get(key),
    setStorageSync:(key,value) => storage.set(key,value),
    createInnerAudioContext() {
      const clip = {
        playing:false,
        play() { this.playing = true; },
        pause() { this.playing = false; },
        stop() { this.playing = false; },
      };
      clips.push(clip);
      return clip;
    },
    showModal:() => assert.fail('WeChat entry could not start'),
  };
  for (const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize']) {
    wx['on'+event] = cb => { listeners[event] = cb; };
  }
  function frame(time) {
    assert.ok(raf.length);
    raf.shift()(time);
  }
  function touch(event,x,y) {
    listeners[event]({changedTouches:[{identifier:2,clientX:x,clientY:y}]});
  }
  function tap(x,y) {
    touch('TouchStart',x,y);
    touch('TouchEnd',x,y);
  }
  try {
    require('../game');
    frame(0);
    assert.ok(labels.includes('季风信使'));
    assert.ok(tracks.draw > 2);
    assert.ok(tracks.upload > 0);
    assert.equal(clips.length,0);

    tap(296,83);
    frame(16);
    assert.ok(labels.includes('积分商店'));
    const music = clips[0];
    assert.equal(music.src,'audio/music-harbor.mp3');
    assert.equal(music.loop,true);
    assert.equal(music.playing,true);
    const menuVolume = music.volume;
    tap(331,371);
    frame(32);
    const { STORAGE_KEY } = require('../src/runner');
    let profile = JSON.parse(storage.get(STORAGE_KEY));
    assert.equal(profile.points,115);
    assert.equal(profile.inventory.shield,3);

    tap(339,277);
    frame(48);
    tap(154,601);
    frame(55);
    assert.equal(music.src,'audio/music-canyon.mp3');
    assert.equal(music.playing,true);
    tap(260,601);
    frame(59);
    assert.ok(labels.includes('灰湾撤离'));
    assert.equal(music.src,'audio/music-graybay.mp3');
    assert.equal(JSON.parse(storage.get(STORAGE_KEY)).route,'graybay');
    tap(325,601);
    frame(61);
    assert.ok(labels.includes('跃入花园'));
    assert.equal(music.src,'audio/music-garden.mp3');
    tap(193,735);
    frame(64);
    assert.ok(labels.includes('得分'));
    assert.ok(music.volume > menuVolume);
    assert.ok(clips.some(clip => clip.src === 'audio/start.wav' && clip.playing));
    tap(120,770);
    frame(80);
    profile = JSON.parse(storage.get(STORAGE_KEY));
    assert.equal(profile.inventory.shield,2);
    assert.ok(labels.includes('护盾已激活'));

    touch('TouchStart',190,460);
    touch('TouchMove',190,442);
    frame(96);
    assert.ok(clips.some(clip => clip.src === 'audio/jump.wav' && clip.playing));
    touch('TouchEnd',190,442);
    listeners.Hide();
    assert.equal(music.playing,false);
    frame(112);
    listeners.Show();
    frame(256);
    assert.ok(labels.includes('已暂停'));
    assert.equal(music.playing,false);
    tap(103,506);
    frame(272);
    assert.ok(labels.includes('本次航行结束'));
    assert.ok(labels.includes('获得积分'));
    assert.equal(music.playing,true);
    tap(339,271);
    frame(289);
    tap(203,83);
    assert.equal(music.playing,false);
    assert.equal(JSON.parse(storage.get(STORAGE_KEY)).sound,false);
  } finally {
    delete global.wx;
    delete global.requestAnimationFrame;
  }
});
