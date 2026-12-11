(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./runner'));
  else root.GaleUI = factory(root.GaleRunner);
})(globalThis, function (game) {
  'use strict';

  const ink = '#112323', paper = '#f1f4e7', muted = '#a9bcb3', lime = '#dcfa72', amber = '#ffd184';
  const dark = 'rgba(16, 33, 33, .96)';
  const edge = 'rgba(211, 241, 223, .17)';
  const face = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const mono = '"SFMono-Regular", Menlo, Consolas, monospace';
  const formatted = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  function round(c, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + k, y);
    c.arcTo(x+w, y, x+w, y+h, k);
    c.arcTo(x+w, y+h, x, y+h, k);
    c.arcTo(x, y+h, x, y, k);
    c.arcTo(x, y, x+w, y, k);
    c.closePath();
  }

  function panel(c, x, y, w, h, r, fill, stroke) {
    round(c, x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }

  function text(c, value, x, y, size, color = paper, weight = 600, align = 'left', family = face) {
    c.font = weight + ' ' + size + 'px ' + family;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(value, x, y);
  }

  function line(c, x, y, w, color = edge) {
    c.fillStyle = color;
    c.fillRect(x, y, w, 1);
  }

  function icon(c, name, x, y, size, color = paper) {
    c.save();
    c.translate(x, y);
    c.scale(size / 24, size / 24);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    function path(points, close = false, fill = false) {
      c.beginPath();
      c.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
      if (close) c.closePath();
      if (fill) c.fill();
      else c.stroke();
    }
    if (name === 'mark') {
      path([[-10,2],[-2,-8],[0,-5],[5,-11],[10,-4],[5,2],[3,-1],[-3,7]], true, true);
      path([[-10,6],[-3,9],[6,4],[2,10],[-4,12]], true, true);
    } else if (name === 'coin') {
      path([[0,-10],[7,0],[0,10],[-7,0]], true, true);
      c.strokeStyle = '#955430';
      path([[0,-5],[3,0],[0,5],[-3,0]], true);
    } else if (name === 'shield') {
      path([[-8,-7],[0,-10],[8,-7],[7,2],[4,7],[0,10],[-4,7],[-7,2]], true);
      path([[-3,0],[-1,2],[4,-3]]);
    } else if (name === 'magnet') {
      c.beginPath();
      c.moveTo(-7,-8); c.lineTo(-7,1); c.arc(0,1,7,Math.PI,0,true); c.lineTo(7,-8); c.stroke();
      path([[-7,-4],[-3,-4]]);
      path([[7,-4],[3,-4]]);
      path([[-3,-8],[-3,1],[0,4],[3,1],[3,-8]]);
    } else if (name === 'double') {
      path([[0,-10],[-7,1],[-1,1],[-2,10],[7,-2],[1,-2]], true, true);
    } else if (name === 'play') {
      path([[-4,-7],[7,0],[-4,7]], true, true);
    } else if (name === 'arrow') {
      path([[-7,0],[7,0],[2,-5]]);
      path([[7,0],[2,5]]);
    } else if (['left','right','up','down'].includes(name)) {
      const rotate = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
      c.rotate(rotate[name]);
      path([[-4,-6],[2,0],[-4,6]]);
    } else if (name === 'pause') {
      c.fillRect(-6,-7,4,14); c.fillRect(2,-7,4,14);
    } else if (name === 'close') {
      path([[-5,-5],[5,5]]);
      path([[5,-5],[-5,5]]);
    } else if (name === 'sound' || name === 'mute') {
      path([[-9,-3],[-5,-3],[0,-8],[0,8],[-5,3],[-9,3]], true);
      if (name === 'sound') {
        c.beginPath(); c.arc(0, 0, 6, -0.65, 0.65); c.stroke();
        c.beginPath(); c.arc(0, 0, 10, -0.58, 0.58); c.stroke();
      } else {
        path([[4,-3],[10,3]]);
        path([[10,-3],[4,3]]);
      }
    } else if (name === 'flag') {
      path([[-6,9],[-6,-9],[7,-9],[4,-5],[7,-1],[-6,-1]]);
    } else if (name === 'check') {
      path([[-7,0],[-2,5],[8,-6]]);
    }
    c.restore();
  }

  function landscape(c, route, x, y, w, h) {
    c.save();
    round(c, x, y, w, h, 8);
    c.clip();
    const colors = {
      harbor: ['#99c9c8','#457c77','#2c615a','#c9e6b7'],
      canyon: ['#f0b58c','#b86a52','#833d3b','#fae0a6'],
      polar: ['#747eb0','#4a5c9a','#283b72','#9cf8d1'],
      graybay: ['#617b73','#425651','#203833','#ffce82'],
      garden: ['#a6d7ed','#c88c9f','#6bac77','#fff0b7'],
    }[route.id];
    c.fillStyle = colors[0]; c.fillRect(x, y, w, h);
    c.fillStyle = colors[3]; c.beginPath(); c.arc(x+w*0.74,y+h*0.28,h*0.15,0,Math.PI*2); c.fill();
    function peaks(values, color) {
      c.fillStyle = color;
      c.beginPath(); c.moveTo(x,y+h);
      for (const [px,py] of values) c.lineTo(x+w*px,y+h*py);
      c.lineTo(x+w,y+h); c.closePath(); c.fill();
    }
    if (route.id === 'graybay') {
      peaks([[0,.8],[.16,.35],[.25,.35],[.31,.51],[.51,.54],[.65,.74],[.88,.37],[1,.55]], colors[1]);
      peaks([[0,.76],[.10,.76],[.10,.55],[.32,.55],[.32,.78],[.47,.78],[.47,.58],[.59,.58],[.59,.83],[.70,.83],[.70,.62],[1,.62]], colors[2]);
      c.fillStyle = colors[3];
      c.fillRect(x+w*.15,y+h*.63,w*.11,h*.08);
      c.fillRect(x+w*.79,y+h*.72,w*.13,h*.08);
    } else if (route.springs) {
      peaks([[0,.59],[.18,.66],[.30,.47],[.50,.58],[.68,.34],[.84,.53],[1,.60]], colors[1]);
      c.fillStyle = colors[2];
      c.fillRect(x+w*.13,y+h*.57,w*.37,h*.16);
      c.fillRect(x+w*.61,y+h*.45,w*.37,h*.14);
      c.fillStyle = colors[3];
      c.fillRect(x+w*.27,y+h*.51,w*.17,h*.08);
    } else {
      peaks([[0,.9],[.21,.34],[.30,.50],[.40,.31],[.51,.61],[.7,.58],[.87,.25],[1,.52]], colors[1]);
      peaks([[0,.88],[.2,.61],[.33,.51],[.51,.85],[.70,.65],[.9,.49],[1,.74]], colors[2]);
    }
    c.restore();
  }

  class Interface {
    constructor(c, canvas) {
      this.c = c;
      this.canvas = canvas;
      this.buttons = [];
      this.focus = '';
      this.screen = '';
      this.scale = 1;
    }

    keyFocus(direction) {
      if (!this.buttons.length) return;
      const index = this.buttons.findIndex(button => button.id === this.focus);
      this.focus = this.buttons[index < 0 ? (direction < 0 ? this.buttons.length - 1 : 0) :
        (index + direction + this.buttons.length) % this.buttons.length].id;
      return this.focus;
    }

    hit(x, y) {
      const ux = x / this.scale, uy = y / this.scale;
      for (let i = this.buttons.length-1; i >= 0; i--) {
        const b = this.buttons[i];
        if (ux >= b.x && ux < b.x+b.w && uy >= b.y && uy < b.y+b.h) return b;
      }
      return undefined;
    }

    button(id, label, x, y, w, h, options = {}) {
      const c = this.c, focused = this.focus === id, selected = options.selected;
      this.buttons.push({ id, x, y, w, h });
      const fill = options.fill || (selected ? '#405b4d' : 'rgba(231,255,230,.065)');
      const stroke = focused ? paper : selected ? '#a5c57c' : options.stroke || edge;
      panel(c,x,y,w,h,options.radius || 9,fill,stroke);
      const color = options.color || paper;
      if (options.icon && label) {
        icon(c,options.icon,x+23,y+h/2,18,color);
        text(c,label,x+w/2+6,y+h/2,options.size || 15,color,750,'center');
      } else if (options.icon) {
        icon(c,options.icon,x+w/2,y+h/2,19,color);
      } else {
        text(c,label,x+w/2,y+h/2,options.size || 15,color,selected ? 800 : 600,'center');
      }
      if (focused) {
        round(c,x-3,y-3,w+6,h+6,options.radius || 9);
        c.strokeStyle = 'rgba(219,250,117,.66)';
        c.lineWidth = 1.5;
        c.stroke();
      }
    }

    draw(app) {
      const c = this.c, { width, height, top, bottom, sides, pixel } = app.view;
      const wide = width / height > 1.22 && width > 860;
      const scale = wide ? Math.min(1.13, width/1080, height/690) : Math.min(1.12, width/390, height/680);
      const w = width/scale, h = height/scale;
      const safeTop = Math.max(20, top/scale+9), safeBottom = Math.max(15,bottom/scale+8);
      const pad = Math.max(19, (sides || 0)/scale+12);
      const center = w/2;
      this.scale = scale;
      if (this.screen !== app.screen) {
        this.screen = app.screen;
        this.focus = '';
      }
      this.buttons.length = 0;
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,this.canvas.width,this.canvas.height);
      c.setTransform(scale*pixel,0,0,scale*pixel,0,0);

      if (app.screen === 'playing' || app.screen === 'paused' || app.screen === 'result') {
        this.hud(app, w, h, safeTop, safeBottom, wide, pad);
        if (app.screen !== 'playing') {
          this.buttons.length = 0;
          this.modal(app, center, (safeTop + h-safeBottom)/2, w);
        }
      } else {
        this.home(app, w, h, safeTop, safeBottom, wide, pad);
        if (app.screen === 'shop' || app.screen === 'help') {
          this.buttons.length = 0;
          this.modal(app, center, (safeTop+h-safeBottom)/2, w);
        }
      }
      if (app.notice) {
        c.font = '600 13px ' + face;
        const tw = c.measureText(app.notice).width + 30;
        const y = app.screen === 'playing' ? safeTop + 98 : h - safeBottom - 17;
        panel(c, center - tw/2, y-16, tw, 32, 16, dark, edge);
        text(c, app.notice, center, y, 13, paper, 650, 'center');
      }
    }

    home(app, w, h, top, bottom, wide, pad) {
      const c = this.c, route = app.route, profile = app.profile;
      const extraction = route.id === 'graybay';
      const featured = extraction || route.springs;
      const night = route.id === 'polar' || extraction;
      const titleColor = night ? paper : ink;
      const captionColor = extraction ? route.color : night ? '#cce6e0' : '#284c49';
      const side = wide ? 40 : pad;
      const panelW = wide ? 330 : Math.min(w-pad*2, 414);
      const panelH = wide ? 272 : 234;
      const panelX = wide ? w - panelW - side : (w-panelW)/2;
      const panelY = wide ? h - panelH - Math.max(54,h*0.12) : h-panelH-bottom-29;
      if (wide) {
        const sideShade = c.createLinearGradient(0,0,w*0.44,0);
        sideShade.addColorStop(0,night ? 'rgba(22,31,62,.88)' : 'rgba(224,241,220,.88)');
        sideShade.addColorStop(0.52,night ? 'rgba(22,31,62,.32)' : 'rgba(219,239,217,.40)');
        sideShade.addColorStop(1,night ? 'rgba(22,31,62,0)' : 'rgba(220,242,225,0)');
        c.fillStyle = sideShade;
        c.fillRect(0,0,w*0.44,h);
      }
      const shade = c.createLinearGradient(0,h*0.49,0,h);
      shade.addColorStop(0,'rgba(10,25,25,0)');
      shade.addColorStop(0.54,'rgba(9,23,23,.15)');
      shade.addColorStop(1,'rgba(9,23,23,.70)');
      c.fillStyle = shade;
      c.fillRect(0,h*0.49,w,h*0.51);

      const topX = wide ? side : panelX;
      panel(c,topX,top,40,40,10,ink);
      icon(c,'mark',topX+20,top+19,20,lime);
      text(c,'GALE COURIER',topX+51,top+13,13,titleColor,900,'left',mono);
      text(c,'季风航运局',topX+51,top+31,11,titleColor,700);
      const walletX = wide ? w-side-148 : panelX+panelW-140;
      this.button('sound','',walletX-48,top,40,40,{icon:app.profile.sound ? 'sound' : 'mute',fill:'rgba(20,39,37,.83)'});
      this.button('shop',formatted(profile.points)+'  商店',walletX,top,wide ? 148 : 140,40,{icon:'coin',fill:ink,color:amber,size:13});

      if (wide) {
        const y = Math.max(top+125,h*0.31);
        line(c,side,y-17,36,captionColor);
        text(c,featured ? route.region : game.routes.length+' 条航线 · 3D 跑酷',side,y-34,12,captionColor,800);
        text(c,'季风',side-4,y+47,83,titleColor,900);
        text(c,'信使',side-4,y+133,83,titleColor,900);
        text(c,featured ? route.terrain : '收集风标，跑完你的航线。',side+1,y+205,16,titleColor,690);
        this.button('help','操作指南',side,h-bottom-46,111,37,{fill:'rgba(16,33,33,.78)',size:12});
      } else {
        const titleY = top+Math.min(103, h*0.14);
        text(c,'季风信使',w/2,titleY+9,55,titleColor,900,'center');
        text(c,featured ? route.terrain : '收集风标，跑完你的航线。',w/2,titleY+54,12,titleColor,700,'center');
      }

      panel(c,panelX,panelY,panelW,panelH,15,dark,'rgba(222,247,223,.28)');
      const bx = panelX+16, bw = panelW-32;
      const selectionY = panelY+15;
      text(c,'航线选择',bx,selectionY+8,12,muted,750);
      const record = profile.records[route.id][profile.difficulty];
      const complete = record.clears > 0;
      text(c,(complete ? '已完赛  ·  ' : '')+route.length+' m',bx+bw,selectionY+8,11,route.color,800,'right',mono);
      const routeY = selectionY+25, gap = 6;
      const tile = (bw-gap*(game.routes.length-1))/game.routes.length;
      game.routes.forEach((entry,index) => {
        const x = bx+index*(tile+gap), selected = entry === route, id = 'route:'+entry.id;
        panel(c,x,routeY,tile,51,8,selected ? '#344e47' : '#223737',selected ? route.color : edge);
        landscape(c,entry,x+4,routeY+4,tile-8,24);
        text(c,entry.name,x+tile/2,routeY+39,11,selected ? paper : muted,selected ? 750 : 600,'center');
        if (this.focus === id) panel(c,x-2,routeY-2,tile+4,55,9,null,lime);
        this.buttons.push({id,x,y:routeY,w:tile,h:51});
      });
      if (wide) text(c,extraction ? '终点 · 撤离门' : route.terrain,bx,routeY+67,11,muted,540);

      const diffY = routeY+(wide ? 82 : 61);
      text(c,'难度',bx,diffY+17,12,muted,750);
      const dw = (bw-48-10)/3;
      game.difficulties.forEach((difficulty,index) => {
        this.button('difficulty:'+difficulty.id,difficulty.name,bx+48+index*(dw+5),diffY,dw,34,
          {selected:profile.difficulty===difficulty.id,size:12,radius:7});
      });
      const start = panelY+panelH-60;
      text(c,'最高分  '+formatted(record.score),bx,diffY+50,11,muted,650);
      text(c,'计分 ×'+app.difficulty.factor,bx+bw,diffY+50,11,muted,650,'right');
      line(c,bx,start-8,bw);
      this.button('start',extraction ? '开始撤离' : route.springs ? '跃入花园' : '开始跑酷',bx,start,bw,45,
        {icon:'play',fill:featured ? route.color : lime,color:ink,radius:8,size:16});
      if (!wide) {
        this.button('help','操作指南',w/2-48,h-bottom-20,96,25,{fill:'rgba(14,31,32,.66)',size:11,radius:7});
      }
    }

    hud(app, w, h, top, bottom, wide, pad) {
      const c = this.c, run = app.run;
      const bw = Math.min(w-pad*2, 402), x = (w-bw)/2, y = top;
      const fade = c.createLinearGradient(0,0,0,top+128);
      fade.addColorStop(0,'rgba(9,19,23,.60)');
      fade.addColorStop(1,'rgba(9,19,23,0)');
      c.fillStyle = fade;
      c.fillRect(0,0,w,top+128);
      panel(c,x,y,bw-52,56,11,'rgba(17,35,37,.92)',edge);
      icon(c,'flag',x+22,y+20,16,lime);
      text(c,run.route.name,x+37,y+19,13,paper,740);
      text(c,Math.floor(run.distance)+' / '+run.route.length+' m',x+bw-63,y+19,11,lime,700,'right',mono);
      const track = bw-75;
      panel(c,x+12,y+38,track,5,3,'rgba(227,243,234,.20)');
      const progress = track*run.distance/run.route.length;
      if (progress > 0) panel(c,x+12,y+38,progress,5,3,lime);
      this.button('pause','',x+bw-44,y,44,56,{icon:'pause',fill:'rgba(17,35,37,.93)'});
      panel(c,x,y+63,bw,32,8,'rgba(17,35,37,.84)',edge);
      text(c,'得分',x+13,y+79,11,muted,700);
      text(c,formatted(run.score),x+43,y+79,14,paper,800,'left',mono);
      icon(c,'coin',x+bw-58,y+79,14,amber);
      text(c,formatted(run.coins),x+bw-12,y+79,14,amber,800,'right',mono);

      const shelfY = h-bottom-55;
      const shelfX = (w-218)/2;
      game.items.forEach((item,index) => {
        const id = 'use:'+item.id, bx = shelfX+index*75;
        const time = run.active[item.id];
        const available = app.profile.inventory[item.id];
        const color = time ? item.color : available ? paper : muted;
        this.button(id,'',bx,shelfY,68,51,
          {fill:time ? '#315450' : 'rgba(16,35,35,.92)',stroke:time ? item.color : edge});
        icon(c,item.id,bx+15,shelfY+16,16,item.color);
        text(c,time ? Math.ceil(time)+'s' : '×'+available,bx+59,shelfY+16,11,color,750,'right',mono);
        text(c,item.name,bx+34,shelfY+37,11,color,700,'center');
      });
      if (wide) {
        text(c,'←  →  换道     ↑  跳跃     ↓  滑铲',33,h-bottom-23,12,paper,650);
        text(c,'1 / 2 / 3  使用道具',w-33,h-bottom-23,12,paper,650,'right');
      } else if (run.time < 7) {
        panel(c,(w-bw)/2,h-bottom-92,bw,25,7,'rgba(12,29,30,.68)');
        const tip = run.route.springs && run.distance > 24 && run.distance < 59
          ? '左道弹跳台  ·  踩上即可跃向高空风标'
          : '左右滑换道  ·  上滑跳跃  ·  下滑滑铲';
        text(c,tip,w/2,h-bottom-80,12,paper,650,'center');
      }
    }

    modal(app, cx, cy, width) {
      const c = this.c, screen = app.screen;
      c.fillStyle = 'rgba(10,23,25,.69)';
      c.fillRect(0,0,width,Math.max(2200,cy*2+500));
      const w = Math.min(430,width-30), x = cx - w/2;
      const h = {shop:378,help:329,paused:246,result:368}[screen];
      const y = cy-h/2;
      panel(c,x,y,w,h,16,'#142928','rgba(217,241,225,.30)');
      const bx = x+20, bw = w-40;
      const clearTitle = app.run.route.id === 'graybay' ? '撤离成功' : '航线完成';
      const title = {shop:'积分商店',help:'操作指南',paused:'已暂停',result:app.run.outcome === 'clear' ? clearTitle : '本次航行结束'}[screen];
      text(c,title,bx,y+35,26,paper,850);
      this.button('close','',x+w-54,y+15,37,37,{icon:'close'});
      line(c,bx,y+63,bw);

      if (screen === 'shop') {
        icon(c,'coin',bx+9,y+85,16,amber);
        text(c,'可用积分 '+formatted(app.profile.points),bx+24,y+85,14,amber,750);
        game.items.forEach((item,index) => {
          const iy = y+105+index*80;
          panel(c,bx,iy,bw,72,8,'#203834',edge);
          panel(c,bx+8,iy+16,40,40,7,'#2d4b45');
          icon(c,item.id,bx+28,iy+36,23,item.color);
          text(c,item.name,bx+58,iy+19,14,paper,800);
          text(c,'持有 '+app.profile.inventory[item.id],bx+105,iy+19,11,muted,600);
          text(c,item.description,bx+58,iy+46,11,muted,580);
          this.button('buy:'+item.id,item.cost+' 积分',bx+bw-68,iy+9,60,28,
            {fill:app.profile.points>=item.cost ? lime : '#394b42',color:app.profile.points>=item.cost ? ink : paper,size:11,radius:7});
        });
      } else if (screen === 'help') {
        const tips = [
          ['right','左右滑动','切换跑道，绕开货箱'],
          ['up','向上滑动','跳过贴地路障'],
          ['down','向下滑动','滑铲穿过横杆'],
          ['shield','点击道具','使用背包里的道具'],
        ];
        tips.forEach(([glyph,label,desc],i) => {
          const ly = y+91+i*42;
          panel(c,bx,ly-15,31,31,7,'#2d4b45');
          icon(c,glyph,bx+15,ly,17,lime);
          text(c,label,bx+43,ly,13,paper,750);
          text(c,desc,bx+bw,ly,12,muted,550,'right');
        });
        line(c,bx,y+253,bw);
        text(c,'键盘试玩  ↑ ↓ ← →  ·  1 / 2 / 3 道具  ·  Esc 暂停',bx,y+277,11,muted,550);
        text(c,'风标和里程转为积分，完成航线另有奖励。',bx,y+301,11,muted,550);
      } else if (screen === 'paused') {
        text(c,'进度 '+Math.floor(app.run.distance)+' / '+app.route.length+' m',bx,y+89,13,muted,650);
        this.button('resume','继续跑酷',bx,y+118,bw,48,{icon:'play',fill:lime,color:ink});
        const half = (bw-8)/2;
        this.button('end','结算本局',bx,y+177,half,40,{size:13});
        this.button('sound',app.profile.sound ? '声音已开启' : '声音已关闭',bx+half+8,y+177,half,40,
          {icon:app.profile.sound ? 'sound' : 'mute',size:12});
      } else {
        const r = app.run, result = app.result;
        text(c,r.route.name+'  /  '+r.difficulty.name,bx,y+86,12,muted,650);
        const gap = bw/3;
        [['总得分',formatted(r.score)],['跑过距离',Math.floor(r.distance)+' m'],['风标',formatted(r.coins)]].forEach(([label,value],i) => {
          const tx = bx+gap*i+gap/2;
          panel(c,bx+gap*i+2,y+105,gap-4,68,8,'#233b35');
          text(c,value,tx,y+127,19,paper,800,'center',mono);
          text(c,label,tx,y+153,11,muted,650,'center');
        });
        if (result.newBest) text(c,'新的最高分',bx+bw,y+87,11,lime,750,'right');
        panel(c,bx,y+189,bw,76,8,'#283e33',edge);
        icon(c,'coin',bx+17,y+209,17,amber);
        text(c,'获得积分',bx+32,y+209,13,amber,750);
        text(c,'+'+result.earned,bx+bw-12,y+209,20,amber,900,'right',mono);
        text(c,'风标 '+r.coinPoints+'   ·   里程 '+result.distance+'   ·   完赛 '+result.finish,bx+12,y+242,12,paper,650);
        this.button('start','再跑一次',bx,y+280,bw,39,{icon:'play',fill:lime,color:ink,size:14});
        this.button('home','返回航线',bx,y+327,bw,29,{size:12});
      }
    }
  }

  return { Interface };
});
