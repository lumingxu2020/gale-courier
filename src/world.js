(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./runner'), require('./render'));
  else root.GaleWorld = factory(root.GaleRunner, root.GaleRender);
})(globalThis, function (game, render) {
  'use strict';

  const { Mesh, TAU } = render;
  const themes = {
    harbor: {
      sky: 0x6ab0c8, fog: 0xd5eddf, sun: 0xfff5bc, water: 0x4ea8a7,
      road: 0x526f73, edge: 0xe0eee0, line: 0x9dbbbb, metal: 0x2b6465,
      rock: [0x497f78, 0x5b9385, 0x347473], grass: [0x74ae71, 0xa8c681, 0x518c65],
      trees: [0x306754, 0x397557, 0x528760], light: 0xff9459,
    },
    canyon: {
      sky: 0xda8268, fog: 0xffd3a4, sun: 0xffedb0, water: 0xc97252,
      road: 0xa55a49, edge: 0xdfab78, line: 0xd38965, metal: 0x804839,
      rock: [0xa6483b, 0xb75642, 0xd36e50], grass: [0xdb9163, 0xeab581, 0xbc6a4e],
      trees: [0x717747, 0x908248, 0x64704d], light: 0xffe398,
    },
    polar: {
      sky: 0x303e8e, fog: 0x9ca8e1, sun: 0xc3dcff, water: 0x535f99,
      road: 0x5a6a8e, edge: 0xc7def0, line: 0xa0b7d4, metal: 0x485984,
      rock: [0x626f9f, 0x687dab, 0x809bc4], grass: [0xe0f0f2, 0xcbdef1, 0xc7d2ed],
      trees: [0x425980, 0x527796, 0x587190], light: 0x86efe7, polar: true,
    },
    graybay: {
      sky: 0x263f48, fog: 0x91a398, sun: 0xf1e0b4, water: 0x374f51,
      road: 0x3b4949, edge: 0xb8ba9f, line: 0x93a299, metal: 0x354641,
      rock: [0x4d6262, 0x627370, 0x5c6b65],
      light: 0xffbd70, dock: true,
    },
  };
  const CHUNK = 24, ROAD = 8.4;
  const RADAR_X = 5.95, RADAR_Z = -22;

  function mountain(mesh, x, z, base, height, width, depth, colors, seed, stepped = false) {
    const random = game.randomize(seed);
    const lower = [], middle = [], upper = [], crest = [];
    const points = 7;
    const shift = (random() - 0.52) * width * 0.65;
    for (let i = 0; i < points; i++) {
      const theta = i / points * TAU + 0.19;
      const nx = Math.cos(theta), nz = Math.sin(theta);
      lower.push([x + nx * width, base, z + nz * depth]);
      middle.push([x + nx * width * 0.77 + shift * 0.4, base + height * (0.32 + random() * 0.13), z + nz * depth * 0.75]);
      upper.push([x + nx * width * 0.37 + shift, base + height * (0.68 + random() * 0.10), z + nz * depth * 0.38]);
      if (stepped) crest.push([x + nx * width * 0.28 + shift, base + height * (0.91 + random() * 0.07), z + nz * depth * 0.29]);
    }
    const peak = [x + shift * 1.25, base + height, z - depth * 0.1];
    for (let i = 0; i < points; i++) {
      const j = (i + 1) % points;
      mesh.quad(lower[j], lower[i], middle[i], middle[j], colors[i % 3]);
      mesh.triangle(middle[j], middle[i], upper[i], colors[(i + 1) % 3]);
      mesh.triangle(middle[j], upper[i], upper[j], colors[i % 3]);
      if (stepped) {
        mesh.quad(upper[j], upper[i], crest[i], crest[j], colors[(i + 2) % 3]);
        mesh.triangle(crest[j], crest[i], peak, colors[(i + 2) % 3]);
      } else {
        mesh.triangle(upper[j], upper[i], peak, colors[(i + 2) % 3]);
      }
    }
  }

  function tree(m, x, y, z, height, t) {
    m.box(x, y + height * 0.19, z, height * 0.085, height * 0.38, height * 0.085, 0x594e40);
    m.frustum(x, y + height * 0.21, z, height * 0.29, 0, height * 0.48, t.trees[0], 6);
    m.frustum(x, y + height * 0.44, z, height * 0.25, 0, height * 0.47, t.trees[1], 6, 0.35);
    m.frustum(x, y + height * 0.67, z, height * 0.17, 0, height * 0.39, t.trees[2], 6, 0.72);
    if (t.polar) m.frustum(x, y + height * 0.81, z, height * 0.133, 0, height * 0.30, t.grass[0], 6, 0.72);
  }

  function buildBackground(id, t) {
    const mesh = new Mesh();
    mesh.quad([-250, -3.15, 30], [250, -3.15, 30], [250, -3.15, -378], [-250, -3.15, -378], t.water, id === 'harbor' || t.dock ? 1 : 0);
    const random = game.randomize(id === 'polar' ? 31 : 28);
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 20 + random() * 15;
      const z = -143 - random() * 50;
      const tall = 14 + random() * 35;
      mountain(mesh, x, z, -5, tall, 16 + random() * 15, 13 + random() * 13,
        id === 'polar' ? [t.rock[0], t.rock[2], t.grass[i % 3]] : t.rock, 700 + i, id === 'canyon');
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * (30 + i * 15 + random() * 17);
        const z = -63 - random() * 42 + i * 6;
        mountain(mesh, x, z, -5, 10 + random() * 19, 10 + random() * 16, 15 + random() * 8,
          id === 'canyon' || t.dock ? t.rock : [t.rock[side > 0 ? 1 : 0], t.rock[2], t.grass[i % 3]], 398 + i * side, id === 'canyon');
      }
    }
    if (t.dock) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = side * (23 + i * 26), z = -64 - i * 19;
          mesh.box(x, -1.3, z, 21, 3.6, 23, 0x354541);
          dockCrane(mesh,x,z-3,side,1.4+i*.19,t);
          cargoBox(mesh,x-side*4,0.5,z+5,3.5,2.8,6.2,0x7a6957,t);
        }
      }
    } else if (!t.polar) {
      for (let cluster = 0; cluster < 8; cluster++) {
        const x = (cluster - 3.3) * 34 + random() * 12;
        const y = 16 + random() * 13;
        const z = -102 - random() * 65;
        for (let part = 0; part < 4; part++) {
          mesh.frustum(x + part * 3.9, y + random(), z, 4 + random() * 3, 1.3, 1.1 + random() * 2.0,
            id === 'harbor' ? 0xf0f3d9 : 0xffdfb3, 7, 0.4, 0.55, -0.3, 2);
        }
      }
    } else {
      for (let i = 0; i < 48; i++) {
        const x = (random() - 0.5) * 260, y = 14 + random() * 64;
        mesh.gem(x, y, -136, 0.09 + random() * 0.13, 0.14 + random() * 0.13, 0.07, 0xd7f5ff, 0, 2);
      }
    }
    return mesh;
  }

  function beam(m, from, to, width, color) {
    const dx = to[0]-from[0], dy = to[1]-from[1], dz = to[2]-from[2];
    m.box((from[0]+to[0])/2, (from[1]+to[1])/2, (from[2]+to[2])/2, width,
      Math.hypot(dx,dy,dz), width, color, Math.atan2(dx,dz), Math.atan2(Math.hypot(dx,dz),dy));
  }

  function dockCrane(m, x, z, side, scale, t) {
    const p = (dx,y,dz) => [x+dx*side*scale,y*scale,z+dz*scale];
    const gray = 0x586865;
    for (const s of [-1,1]) {
      beam(m,p(-2.4,0,s*2.1),p(-1.22,8.3,s*1.25),.34*scale,gray);
      beam(m,p(2.4,0,s*2.1),p(1.22,8.3,s*1.25),.34*scale,gray);
      beam(m,p(-2.1,2,s*2),p(1.22,7.6,s*1.25),.18*scale,t.metal);
      beam(m,p(-6.3,8.6,s*1.2),p(3.4,8.6,s*1.2),.27*scale,gray);
      beam(m,p(-5.7,8.7,s*1.2),p(-1.05,10.3,s*1.2),.13*scale,t.edge);
    }
    m.box(x,8.1*scale,z+1.15*scale,.97*scale,.76*scale,.66*scale,t.metal);
    m.box(x,8.22*scale,z+1.51*scale,.66*scale,.29*scale,.08*scale,0xb3e9d3,0,0,2);
    m.box(x-side*6.1*scale,7.2*scale,z,.11*scale,2.45*scale,.11*scale,t.metal);
    m.box(x-side*6.1*scale,8.48*scale,z,.52*scale,.34*scale,.56*scale,t.light,0,0,2);
  }

  function cargoBox(m, x, y, z, w, h, length, color, t) {
    m.box(x,y,z,w,h,length,color);
    const face = z+length/2;
    for (const side of [-1,1]) {
      m.box(x+side*w*.43,y,face+.033,w*.076,h*.98,.10,t.edge);
      m.box(x+side*w*.27,y+h*.09,face+.033,w*.032,h*.54,.065,t.metal);
    }
    m.box(x,y+h*.47,z,w,h*.085,length+.05,t.edge);
    m.box(x,y-h*.47,face+.05,w,h*.088,.12,t.metal);
    m.box(x,y+h*.07,face+.077,w*.35,h*.17,.036,0xd6b57f);
    m.box(x,y+h*.07,face+.103,w*.2,h*.028,.012,t.metal);
  }

  function dockSide(m, side, pattern, t) {
    const x = side * 8.35;
    m.box(x,-.82,-CHUNK/2,7.85,1.52,CHUNK,0x445350);
    m.box(side*4.76,.10,-CHUNK/2,.55,.26,CHUNK,0x716f5e);
    for (const z of [-4,-12,-20]) {
      m.box(side*4.76,.26,z,.30,.17,1.34,t.light,0,0,2);
    }
    if (pattern === 0 && side > 0) {
      m.box(RADAR_X,.21,RADAR_Z,3.4,.48,3.15,t.edge);
      for (const sx of [-1,1]) {
        beam(m,[RADAR_X+sx*1.13,.43,RADAR_Z],[RADAR_X+sx*.51,4.65,RADAR_Z],.23,t.metal);
        beam(m,[RADAR_X+sx*.94,1.1,RADAR_Z],[RADAR_X-sx*.58,4.3,RADAR_Z],.09,0x829087);
      }
      m.box(RADAR_X,4.62,RADAR_Z,2.34,.28,2.24,t.edge);
      m.box(RADAR_X,4.91,RADAR_Z,.81,.38,.84,t.metal);
      m.box(RADAR_X,4.97,RADAR_Z+.64,.67,.14,.12,t.light,0,0,2);
      return;
    }
    if (pattern === 1 || (pattern === 0 && side < 0)) {
      const z = pattern === 0 ? -17.4 : -7.2;
      const tx = side*6.36;
      m.box(tx,1.73,z,1.38,3.55,1.50,t.metal);
      m.box(tx,3.37,z,2.73,.33,2.84,t.edge);
      m.box(tx,4.16,z,2.39,1.33,2.40,0x50635e);
      m.box(tx,4.97,z,2.67,.27,2.70,t.edge);
      m.box(tx,4.28,z+1.215,1.91,.47,.05,0xb8dac3,0,0,2);
      m.box(tx-side*1.21,4.28,z,.05,.47,1.70,0x85ab9d,0,0,2);
      m.box(tx+.76,5.57,z,.075,1.14,.075,t.edge);
      m.gem(tx+.76,6.15,z,.15,.12,.12,0xffa463,0,2);
      cargoBox(m,side*8.45,.71,z+6,2.45,1.55,2.40,0x67775a,t);
    } else {
      const z = pattern === 2 ? -8.5 : -15;
      cargoBox(m,side*7.17,1.25,z,3.65,2.56,6.0,pattern === 2 ? 0x6d785b : 0x8a6d54,t);
      cargoBox(m,side*7.3,3.36,z-0.7,3.25,1.61,3.35,0x5a6e65,t);
      for (const px of [side*9.9,side*11.3]) {
        m.frustum(px,-.065,z+4.3,.46,.40,1.08,0x829087,9,0.18);
      }
    }
    const poleX = side*5.14, poleZ = -3.8;
    m.box(poleX,1.87,poleZ,.12,3.84,.12,t.edge);
    m.box(poleX-side*.31,3.72,poleZ,.72,.15,.22,0x44534c);
    m.box(poleX-side*.53,3.63,poleZ,.47,.06,.25,t.light,0,0,2);
  }

  function drawRadar(m, z, time, t) {
    const x = RADAR_X, y = 6.07, angle = Math.sin(time*.9 + z*.07)*.72-.35;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const point = (a, radius, depth) => {
      const px = Math.cos(a)*radius, dy = Math.sin(a)*radius*.82;
      return [x+px*cos+depth*sin,y+dy,z+depth*cos-px*sin];
    };
    m.box(x,5.29,z,.28,.54,.32,t.edge);
    const center = point(0,0,-.14);
    for (let i = 0; i < 12; i++) {
      const a = i/12*TAU, b = (i+1)/12*TAU;
      m.triangle(center,point(b,.68,.02),point(a,.68,.02),i%2 ? 0xb1bdae : 0x839b8e);
      m.quad(point(a,.68,.02),point(b,.68,.02),point(b,1.39,.40),point(a,1.39,.40),
        i%2 ? 0x718a82 : 0xa8b8a8);
      beam(m,point(a,1.38,.40),point(b,1.38,.40),.045,0xbcc4ad);
    }
    const receiver = point(0,0,.86);
    beam(m,center,receiver,.08,t.metal);
    m.gem(receiver[0],receiver[1],receiver[2],.13,.10,.12,t.light,0,2);
  }

  function pylon(m, x, z, t) {
    m.box(x, -1.38, z, 0.52, 2.7, 0.6, t.metal);
    m.box(x, 0.28, z, 0.34, 0.57, 0.35, t.edge);
    m.box(x, 0.60, z, 0.42, 0.12, 0.46, t.light, 0, 0, 2);
  }

  function buildChunk(id, t, pattern) {
    const m = new Mesh(), random = game.randomize(144 + pattern * 71);
    m.box(0, -0.33, -CHUNK / 2, ROAD + 0.42, 0.62, CHUNK, t.metal);
    m.box(0, -0.062, -CHUNK / 2, ROAD, 0.12, CHUNK, t.road, 0, 0, t.dock ? 3 : 0);
    for (let i = 0; i < 5; i++) {
      const z = -0.35 - i * 4.8;
      m.box(0, 0.003, z, 8.0, 0.008, 0.05, t.metal);
      for (const x of [-1.175, 1.175]) {
        m.box(x, 0.006, z - 2.36, 0.066, 0.014, 1.52, t.line);
        if (pattern % 2 === 1) m.box(x + 0.10, 0.009, z - 2.0, 0.022, 0.015, 0.78, t.line);
      }
      if (i % 2 === 1) m.box((pattern % 2 ? -1 : 1) * 3.67, 0.009, z, 0.49, 0.016, 0.85, t.metal);
    }
    for (const side of [-1, 1]) {
      m.box(side * 3.93, 0.047, -CHUNK / 2, 0.31, 0.104, CHUNK, t.edge);
      m.box(side * 4.14, 0.062, -CHUNK / 2, 0.14, 0.14, CHUNK, t.metal);
      m.box(side * 4.13, -0.35, -CHUNK / 2, 0.15, 0.2, CHUNK, t.light);
      for (let i = 0; i < 5; i++) {
        const z = -2.3 - i * 4.8;
        pylon(m, side * 4.18, z, t);
        m.box(side * 4.13, 0.30, z - 2.18, 0.07, 0.075, 4.65, t.metal);
        if (i % 2 === 0) m.box(side * 3.94, 0.11, z, 0.25, 0.035, 0.44, t.light, 0, 0, 2);
      }
      const z = -7 - random() * 10;
      if (t.dock) {
        dockSide(m,side,pattern,t);
      } else if (id === 'harbor' && pattern === 0) {
        const x = side * (8 + random() * 2);
        m.box(x, -1.75, z, 3.1, 2.95, 3.1, t.metal);
        m.box(x, -0.17, z, 3.26, 0.25, 3.28, t.edge);
        m.frustum(x, -0.05, z, 0.48, 0.22, 7.13, 0xe2e7d2, 9);
        m.box(x, 5.82, z, 0.42, 0.46, 0.45, 0xf39267);
        m.box(x, 7.10, z + 0.16, 0.88, 0.42, 0.74, 0xe9f0d7);
      } else if (id === 'canyon') {
        const x = side * (8 + random() * 6);
        m.frustum(x, -3.0, z, 5.0, 3.1, 3.8, t.rock[0], 7, random(), 1.35, 0.28);
        m.frustum(x, 0.79, z, 3.1, 3.0, 0.6, t.rock[2], 7, 0.35, 1.35);
        m.frustum(x, 1.38, z, 3.0, 1.8, 3.5 + random() * 3, t.rock[1], 7, 0.35, 1.34, side * 0.7);
        if (pattern % 2 === 0) {
          m.box(side * 5.5, 1.42, z + 5, 0.78, 2.83, 0.89, t.edge);
          m.box(side * 5.5, 2.85, z + 5, 1.1, 0.22, 0.96, t.light);
        }
      } else {
        const x = side * (8.2 + random() * 7);
        m.frustum(x, -3.13, z, 4.0 + random() * 2.3, 2.5, 3.26, t.rock[0], 7, 0.58, 1.57);
        m.frustum(x, 0.12, z, 2.55, 2.2, 0.24, t.grass[pattern % 3], 7, 0.58, 1.57);
        for (let k = 0; k < 4; k++) tree(m, x + (random() - 0.5) * 3, 0.35, z + (random() - 0.5) * 5, 1.2 + random() * 2.55, t);
        if (t.polar && pattern === 2) {
          m.box(side * 6.3, 0.56, z + 7.9, 2.2, 2.11, 2.8, 0x6379b0);
          m.box(side * 6.3, 1.67, z + 7.9, 2.45, 0.24, 3.0, t.grass[0]);
          m.box(side * 6.3, 0.91, z + 9.32, 1.68, 0.36, 0.07, 0xb2f8e2, 0, 0, 2);
        }
      }
    }
    if (t.dock && pattern === 0) {
      const z = -12.4;
      for (const side of [-1,1]) {
        const x = side*3.93;
        m.box(x,1.92,z,.39,3.90,.51,t.metal);
        m.box(x,1.06,z+.28,.19,1.65,.08,t.light,0,0,2);
      }
      m.box(0,3.99,z,8.30,.50,.62,t.edge);
      m.box(0,3.97,z+.33,3.58,.38,.08,t.metal);
      for (const x of [-1.23,-.78,.78,1.23]) m.box(x,3.96,z+.39,.31,.11,.045,t.light,0,0,2);
    } else if (pattern === 2) {
      const z = -12.5;
      for (const x of [-3.95, 3.95]) {
        m.box(x, 1.64, z, 0.34, 3.32, 0.36, t.edge);
        m.box(x, 0.37, z, 0.58, 0.71, 0.64, t.metal);
      }
      m.box(0, 3.36, z, 8.25, 0.25, 0.47, t.edge);
      m.box(0, 3.30, z + 0.25, 2.21, 0.46, 0.13, t.metal);
      for (const x of [-0.65, 0, 0.65]) {
        m.box(x, 3.32, z + 0.33, 0.20, 0.11, 0.055, t.light, 0, 0, 2);
      }
    }
    return m;
  }

  function hazard(mesh, object, x, z, t) {
    const orange = t.dock ? 0xb88751 : 0xe87d4a;
    const tip = t.dock ? t.light : 0xffdf9e;
    const dark = 0x283f42;
    if (t.dock && object.type === 'freight') {
      cargoBox(mesh,x,1,z,1.84,1.95,1.48,0x788263,t);
      return;
    }
    if (object.type === 'barrier') {
      mesh.box(x, 0.35, z, 1.82, 0.46, 0.42, orange);
      mesh.box(x, 0.63, z, 1.84, 0.13, 0.46, tip);
      for (let i = -1; i <= 1; i++) {
        mesh.box(x + i * 0.51, 0.35, z + 0.22, 0.35, 0.11, 0.054, dark, 0, i * 0.09);
      }
      if (t.dock) mesh.box(x,.61,z+.231,1.57,.043,.024,0xffd298,0,0,2);
      for (const s of [-1, 1]) mesh.box(x + s * 0.70, 0.12, z, 0.21, 0.24, 0.59, dark);
    } else if (object.type === 'freight') {
      mesh.box(x, 1.00, z, 1.85, 2.02, 1.47, t.metal);
      mesh.box(x, 1.32, z + 0.75, 1.60, 0.94, 0.08, orange);
      mesh.box(x, 0.45, z + 0.75, 1.60, 0.27, 0.08, 0x698985);
      for (let i = -2; i <= 2; i++) mesh.box(x + i * 0.28, 1.33, z + 0.80, 0.045, 0.92, 0.04, tip);
      mesh.box(x, 2.04, z, 1.85, 0.095, 1.47, t.edge);
    } else {
      mesh.box(x, 1.39, z, 2.08, 0.55, 0.41, dark);
      mesh.box(x, 1.4, z + 0.21, 1.84, 0.38, 0.08, orange);
      for (const s of [-1, 1]) {
        mesh.box(x + s * 0.97, 0.67, z, 0.13, 1.36, 0.32, t.edge);
        mesh.box(x + s * 0.98, 0.07, z, 0.19, 0.14, 0.45, dark);
        mesh.box(x + s * 0.68, 1.41, z + 0.27, 0.16, 0.15, 0.048, tip, 0, 0, 2);
      }
      mesh.gem(x, 1.42, z + 0.27, 0.12, 0.12, 0.04, tip, 0, 2);
      if (t.dock) {
        for (const s of [-1,1]) mesh.box(x+s*.29,1.4,z+.26,.28,.053,.016,tip,0,0,2);
      }
    }
  }

  function extractionGate(m, z, t, time) {
    const mint = 0xa0f7c7;
    for (const s of [-1,1]) {
      m.box(s*3.76,2.0,z,.76,4.0,1.28,t.edge);
      m.box(s*3.76,2.07,z+.655,.43,3.44,.09,t.metal);
      m.box(s*3.76,2.05,z+.713,.16,2.90,.05,mint,0,0,2);
      m.box(s*3.76,4.05,z,1.07,.36,1.53,t.metal);
      m.box(s*3.76,4.33,z,.31,.30,.34,Math.sin(time*6)>0 ? t.light : 0xa38368,0,0,2);
    }
    m.box(0,4.06,z,7.43,.58,1.0,t.metal);
    m.box(0,4.17,z+.523,6.03,.072,.073,mint,0,0,2);
    m.box(0,3.90,z,5.83,.08,.45,0xc8fadc,0,0,2);
    for (const x of [-2.35,0,2.35]) {
      for (const k of [0,1]) {
        const pz = z+2.4+k*1.38;
        m.quad([x-.51,.015,pz+.32],[x-.51,.015,pz+.49],[x,.015,pz+.15],[x,.015,pz-.04],mint,2);
        m.quad([x,.015,pz-.04],[x,.015,pz+.15],[x+.51,.015,pz+.49],[x+.51,.015,pz+.32],mint,2);
      }
    }
    for (let i = 0; i < 12; i++) {
      m.box(i*.62-3.41,.016,z,.61,.021,.40,i%2 ? mint : t.metal,0,0,2);
    }
  }

  function worldFinish(m, z, t) {
    for (const s of [-1, 1]) {
      m.box(s * 3.78, 2.2, z, 0.58, 4.4, 0.65, t.light);
      m.box(s * 3.75, 1.8, z + 0.36, 0.25, 3.25, 0.14, t.edge);
      m.gem(s * 3.78, 4.55, z, 0.43, 0.43, 0.43, 0xd9fa68, 0, 2);
    }
    m.box(0, 4.25, z, 7.6, 0.72, 0.48, t.metal);
    for (let i = 0; i < 12; i++) {
      m.box(i * 0.62 - 3.41, 0.014, z, 0.60, 0.022, 0.48, i % 2 ? 0xdafa76 : t.metal);
      m.box(i * 0.62 - 3.41, 4.25, z + 0.26, 0.56, 0.37, 0.042, i % 2 ? 0xdafa76 : t.edge, 0, 0, 2);
    }
  }

  function drawCourier(mesh, run, time, idle) {
    const x = run.x, y = run.y, slide = run.slide > 0, air = y > 0.06;
    const dead = run.outcome === 'crash', won = run.outcome === 'clear';
    const stride = time * 12.6;
    const bob = idle ? Math.sin(time * 2.3) * 0.035 : Math.sin(stride * 2) * 0.045;
    const tilt = dead ? -0.58 : run.tilt, roll = Math.sin(tilt), cr = Math.cos(tilt);
    const yaw = idle ? 0.22 : -run.tilt * 0.45, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const crouch = slide ? 0.57 : 1;
    const lean = slide ? 0.48 : dead ? -0.32 : idle ? 0.01 : 0.12;
    const forward = Math.sin(lean), upright = Math.cos(lean);
    const field = run.route.id === 'graybay';
    const navy = field ? 0x242f2c : 0x1c343a, teal = field ? 0x5f705c : 0x35636b;
    const hem = field ? 0x858d77 : 0x79939a, white = 0xf3e9cc;
    const jacket = field ? 0x6b7753 : 0xe97a43, orange = field ? 0x9d9b6a : 0xffa55c;
    const hard = field ? 0x435348 : 0xa54336, gold = field ? 0xd3bc81 : 0xf2d385;
    const dark = field ? 0x263430 : 0x473227;
    mesh.frustum(x, 0.013, 0.18, 0.43 - y * 0.05, 0.43 - y * 0.05, 0.005, 0x385659, 12, 0, 0.84);
    mesh.transform = ([px, py, pz]) => {
      const yy = py * crouch * upright + pz * forward;
      const zz = pz * upright - py * crouch * forward;
      const xx = px * cr - yy * roll;
      return [x + xx * cy + zz * sy, y + Math.max(-0.02, px * roll + yy * cr) + bob, zz * cy - xx * sy];
    };
    mesh.box(0, 0.94, 0, 0.56, 0.32, 0.39, navy);
    mesh.box(0, 1.26, 0, 0.64, 0.55, 0.42, jacket);
    mesh.box(0, 1.50, -0.02, 0.68, 0.20, 0.43, orange);
    mesh.box(0, 1.05, 0.019, 0.63, 0.10, 0.44, hard);
    mesh.box(0, 1.60, 0, 0.39, 0.16, 0.39, white);
    mesh.frustum(0, 1.63, -0.018, 0.28, 0.34, 0.20, 0xc68057, 9, 0.18, 0.88);
    mesh.frustum(0, 1.79, -0.025, 0.348, 0.295, 0.235, field ? 0x6f805c : 0xd55d3e, 10, 0.10, 0.95);
    mesh.frustum(0, 1.99, -0.02, 0.295, 0.20, 0.125, orange, 10, 0.10, 0.95);
    mesh.box(0, 1.79, -0.27, 0.52, 0.095, 0.20, dark);
    mesh.box(0, 1.83, 0.294, 0.53, 0.080, 0.058, white);
    mesh.box(0, 1.88, 0.316, 0.245, 0.062, 0.068, gold);
    for (const s of [-1, 1]) {
      mesh.box(s * 0.309, 1.827, -0.034, 0.092, 0.149, 0.17, dark);
      mesh.box(s * 0.366, 1.826, -0.034, 0.028, 0.090, 0.10, gold);
      mesh.box(s * 0.237, 1.30, 0.215, 0.09, 0.49, 0.052, navy);
    }
    mesh.box(0, 1.247, 0.312, 0.49, 0.44, 0.24, hard);
    mesh.box(0, 1.297, 0.429, 0.47, 0.39, 0.085, gold);
    mesh.box(0, 1.31, 0.483, 0.30, 0.23, 0.047, dark);
    mesh.gem(0, 1.32, 0.52, 0.099, 0.114, 0.04, 0xf6df92, 0, 2);
    mesh.box(0, 1.112, 0.468, 0.31, 0.073, 0.064, 0xdea75c);
    if (field) {
      mesh.box(.235,1.31,.51,.12,.36,.12,hard);
      mesh.box(.235,1.53,.51,.038,.23,.038,dark,0,.12);
      mesh.box(.24,1.396,.579,.064,.069,.025,0xb2f6d4,0,0,2);
      mesh.box(-.19,1.24,.48,.035,.29,.024,white);
    }
    for (const s of [-1, 1]) {
      const step = dead ? s * 0.28 : idle ? s * 0.12 : Math.sin(stride + (s < 0 ? Math.PI : 0)) * 0.82;
      const leg = slide ? 1.03 : air ? s * 0.36 - 0.30 : step;
      const arm = slide ? -0.98 : dead ? s * 0.74 : won ? 2.42 : air ? -0.58 + s * 0.20 : -step;
      const kneeY = 0.89 - Math.cos(leg) * 0.37, kneeZ = -Math.sin(leg) * 0.37;
      const kneeBend = slide ? -0.1 : air ? leg - 0.68 : idle ? leg - 0.09 : leg - Math.max(0.11, Math.cos(stride + s) * 0.59);
      const footY = kneeY - Math.cos(kneeBend) * 0.34;
      const footZ = kneeZ - Math.sin(kneeBend) * 0.34;
      mesh.box(s * 0.168, (0.89 + kneeY) / 2, kneeZ / 2, 0.245, 0.44, 0.264, teal, 0, leg);
      mesh.box(s * 0.168, (kneeY + footY) / 2, (kneeZ + footZ) / 2, 0.19, 0.375, 0.225, navy, 0, kneeBend);
      mesh.box(s * 0.172, footY - 0.066, footZ - 0.059, 0.22, 0.18, 0.355, orange, 0, 0.15 * leg);
      mesh.box(s * 0.172, footY - 0.133, footZ - 0.065, 0.226, 0.07, 0.37, white, 0, 0.15 * leg);
      mesh.box(s * 0.17, footY + 0.06, footZ, 0.19, 0.079, 0.231, hem, 0, kneeBend);
      const elbowY = 1.48 - Math.cos(arm) * 0.28, elbowZ = -Math.sin(arm) * 0.28;
      const forearm = arm + (idle ? 0.33 : 0.85);
      const handY = elbowY - Math.cos(forearm) * 0.25, handZ = elbowZ - Math.sin(forearm) * 0.25;
      mesh.box(s * 0.405, (1.48 + elbowY) / 2, elbowZ / 2, 0.222, 0.35, 0.23, orange, 0, arm);
      mesh.box(s * 0.44, (elbowY + handY) / 2, (elbowZ + handZ) / 2, 0.173, 0.28, 0.175, jacket, 0, forearm);
      mesh.box(s * 0.45, handY, handZ, 0.16, 0.14, 0.162, navy, 0, forearm);
    }
    const ripple = Math.sin(time * 8) * 0.11;
    mesh.quad([-0.08, 1.63, 0.16], [0.04, 1.60, 0.16], [-0.13 + ripple, 1.54, 0.61], [-0.23 + ripple, 1.61, 0.61], white, 2);
    mesh.quad([-0.23 + ripple, 1.61, 0.61], [-0.13 + ripple, 1.54, 0.61], [-0.37 + ripple, 1.53, 0.95], [-0.40 + ripple, 1.62, 0.86], gold, 2);
    mesh.transform = null;
  }

  function drawTurbine(m, x, z, time) {
    const angle = -time * 0.52 + x * 0.2;
    m.frustum(x, 7.04, z + 0.52, 0.21, 0.20, 0.16, 0xff9568, 8, 0, 0.8);
    for (let i = 0; i < 3; i++) {
      const a = angle + i * TAU / 3, dx = Math.cos(a), dy = Math.sin(a);
      const px = -dy, py = dx;
      const p = (length, width, shift = 0) => [x + dx * length + px * width, 7.16 + dy * length + py * width, z + 0.59 + shift];
      m.quad(p(0.03, -0.11), p(0.52, 0.23), p(2.82, 0.04, -0.12), p(2.90, -0.12, -0.12), 0xf4ecd3, 2);
      m.quad(p(2.35, 0.08, -0.10), p(2.82, 0.04, -0.12), p(2.90, -0.12, -0.12), p(2.41, -0.12, -0.10), 0xf58f61, 2);
    }
  }

  class World {
    constructor(renderer) {
      this.renderer = renderer;
      this.dynamic = new Mesh();
      this.cache = {};
      this.effects = [];
      this.cameraX = 0;
    }

    effect(type, run, data) {
      if (!['coin', 'jump', 'land', 'block', 'crash', 'power', 'finish', 'slide'].includes(type)) return;
      const bright = { coin: 0xffd76d, block: 0x9bf9f2, power: 0xcafb7d, crash: 0xff8459, finish: 0xe2fd8d };
      const total = type === 'finish' ? 26 : (type === 'crash' || type === 'block' ? 15 : 7);
      const random = game.randomize(Math.round(run.time * 1000 + run.coins * 897 + 193));
      for (let i = 0; i < total; i++) {
        const speed = 0.55 + random() * (type === 'finish' ? 4 : 2);
        const angle = random() * TAU;
        this.effects.push({
          x: type === 'coin' && data ? data.lane * game.LANE : run.x,
          y: type === 'land' || type === 'jump' || type === 'slide' ? 0.13 : 0.66 + random() * 0.55,
          vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
          vy: 0.5 + random() * 2.2, life: 0.32 + random() * 0.33, full: 0.65,
          z: 0.2, color: bright[type] || 0xcfdfce,
        });
      }
      if (this.effects.length > 130) this.effects.splice(0, this.effects.length - 130);
    }

    draw(run, time, dt, width, height, idle) {
      const id = run.route.id, t = themes[id], renderer = this.renderer;
      if (!this.cache[id]) this.cache[id] = {
        background: buildBackground(id, t),
        track: [0, 1, 2, 3].map(index => buildChunk(id, t, index)),
      };
      const themeMesh = this.cache[id];
      const shake = run.bump * run.bump * Math.sin(time * 90) * 1.25;
      const aspect = width / height;
      const tall = aspect < 0.78;
      const follow = tall ? 0.69 : 0.48;
      this.cameraX += (run.x * follow - this.cameraX) * (1 - Math.exp(-12 * dt));
      const fov = tall ? (idle ? 0.97 : 1.04) : 0.88;
      const eyeHeight = idle && tall ? 2.62 : 3.70;
      const targetHeight = idle && tall ? (height < 720 ? -2.65 : -2.15) : 1.22;
      const eye = [this.cameraX + shake, eyeHeight + run.y * 0.12, tall && !idle ? 9.0 : 8.35];
      const at = [this.cameraX * 0.42, targetHeight + run.y * 0.15, -16.5];
      renderer.begin(t, time, eye, at, fov);
      renderer.mesh(themeMesh.background);

      const m = this.dynamic;
      const firstChunk = Math.floor((run.distance - 14) / CHUNK);
      for (let i = firstChunk; i < firstChunk + 9; i++) {
        const pattern = (i % 4 + 4) % 4;
        const z = run.distance - i * CHUNK;
        renderer.mesh(themeMesh.track[pattern], 0, 0, z);
        if (id === 'harbor' && pattern === 0 && z > -135) {
          const random = game.randomize(144);
          for (const side of [-1, 1]) {
            const tz = z - 7 - random() * 10;
            const tx = side * (8 + random() * 2);
            drawTurbine(m, tx, tz, time);
          }
        }
        if (t.dock && pattern === 0 && z > -135) drawRadar(m,z+RADAR_Z,time,t);
      }
      if (run.route.length-run.distance < 155) {
        const z = run.distance-run.route.length;
        if (t.dock) extractionGate(m,z,t,time);
        else worldFinish(m,z,t);
      }

      for (let i = run.index; i < run.objects.length; i++) {
        const obj = run.objects[i], z = run.distance - obj.at, x = obj.lane * game.LANE;
        if (z < -142) break;
        if (z > 5 || obj.cleared) continue;
        if (obj.type === 'coin') {
          const rot = time * 3 + i * 0.19;
          const h = 0.82 + 0.10 * Math.sin(time * 3.6 + i * 0.3);
          m.gem(x, h, z, 0.245, 0.34, 0.119, 0xffc76a, rot);
          m.gem(x + Math.sin(rot) * 0.05, h, z + Math.cos(rot) * 0.095, 0.153, 0.212, 0.045, 0xffe2a0, rot, 2);
        } else if (obj.type === 'item') {
          const color = { shield: 0x86efe7, magnet: 0xff9d80, double: 0xe1ff7c }[obj.item];
          const y = 1.09 + Math.sin(time * 5) * 0.11;
          m.gem(x, y, z, 0.42, 0.47, 0.42, color, time * 1.8);
          m.gem(x, y, z + 0.22, 0.19, 0.23, 0.19, 0xf6f6dd, time * 1.8, 2);
        } else {
          hazard(m, obj, x, z, t);
        }
      }
      drawCourier(m, run, idle ? time : run.time, idle);
      if (run.active.shield || run.active.magnet || run.active.double) {
        const color = run.active.shield ? 0x9cf8ec : run.active.magnet ? 0xffaa89 : 0xdffa7c;
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * TAU + time * 1.7;
          m.gem(run.x + Math.cos(a) * 0.87, 0.8 + run.y + Math.sin(a * 2) * 0.64, Math.sin(a) * 0.71, 0.045, 0.056, 0.041, color, a, 2);
        }
      }
      for (const p of this.effects) {
        p.life -= dt;
        p.y = Math.max(0.04, p.y + dt * p.vy);
        p.vy -= dt * 6.5;
        p.x += dt * p.vx;
        p.z += dt * (p.vz + (idle || run.outcome ? 0 : run.speed * 0.24));
        if (p.life > 0) {
          const size = p.life / p.full * 0.12;
          m.gem(p.x, p.y, p.z, size, size * 1.4, size, p.color, time * 2.8, 2);
        }
      }
      this.effects = this.effects.filter(p => p.life > 0);
      renderer.mesh(m, 0, 0, 0, true);
    }
  }

  return { World };
});
