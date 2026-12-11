(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GaleCourier = factory();
})(globalThis, function () {
  'use strict';

  const TAU = Math.PI*2;
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const outfits = {
    default:{jacket:0xe87940, trim:0xf4a363, pants:0x314d56, cuff:0x63818a, pack:0xd8b070, seam:0x853b32},
    graybay:{jacket:0x687a55, trim:0x96966b, pants:0x34463c, cuff:0x858d77, pack:0xc1a777, seam:0x3e5142},
    garden:{jacket:0x428e86, trim:0x80cbb5, pants:0x42446c, cuff:0x6d6b9c, pack:0xecb773, seam:0x336b69},
  };

  function limb(m,x,ay,az,by,bz,radius,depth,color) {
    const dy = by-ay, dz = bz-az;
    m.ellipsoid(x,(ay+by)*.5,(az+bz)*.5,radius,Math.hypot(dy,dz)*.5+radius*.30,depth,
      color,Math.atan2(-dz,-dy));
  }

  function knee(hip,ankleY,ankleZ) {
    const upper = .47, lower = .45;
    const dy = ankleY-hip;
    const distance = Math.max(.075,Math.hypot(dy,ankleZ));
    const reach = Math.min(distance,upper+lower-.005);
    const along = (upper*upper-lower*lower+reach*reach)/(2*reach);
    const bend = Math.sqrt(Math.max(0,upper*upper-along*along));
    return [
      hip+(dy*along-ankleZ*bend)/distance,
      (ankleZ*along+dy*bend)/distance,
    ];
  }

  function drawCourier(m,run,time,idle) {
    const slide = idle ? 0 : run.slideBlend;
    const air = idle ? 0 : clamp(run.y*2.8 + Math.max(0,run.velocity)*.03,0,1);
    const dead = run.outcome === 'crash';
    const won = run.outcome === 'clear';
    const landing = run.landing*(1-slide)*(1-air);
    const stride = run.stride;
    const breathing = Math.sin(time*2.65);
    const bob = idle ? breathing*.011 : (.018+Math.cos(stride*2)*.028)*(1-air);
    const fall = dead ? 1 - clamp(run.bump/.34,0,1) : 0;
    const baseHip = mix((idle ? .972 : .934)+bob-landing*.13,.43,slide);
    const hip = mix(baseHip,.47,fall);
    const stance = run.route.id;
    const colors = outfits[stance] || outfits.default;
    const { jacket,trim,pants,cuff,pack,seam } = colors;
    const boot = 0x26363c, cream = 0xf7ebd5, skin = 0xb87b57, hair = 0x49352d;
    const yaw = idle ? .43 : clamp(run.lateralSpeed*.016,-.32,.32);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);

    const shadowSize = .43-Math.min(run.y,3.4)*.044;
    const shadow = stance === 'garden' ? 0xad806f : 0x34484d;
    m.frustum(run.x,.011,.11,shadowSize,shadowSize,.004,shadow,12,0,1.24);

    m.transform = ([x,y,z]) => [run.x+x*cy+z*sy,run.y+y,z*cy-x*sy];
    m.ellipsoid(0,hip+.019,.008,.223,.137,.143,pants);
    for (const side of [-1,1]) {
      const phase = ((stride/TAU+(side>0 ? .5 : 0))%1+1)%1;
      const contact = phase < .54;
      const swing = clamp((phase-.54)/.46,0,1);
      const runningZ = contact ? mix(-.32,.37,phase/.54) : mix(.37,-.32,swing*swing*(3-2*swing));
      const runningY = .112+(contact ? 0 : Math.sin(swing*Math.PI)*.255);
      const tuckedY = side<0 ? .39 : .29;
      const tuckedZ = (side<0 ? -.29 : .26)+clamp(-run.velocity*.008,-.07,.10);
      const ankleY = mix(mix(idle ? .112 : runningY,tuckedY,air),side<0 ? .134 : .19,slide);
      const ankleZ = mix(mix(idle ? side*.075 : runningZ,tuckedZ,air),side<0 ? -.52 : -.31,slide);
      const x = side*mix(.137,.175,slide);
      const [ky,kz] = knee(hip,ankleY,ankleZ);
      limb(m,x,hip,0,ky,kz,.109,.112,pants);
      m.ellipsoid(x,ky,kz-.023,.086,.091,.075,cuff);
      limb(m,x,ky,kz,ankleY,ankleZ,.076,.082,boot);
      const footPitch = .34*air+(idle || contact ? 0 : -.23*Math.sin(swing*Math.PI));
      m.ellipsoid(x,ankleY-.030,ankleZ-.075,.094,.072,.175,trim,footPitch);
      m.ellipsoid(x,ankleY-.070,ankleZ-.071,.097,.044,.174,cream,footPitch);
    }

    const roll = fall*.64+run.tilt+(idle ? breathing*.017 : Math.sin(stride)*.034*(1-slide));
    const pitch = mix(idle ? .026 : .16+landing*.17-air*.13,-.61,slide)-fall*.47;
    const rotCos = Math.cos(roll), rotSin = Math.sin(roll);
    const pitchSin = Math.sin(pitch), pitchCos = Math.cos(pitch);
    const compressed = 1-slide*.36-landing*.07-fall*.12;
    m.transform = ([x,y,z]) => {
      const h = y*compressed;
      const v = h*pitchCos+z*pitchSin;
      const px = x*rotCos-v*rotSin;
      const pz = z*pitchCos-h*pitchSin;
      return [run.x+px*cy+pz*sy,run.y+hip+x*rotSin+v*rotCos,pz*cy-px*sy];
    };

    m.ellipsoid(0,.245,.007,.246,.272,.151,jacket);
    m.ellipsoid(0,.442,-.024,.279,.171,.156,trim);
    m.ellipsoid(0,.105,.021,.215,.081,.147,seam);
    m.ellipsoid(0,.591,-.016,.113,.096,.109,cream);
    m.ellipsoid(0,.760,-.033,.164,.199,.153,skin);
    m.ellipsoid(0,.828,.002,.173,.142,.148,hair);
    m.ellipsoid(0,.877,-.01,.178,.106,.157,trim);
    m.ellipsoid(.01,.842,-.119,.149,.027,.110,seam,.07);
    for (const s of [-1,1]) {
      m.ellipsoid(s*.154,.748,-.033,.036,.054,.041,skin);
      m.ellipsoid(s*.156,.799,.017,.038,.041,.067,boot);
      m.box(s*.184,.791,.04,.043,.032,.065,pack);
      m.box(s*.158,.286,.145,.054,.365,.050,boot,0,-.13);
    }
    m.ellipsoid(0,.31,.178,.191,.218,.113,seam);
    m.ellipsoid(0,.327,.258,.177,.190,.072,pack);
    m.ellipsoid(0,.286,.304,.133,.077,.043,0xd39b59);
    m.box(0,.383,.316,.218,.035,.026,cream);
    m.gem(0,.325,.343,.047,.053,.019,cream,0,2);
    if (stance === 'graybay') {
      m.box(.178,.321,.25,.083,.244,.087,boot);
      m.box(.178,.471,.25,.019,.156,.020,boot,0,.12);
      m.box(.179,.369,.304,.045,.045,.023,0xb2f6d4,0,0,2);
    }

    for (const s of [-1,1]) {
      const shoulderY = .442, shoulderZ = -.015;
      const cadence = Math.sin(stride)*s;
      const armForward = idle ? s*.10 : cadence*.72;
      const normal = mix(armForward,s*.54+.16,air);
      const shoulderAngle = won ? 2.44 : mix(mix(normal,-.65,slide),s*.98,fall);
      const elbowY = shoulderY-.247*Math.cos(shoulderAngle);
      const elbowZ = shoulderZ-.247*Math.sin(shoulderAngle);
      const forearm = shoulderAngle+mix(idle ? .39 : 1.08,.40,slide);
      const handY = elbowY-.221*Math.cos(forearm);
      const handZ = elbowZ-.221*Math.sin(forearm);
      const x = s*(.288+slide*.04+fall*.075);
      m.ellipsoid(x,shoulderY,shoulderZ,.100,.111,.103,trim);
      limb(m,x,shoulderY,shoulderZ,elbowY,elbowZ,.076,.082,jacket);
      limb(m,x,elbowY,elbowZ,handY,handZ,.061,.070,jacket);
      m.ellipsoid(x,handY,handZ,.066,.080,.068,boot,forearm);
    }

    const ripple = Math.sin(time*9)*.056+run.tilt*.26;
    const trail = idle ? .27 : .47 + run.speed*.009;
    const a = [-.048,.594,.105], b = [.049,.576,.113];
    const c = [-.043+ripple,.517,.17+trail*.58], d = [-.144+ripple,.541,.15+trail*.58];
    m.quad(a,b,c,d,cream,2);
    m.quad(d,c,[-.146+ripple,.502,.14+trail],[-.198+ripple,.524,.13+trail],pack,2);
    m.transform = null;
  }

  return { drawCourier };
});
