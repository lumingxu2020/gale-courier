'use strict';

const { App } = require('./src/app');
const { Mixer } = require('./src/audio');
const canvas = wx.createCanvas();
const layer = wx.createCanvas();
const audio = typeof wx.createInnerAudioContext === 'function'
  ? new Mixer(() => wx.createInnerAudioContext(), clip => {
    clip.stop();
    clip.play();
  })
  : null;
let app;

function readSize() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  const capsule = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null;
  const safe = info.safeArea;
  return {
    width: info.windowWidth, height: info.windowHeight, pixel: info.pixelRatio,
    top: Math.max(info.statusBarHeight || 0, capsule ? capsule.bottom : 0, safe ? safe.top : 0),
    bottom: safe ? Math.max(0, (info.screenHeight || info.windowHeight) - safe.bottom) : 0,
    sides: safe ? Math.max(0,safe.left,(info.screenWidth || info.windowWidth)-safe.right) : 0,
  };
}

try {
  app = new App({
    canvas,layer,audio,
    frame: callback => requestAnimationFrame(callback),
    size: readSize,
    read: key => wx.getStorageSync(key),
    write: (key,value) => wx.setStorageSync(key,value),
    vibrate: () => { if (wx.vibrateShort) wx.vibrateShort({type:'light'}); },
  });
} catch (error) {
  console.error(error);
  wx.showModal({ title:'无法启动 3D 画面', content:'请使用支持 WebGL 的微信客户端运行季风信使。', showCancel:false });
}

if (app) {
  const touch = (event,method) => {
    const changed = event.changedTouches && event.changedTouches.length ? event.changedTouches : event.touches || [];
    for (const point of changed) {
      app[method](point.identifier || 0,point.clientX ?? point.pageX,point.clientY ?? point.pageY);
    }
  };
  wx.onTouchStart(event => touch(event,'startPointer'));
  wx.onTouchMove(event => touch(event,'movePointer'));
  wx.onTouchEnd(event => touch(event,'endPointer'));
  wx.onTouchCancel(() => app.cancelPointer());
  wx.onHide(() => app.hide());
  wx.onShow(() => app.show());
  if (wx.onWindowResize) wx.onWindowResize(() => app.resize());
}
