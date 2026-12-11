const assert = require('node:assert/strict');
const test = require('node:test');
const game = require('../src/runner');

const step = 1 / 120;
const quiet = () => {};
const make = () => game.createRun(game.routes[0],game.difficulties[1],8);

function until(run, condition, emit = quiet) {
  for (let i = 0; i < 20000; i++) {
    if (condition(run) || run.outcome) return;
    game.advance(run,step,emit);
  }
  assert.fail('Simulation did not reach its target');
}

test('jump, slide, and lane changes can each avoid their corresponding obstruction', () => {
  const cases = [
    ['barrier','jump',4.6],
    ['gantry','slide',4.5],
    ['freight','right',6],
  ];
  for (const [type,action,lead] of cases) {
    const run = make();
    run.objects = [{type,lane:0,at:25}];
    const events = [];
    until(run,state => state.distance >= 25-lead);
    game.control(run,action);
    until(run,state => state.distance >= 27,type => events.push(type));
    assert.equal(run.outcome,'');
    if (action === 'jump') assert.ok(events.includes('jump'));
    else if (action === 'right') assert.ok(run.x > 2);
    else assert.ok(run.slide > 0);
  }
});

test('shield absorbs exactly one collision and cannot save against a later one', () => {
  const run = make();
  game.activate(run,'shield',quiet);
  run.objects = [{type:'freight',lane:0,at:15},{type:'freight',lane:0,at:40}];
  const events = [];
  until(run,state => state.distance >= 45,type => events.push(type));
  assert.deepEqual(events,['block','crash']);
  assert.equal(run.active.shield,0);
  assert.equal(run.outcome,'crash');
});

test('jump buffers before touchdown and an airborne slide begins on landing', () => {
  const run = make();
  run.objects = [];
  const events = [];
  const emit = name => events.push(name);
  game.control(run,'jump');
  until(run,state => state.velocity < -7 && state.y < .62,emit);
  game.control(run,'jump');
  until(run,() => events.filter(name => name === 'jump').length === 2,emit);
  until(run,state => state.y > .8,emit);
  game.control(run,'slide',emit);
  assert.equal(run.slide,0);
  assert.equal(run.slideOnLand,true);
  assert.ok(run.velocity < -12);
  until(run,state => state.slide > 0,emit);
  assert.deepEqual(events,['jump','land','jump','land','slide']);
  assert.equal(run.y,0);
  assert.equal(run.slideOnLand,false);
});

test('Garden spring pads launch once and reach the raised trail on every difficulty', () => {
  const route = game.routes.find(entry => entry.id === 'garden');
  for (const difficulty of game.difficulties) {
    const run = game.createRun(route,difficulty,8);
    const events = [];
    game.control(run,'left');
    until(run,state => state.distance >= 63,(type,object) => {
      if (type === 'spring' || object?.height) events.push(type);
    });
    assert.equal(run.outcome,'');
    assert.equal(events.filter(name => name === 'spring').length,1);
    assert.ok(events.filter(name => name === 'coin').length >= 2,difficulty.id);
  }
});

test('magnet and double points combine across lanes and expire', () => {
  const run = make();
  run.objects = [
    {type:'coin',lane:-1,at:10},
    {type:'coin',lane:1,at:12},
  ];
  game.activate(run,'magnet',quiet);
  game.activate(run,'double',quiet);
  until(run,state => state.distance >= 14);
  assert.equal(run.coins,2);
  assert.equal(run.coinPoints,20);
  assert.ok(run.score >= 125);
  until(run,state => state.time >= 12.1);
  assert.equal(run.active.magnet,0);
  assert.equal(run.active.double,0);
});

test('all difficulty and route combinations are beatable by following open lanes', () => {
  for (const route of game.routes) {
    for (const difficulty of game.difficulties) {
      for (const seed of [1,8,551]) {
        const run = game.createRun(route,difficulty,seed);
        const hazards = run.objects.filter(({type}) => ['barrier','freight','gantry'].includes(type));
        while (!run.outcome) {
          const ahead = hazards.find(({at}) => at > run.distance+1 && at-run.distance < 11.5);
          if (ahead) {
            const row = hazards.filter(({at}) => at === ahead.at);
            if (row.some(({lane}) => lane === run.lane)) {
              const free = [-1,0,1].filter(lane => row.every(hazard => hazard.lane !== lane))
                .sort((a,b) => Math.abs(a-run.lane)-Math.abs(b-run.lane))[0];
              while (run.lane !== free) game.control(run,free > run.lane ? 'right' : 'left');
            }
          }
          game.advance(run,step,quiet);
        }
        assert.equal(run.outcome,'clear',route.id+' '+difficulty.id+' '+seed);
        assert.equal(run.distance,route.length);
      }
    }
  }
});

test('settlement pays once, records a completed route, and survives a reload', () => {
  const profile = game.loadProfile(() => '');
  const run = make();
  Object.assign(run,{outcome:'clear',distance:640,score:1500,coinPoints:25});
  const reward = game.settle(profile,run);
  assert.deepEqual(reward,{earned:234,distance:53,finish:156,newBest:true});
  assert.equal(game.settle(profile,run),null);
  assert.equal(profile.points,414);
  assert.deepEqual(game.loadProfile(() => JSON.stringify(profile)),profile);
  assert.deepEqual(profile.records.harbor.normal,{score:1500,distance:640,clears:1});
});

test('invalid local data falls back to defaults or bounded values', () => {
  assert.equal(game.loadProfile(() => 'damaged').points,180);
  const profile = game.loadProfile(() => ({
    version:1,points:-20,route:'missing',difficulty:'missing',inventory:{shield:150,magnet:-3},
  }));
  assert.equal(profile.points,0);
  assert.equal(profile.route,'harbor');
  assert.equal(profile.difficulty,'normal');
  assert.deepEqual(profile.inventory,{shield:99,magnet:0,double:0});
});

test('existing saves gain empty new route records and retain their progress', () => {
  const save = game.loadProfile(() => '');
  save.route = 'polar';
  save.records.polar.hard = {score:2400,distance:860,clears:0};
  delete save.records.graybay;
  delete save.records.garden;
  const restored = game.loadProfile(() => JSON.stringify(save));
  assert.equal(restored.route,'polar');
  assert.equal(restored.points,save.points);
  assert.deepEqual(restored.records.polar.hard,save.records.polar.hard);
  assert.deepEqual(restored.records.graybay.hard,{score:0,distance:0,clears:0});
  assert.deepEqual(restored.records.garden.hard,{score:0,distance:0,clears:0});
});
