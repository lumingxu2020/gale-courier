(function () {
  'use strict';

  const canvas = document.querySelector('#game');
  const failure = document.querySelector('#failure');
  const status = document.querySelector('#status');
  const layer = document.createElement('canvas');
  const Mixer = globalThis.GaleAudio && globalThis.GaleAudio.Mixer;
  const audio = Mixer ? new Mixer(() => new Audio(), clip => {
    clip.currentTime = 0;
    return clip.play();
  }) : null;
  let app;

  try {
    app = new globalThis.GaleApp.App({
      canvas,layer,audio,
      initialRoute: new URLSearchParams(location.search).get('route'),
      frame: callback => requestAnimationFrame(callback),
      size: () => ({ width:canvas.clientWidth,height:canvas.clientHeight,pixel:devicePixelRatio,top:0,bottom:0,sides:0 }),
      read: key => localStorage.getItem(key),
      write: (key,value) => localStorage.setItem(key,value),
      screen: screen => {
        status.textContent = { home:'选择航线',playing:'开始跑酷',paused:'游戏已暂停',shop:'积分商店',help:'操作指南',result:'本局已结算' }[screen];
      },
    });
  } catch (error) {
    failure.hidden = false;
    console.error(error);
    return;
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    app.hide();
    failure.hidden = false;
    failure.textContent = '3D 画面连接中断，正在恢复。';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    app.renderer = new globalThis.GaleRender.Renderer(canvas);
    app.world = new globalThis.GaleWorld.World(app.renderer);
    failure.hidden = true;
    app.show();
  });

  function pointer(event, method) {
    const bounds = canvas.getBoundingClientRect();
    app[method](event.pointerId,event.clientX-bounds.left,event.clientY-bounds.top);
  }

  canvas.addEventListener('pointerdown',event => {
    if (event.button !== 0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    pointer(event,'startPointer');
  });
  canvas.addEventListener('pointermove',event => pointer(event,'movePointer'));
  canvas.addEventListener('pointerup',event => pointer(event,'endPointer'));
  canvas.addEventListener('pointercancel',event => app.cancelPointer(event.pointerId));
  window.addEventListener('keydown',event => {
    if (event.metaKey || event.ctrlKey || event.altKey ||
      (event.code === 'Tab' && document.activeElement !== canvas)) return;
    if ((!event.repeat || event.code === 'Tab') && app.key(event.code,event.shiftKey)) event.preventDefault();
  });
  window.addEventListener('resize',() => app.resize());
  document.addEventListener('visibilitychange',() => document.hidden ? app.hide() : app.show());
})();
