(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GaleRunner = factory();
})(globalThis, function () {
  'use strict';

  const routes = [
    { id: 'harbor', name: '云岬风港', region: '海岸航线', length: 640, terrain: '沿着跨海栈桥，穿过风塔与货运码头。', hazards: ['barrier', 'freight', 'gantry'], color: '#58c6bd' },
    { id: 'canyon', name: '赤岩遗迹', region: '峡谷航线', length: 820, terrain: '在红岩峡谷间奔跑，穿过遗迹的石拱。', hazards: ['barrier', 'gantry', 'freight', 'barrier'], color: '#f1a063' },
    { id: 'polar', name: '极光雪脊', region: '雪山航线', length: 1000, terrain: '翻越冰原栈道，掠过峡脊上的气象站。', hazards: ['gantry', 'freight', 'barrier', 'gantry'], color: '#b0a8ff' },
    {
      id: 'graybay', name: '灰湾撤离', region: '战术撤离航线', length: 920,
      terrain: '穿过夜间货场与雷达站，抵达撤离门。',
      hazards: ['freight', 'gantry', 'freight', 'barrier'], color: '#f5cb81',
      opening: [
        ['freight', 0, 38, -1, 30],
        ['gantry', -1, 65, 0, 58],
        ['barrier', 0, 91, 1, 85],
      ],
    },
    {
      id: 'garden', name: '跃光花园', region: '空岛跳跃航线', length: 780,
      terrain: '越过浮岛石阶，踏上弹跳台收集高空风标。',
      hazards: ['barrier', 'barrier', 'gantry', 'freight'], color: '#abf1a1', springs: true,
      opening: [
        ['barrier', 0, 33, -1, 27],
        ['freight', 1, 72, 0, 65],
        ['gantry', 0, 94, 1, 87],
      ],
    },
  ];
  const standardOpening = [
    ['barrier', 0, 34, -1, 29],
    ['freight', -1, 60, 0, 54],
    ['gantry', 0, 86, 1, 80],
  ];
  const difficulties = [
    { id: 'easy', name: '休闲', speed: 13, max: 21, spacing: 25, pairs: 0.14, factor: 1 },
    { id: 'normal', name: '标准', speed: 16, max: 27, spacing: 21, pairs: 0.39, factor: 1.25 },
    { id: 'hard', name: '挑战', speed: 19, max: 34, spacing: 18, pairs: 0.63, factor: 1.6 },
  ];
  const items = [
    { id: 'shield', name: '护盾', cost: 65, duration: 14, color: '#7aeeea', description: '14 秒内抵消一次碰撞。' },
    { id: 'magnet', name: '磁吸', cost: 55, duration: 12, color: '#ffa480', description: '12 秒内吸取三条跑道的风标。' },
    { id: 'double', name: '双倍', cost: 85, duration: 10, color: '#e1ff7c', description: '10 秒内得分与风标积分翻倍。' },
  ];
  const LANE = 2.35;
  const STORAGE_KEY = 'gale-courier-profile-v1';
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const count = (value, max = 999999999) => Number.isSafeInteger(value) ? clamp(value, 0, max) : 0;
  const pick = (list, id, fallback = 0) => list.find(entry => entry.id === id) || list[fallback];

  function loadProfile(read) {
    let saved = {};
    try {
      const raw = read(STORAGE_KEY);
      const parsed = typeof raw === 'string' && raw ? JSON.parse(raw) : raw;
      if (parsed && parsed.version === 1) saved = parsed;
    } catch (_) {
      // A malformed record may be replaced by a fresh profile.
    }
    const inventory = {}, records = {};
    for (const item of items) inventory[item.id] = saved.inventory ? count(saved.inventory[item.id], 99) : 2;
    for (const route of routes) {
      records[route.id] = {};
      for (const difficulty of difficulties) {
        const record = saved.records && saved.records[route.id] && saved.records[route.id][difficulty.id];
        records[route.id][difficulty.id] = {
          score: count(record && record.score),
          distance: count(record && record.distance, route.length),
          clears: count(record && record.clears),
        };
      }
    }
    return {
      version: 1, points: saved.version ? count(saved.points) : 180, inventory, records,
      route: pick(routes, saved.route).id, difficulty: pick(difficulties, saved.difficulty, 1).id,
      sound: saved.sound !== false,
    };
  }

  function randomize(seed) {
    let state = seed >>> 0;
    return function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function generateRoute(route, difficulty, seed) {
    const random = randomize(seed);
    const objects = [];
    const lanes = [-1, 0, 1];
    const add = (type, lane, at, item) => objects.push({ type, lane, at, item, cleared: false });
    function trail(lane, at, length = 4) {
      for (let step = 0; step < length; step++) add('coin', lane, at + step * 2.65);
    }
    function spring(lane, at) {
      add('spring',lane,at);
      for (const [distance,height] of [[4,2.3],[7,2.9],[10,3.2],[13,2.6]]) {
        objects.push({type:'coin',lane,at:at+distance,height,cleared:false});
      }
    }

    trail(0, 9, 6);
    for (const [type, lane, at, bypass, trailStart] of route.opening || standardOpening) {
      add(type, lane, at);
      trail(bypass, trailStart, 5);
    }
    add('item', 0, 104, 'shield');
    trail(0, 108, 3);
    if (route.springs) spring(-1,46);

    let row = 0;
    for (let at = 125; at < route.length - 18;) {
      const safe = lanes[Math.floor(random() * lanes.length)];
      const blocked = lanes.filter(lane => lane !== safe);
      const swap = random() < 0.5;
      if (swap) blocked.reverse();
      const first = route.hazards[Math.floor(random() * route.hazards.length)];
      add(first, blocked[0], at);
      if (row % 5 !== 4 && random() < difficulty.pairs) {
        add(route.hazards[Math.floor(random() * route.hazards.length)], blocked[1], at);
      }
      trail(safe, at - 5);
      if (row % 5 === 3) add('item', safe, at + 6.5, items[Math.floor(random() * items.length)].id);
      const rest = row % 5 === 4;
      if (route.springs && rest && at+21 < route.length-14) spring(safe,at+7);
      at += difficulty.spacing + (rest ? 10 : 0) + random() * 5;
      row++;
    }
    for (const lane of lanes) trail(lane, route.length - 12, 4);
    return objects.sort((a, b) => a.at - b.at);
  }

  function createRun(route, difficulty, seed) {
    return {
      route, difficulty, objects: generateRoute(route, difficulty, seed), index: 0,
      time: 0, distance: 0, speed: difficulty.speed, score: 0, scoreExact: 0,
      coins: 0, coinPoints: 0, lane: 0, x: 0, y: 0, velocity: 0,
      jumpBuffer: 0, slide: 0, slideOnLand: false, slideBlend: 0,
      tilt: 0, lateralSpeed: 0, stride: 0, landing: 0, bump: 0, immunity: 0,
      active: { shield: 0, magnet: 0, double: 0 }, outcome: '', settled: false,
    };
  }

  function control(run, action, emit) {
    if (run.outcome) return;
    if (action === 'left' || action === 'right') {
      run.lane = clamp(run.lane + (action === 'left' ? -1 : 1), -1, 1);
    }
    if (action === 'jump') run.jumpBuffer = 0.19;
    if (action === 'slide') {
      run.jumpBuffer = 0;
      if (run.y > 0) {
        run.velocity = Math.min(-12.4,run.velocity);
        run.slideOnLand = true;
      } else {
        startSlide(run,emit);
      }
    }
  }

  function startSlide(run, emit) {
    if (run.slide > 0) return;
    run.slide = 0.78;
    if (emit) emit('slide');
  }

  function activate(run, id, emit) {
    const item = items.find(entry => entry.id === id);
    if (!item || run.outcome) return;
    run.active[id] = item.duration;
    emit('power', item);
  }

  function advance(run, dt, emit) {
    if (run.outcome || dt <= 0) return;
    run.time += dt;
    for (const item of items) run.active[item.id] = Math.max(0, run.active[item.id] - dt);
    run.bump = Math.max(0, run.bump - dt);
    run.immunity = Math.max(0, run.immunity - dt);
    run.landing = Math.max(0,run.landing-dt*5.2);
    run.slide = Math.max(0, run.slide - dt);
    if (run.jumpBuffer > 0 && !run.y && run.slide <= 0.105) {
      run.velocity = 10.1;
      run.jumpBuffer = 0;
      run.slide = 0;
      emit('jump');
    }
    run.jumpBuffer = Math.max(0, run.jumpBuffer - dt);
    if (run.y || run.velocity > 0) {
      run.velocity -= (run.velocity > 0 ? 23 : 27) * dt;
      run.y += run.velocity * dt;
      if (run.y <= 0) {
        run.landing = clamp(-run.velocity/12,0,1);
        run.y = 0;
        run.velocity = 0;
        emit('land');
        if (run.slideOnLand) {
          run.slideOnLand = false;
          startSlide(run,emit);
        }
      }
    }
    run.slideBlend += ((run.slide > 0 || run.slideOnLand ? 1 : 0)-run.slideBlend)*(1-Math.exp(-dt*21));

    const difference = run.lane * LANE - run.x;
    const sideStep = difference*(1-Math.exp(-18.5*dt));
    run.x += sideStep;
    run.lateralSpeed += (sideStep/dt-run.lateralSpeed)*(1-Math.exp(-16*dt));
    run.tilt += (clamp(-run.lateralSpeed*.019,-.33,.33)-run.tilt)*(1-Math.exp(-18*dt));
    run.speed = Math.min(run.difficulty.max, run.difficulty.speed + run.distance * 0.018);
    run.stride += dt*(9.8+run.speed*.235);
    const traveled = Math.min(run.speed * dt, run.route.length - run.distance);
    run.distance += traveled;
    const multiplier = (run.active.double > 0 ? 2 : 1) * run.difficulty.factor;
    run.scoreExact += traveled * 2 * multiplier;

    while (run.index < run.objects.length && run.objects[run.index].at < run.distance - 3) run.index++;
    for (let i = run.index; i < run.objects.length; i++) {
      const object = run.objects[i];
      const ahead = object.at - run.distance;
      if (ahead > 4.2) break;
      if (object.cleared) continue;
      const lateral = Math.abs(run.x - object.lane * LANE);
      if (object.type === 'coin') {
        const attracting = run.active.magnet > 0;
        const heightMatch = object.height ? Math.abs(run.y+.78-object.height) < .84 : run.y < 1.22;
        if ((attracting && ahead < 4.2) || (lateral < 0.85 && heightMatch && Math.abs(ahead) < 0.85)) {
          object.cleared = true;
          run.coins++;
          run.coinPoints += run.active.double > 0 ? 10 : 5;
          run.scoreExact += 25 * multiplier;
          emit('coin', object);
        }
        continue;
      }
      if (object.type === 'item') {
        if (lateral < 0.9 && Math.abs(ahead) < 1.05) {
          object.cleared = true;
          activate(run, object.item, emit);
        }
        continue;
      }
      if (object.type === 'spring') {
        if (lateral < .85 && Math.abs(ahead) < .85 && run.y < .12 && run.velocity <= 0) {
          object.cleared = true;
          run.velocity = 12.35;
          run.slide = 0;
          run.jumpBuffer = 0;
          run.landing = 0;
          emit('spring',object);
        }
        continue;
      }
      if (lateral > 0.94 || Math.abs(ahead) > 0.78) continue;
      if (object.type === 'barrier' && run.y > 0.68) continue;
      if (object.type === 'gantry' && run.slide > 0 && run.y < 0.22) continue;
      if (run.immunity > 0) {
        object.cleared = true;
        continue;
      }
      run.bump = 0.36;
      if (run.active.shield > 0) {
        object.cleared = true;
        run.active.shield = 0;
        run.immunity = 0.95;
        emit('block', object);
      } else {
        run.outcome = 'crash';
        emit('crash', object);
        break;
      }
    }
    run.score = Math.floor(run.scoreExact);
    if (!run.outcome && run.distance >= run.route.length) {
      run.outcome = 'clear';
      emit('finish');
    }
  }

  function settle(profile, run) {
    if (!run.outcome || run.settled) return null;
    run.settled = true;
    const clear = run.outcome === 'clear';
    const finish = clear ? Math.round(125 * run.difficulty.factor) : 0;
    const distance = Math.floor(run.distance / 12);
    const earned = finish + distance + run.coinPoints;
    const record = profile.records[run.route.id][run.difficulty.id];
    const newBest = run.score > record.score;
    record.score = Math.max(run.score, record.score);
    record.distance = Math.max(Math.floor(run.distance), record.distance);
    if (clear) record.clears = count(record.clears + 1);
    profile.points = count(profile.points + earned);
    return { earned, distance, finish, newBest };
  }

  return { routes, difficulties, items, LANE, STORAGE_KEY, clamp, pick, loadProfile, randomize, createRun, control, activate, advance, settle };
});
