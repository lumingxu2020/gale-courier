(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./runner'), require('./render'), require('./world'), require('./ui'));
  else root.GaleApp = factory(root.GaleRunner, root.GaleRender, root.GaleWorld, root.GaleUI);
})(globalThis, function (game, graphics, scene, ui) {
  'use strict';

  const STEP = 1 / 120;
  const keys = {
    ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right',
    ArrowUp:'jump', KeyW:'jump', Space:'jump', ArrowDown:'slide', KeyS:'slide',
    Digit1:'use:shield', Digit2:'use:magnet', Digit3:'use:double',
  };

  class App {
    constructor(host) {
      this.host = host;
      this.profile = game.loadProfile(host.read);
      if (game.routes.some(route => route.id === host.initialRoute)) this.profile.route = host.initialRoute;
      this.renderer = new graphics.Renderer(host.canvas);
      this.world = new scene.World(this.renderer);
      this.context = host.layer.getContext('2d');
      this.ui = new ui.Interface(this.context, host.layer);
      this.screen = 'home';
      this.audioReady = false;
      this.time = 0;
      this.accumulator = 0;
      this.frameTime = null;
      this.notice = '';
      this.noticeUntil = 0;
      this.dirty = true;
      this.drawnAt = -1;
      this.seed = Date.now();
      this.preview();
      this.resize();
      this.frame = this.frame.bind(this);
      this.scheduled = false;
      this.schedule();
    }

    get route() { return game.pick(game.routes, this.profile.route); }
    get difficulty() { return game.pick(game.difficulties, this.profile.difficulty, 1); }

    preview() {
      this.run = game.createRun(this.route, this.difficulty, 410);
      this.world.cameraX = 0;
      this.world.cameraY = 0;
      this.world.effects.length = 0;
    }

    resize() {
      const incoming = this.host.size();
      const width = Math.max(1,incoming.width), height = Math.max(1,incoming.height);
      const pixel = Math.min(incoming.pixel || 1, width > 720 ? 1.35 : 1.75, 2048/Math.max(width,height));
      this.view = { ...incoming, width, height, pixel };
      const w = Math.max(1,Math.floor(width*pixel)), h = Math.max(1,Math.floor(height*pixel));
      for (const canvas of [this.host.canvas, this.host.layer]) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      this.dirty = true;
    }

    schedule() {
      if (this.hidden || this.scheduled) return;
      this.scheduled = true;
      this.host.frame(this.frame);
    }

    hide() {
      this.hidden = true;
      this.pointer = null;
      this.frameTime = null;
      if (this.screen === 'playing') this.goto('paused');
      else this.syncAudio();
    }

    show() {
      this.hidden = false;
      this.frameTime = null;
      this.resize();
      this.schedule();
      this.syncAudio();
    }

    notify(message, length = 2) {
      this.notice = message;
      this.noticeUntil = this.time + length;
      this.dirty = true;
    }

    save() {
      try {
        this.host.write(game.STORAGE_KEY, JSON.stringify(this.profile));
        return true;
      } catch (_) {
        this.notify('本地存档写入失败');
        return false;
      }
    }

    goto(screen) {
      this.screen = screen;
      this.dirty = true;
      this.pointer = null;
      this.accumulator = 0;
      this.notice = '';
      if (this.host.screen) this.host.screen(screen);
      this.syncAudio();
    }

    begin() {
      this.seed = (this.seed + 0x9e3779b9) >>> 0;
      this.run = game.createRun(this.route, this.difficulty, this.seed);
      this.world.cameraX = 0;
      this.world.cameraY = 0;
      this.world.effects.length = 0;
      this.result = null;
      this.finishAt = null;
      this.goto('playing');
      this.play('start');
    }

    settle() {
      this.result = game.settle(this.profile,this.run);
      if (!this.result) return;
      this.goto('result');
      this.save();
    }

    syncAudio() {
      if (this.host.audio) {
        this.host.audio.sync(this.route.id,this.screen,this.audioReady && this.profile.sound && !this.hidden);
      }
    }

    play(key) {
      if (this.host.audio && this.audioReady && this.profile.sound && !this.hidden) this.host.audio.play(key);
    }

    feedback(type, payload) {
      this.world.effect(type,this.run,payload);
      this.play(type);
      if (type === 'crash' && this.host.vibrate) this.host.vibrate();
      if (type === 'power') this.notify(payload.name + '已激活',1.3);
      if (type === 'block') this.notify('护盾挡住了碰撞',1.5);
      if (type === 'spring') this.notify('弹跳台',1);
    }

    dispatch(id) {
      this.audioReady = true;
      this.ui.focus = '';
      if (id === 'start') this.begin();
      else if (id === 'pause' && this.screen === 'playing') this.goto('paused');
      else if (id === 'resume' || (id === 'close' && this.screen === 'paused')) this.goto('playing');
      else if (id === 'end' && this.screen === 'paused') {
        this.run.outcome = 'ended';
        this.settle();
      } else if (id === 'home' || id === 'close') {
        this.preview();
        this.goto('home');
      } else if (id === 'shop' || id === 'help') {
        this.goto(id);
      } else if (id === 'sound') {
        this.profile.sound = !this.profile.sound;
        this.save();
        if (this.profile.sound && this.screen !== 'paused') this.play('tap');
      } else {
        const [action,key] = id.split(':');
        if (action === 'route') {
          this.profile.route = game.pick(game.routes,key).id;
          this.preview();
          this.save();
        } else if (action === 'difficulty') {
          this.profile.difficulty = game.pick(game.difficulties,key,1).id;
          this.preview();
          this.save();
        } else if (action === 'buy' && this.screen === 'shop') {
          const item = game.items.find(entry => entry.id === key);
          if (!item) return;
          if (this.profile.points < item.cost) this.notify('积分不足');
          else if (this.profile.inventory[key] >= 99) this.notify('道具已达持有上限');
          else {
            this.profile.points -= item.cost;
            this.profile.inventory[key]++;
            if (this.save()) {
              this.notify('已购买 '+item.name);
              this.play('power');
            } else {
              this.profile.points += item.cost;
              this.profile.inventory[key]--;
            }
          }
        } else if (action === 'use' && this.screen === 'playing' && !this.run.outcome) {
          if (!this.profile.inventory[key]) this.notify('没有可用的道具');
          else if (this.run.active[key] > 0) this.notify('此道具正在生效');
          else {
            this.profile.inventory[key]--;
            if (this.save()) game.activate(this.run,key,(type,data) => this.feedback(type,data));
            else this.profile.inventory[key]++;
          }
        }
      }
      this.dirty = true;
      this.syncAudio();
    }

    input(action) {
      if (this.screen !== 'playing' || this.run.outcome) return;
      game.control(this.run,action,(type,data) => this.feedback(type,data));
    }

    key(code, shift) {
      if (code === 'Tab') {
        this.ui.keyFocus(shift ? -1 : 1);
        this.dirty = true;
      } else if ((code === 'Enter' || code === 'Space') && this.ui.focus) {
        this.dispatch(this.ui.focus);
      } else if (code === 'Enter' && ['home','result','paused'].includes(this.screen)) {
        this.dispatch(this.screen === 'paused' ? 'resume' : 'start');
      } else if (code === 'Escape' || code === 'KeyP') {
        if (this.screen === 'playing') this.dispatch('pause');
        else if (this.screen !== 'home') this.dispatch('close');
      } else if (this.screen === 'playing' && keys[code]) {
        if (keys[code].startsWith('use:')) this.dispatch(keys[code]);
        else this.input(keys[code]);
      } else return false;
      return true;
    }

    startPointer(id,x,y) {
      if (this.pointer) return;
      this.pointer = { id,x,y, button:this.ui.hit(x,y), swiped:false };
    }

    movePointer(id,x,y,released = false) {
      const p = this.pointer;
      if (!p || p.id !== id || p.swiped || this.screen !== 'playing') return;
      const dx = x-p.x, dy = y-p.y;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      const threshold = Math.max(13,Math.min(23,this.view.width*.038));
      const major = Math.max(ax,ay), minor = Math.min(ax,ay);
      if (major < threshold || (!released && minor > major*.83 && major < threshold*1.85)) return;
      p.swiped = true;
      if (ax > ay) this.input(dx>0 ? 'right' : 'left');
      else this.input(dy<0 ? 'jump' : 'slide');
    }

    endPointer(id,x,y) {
      const p = this.pointer;
      if (!p || p.id !== id) return;
      this.movePointer(id,x,y,true);
      this.pointer = null;
      if (!p.swiped && p.button && Math.hypot(x-p.x,y-p.y) <= 18) {
        const end = this.ui.hit(x,y);
        if (end && end.id === p.button.id) {
          this.dispatch(end.id);
          return;
        }
      }
      this.audioReady = true;
      this.syncAudio();
    }

    cancelPointer(id) {
      if (this.pointer && (id === undefined || this.pointer.id === id)) this.pointer = null;
    }

    frame(timestamp) {
      this.scheduled = false;
      if (this.hidden) return;
      const now = typeof timestamp === 'number' ? timestamp : Date.now();
      const dt = this.frameTime === null ? 0 : game.clamp((now-this.frameTime)/1000, 0, 0.10);
      this.frameTime = now;
      const still = this.screen === 'paused';
      this.time += dt;
      if (this.notice && this.time >= this.noticeUntil) {
        this.notice = '';
        this.dirty = true;
      }
      if (this.screen === 'playing') {
        this.accumulator += dt;
        while (this.accumulator >= STEP && !this.run.outcome) {
          game.advance(this.run,STEP,(type,data) => this.feedback(type,data));
          this.accumulator -= STEP;
        }
        if (this.run.outcome) {
          if (this.finishAt === null) this.finishAt = this.time + (this.run.outcome === 'clear' ? 0.75 : 0.48);
          this.run.bump = Math.max(0,this.run.bump-dt);
          if (this.time >= this.finishAt) this.settle();
        }
      }

      const dirty = this.dirty || (this.screen === 'playing' && this.time-this.drawnAt > 0.08);
      if (dirty) {
        this.ui.draw(this);
        this.dirty = false;
        this.drawnAt = this.time;
      }
      if (!still || dirty) {
        const idle = ['home','shop','help'].includes(this.screen);
        const sceneTime = still ? this.stillTime : this.time;
        this.stillTime = sceneTime;
        this.world.draw(this.run,sceneTime,still ? 0 : dt,this.view.width,this.view.height,idle);
        this.renderer.drawUI(this.context,this.host.layer,dirty);
      }
      this.schedule();
    }
  }

  return { App };
});
