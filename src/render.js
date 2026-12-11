(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GaleRender = factory();
})(globalThis, function () {
  'use strict';

  const TAU = 2 * Math.PI;
  const rgb = hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = a => {
    const length = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / length, a[1] / length, a[2] / length];
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const diffuse = n => .68 + .37*Math.max(0,dot(n,[-.38,.82,.43])) + Math.max(0,n[2])*.045;
  const roundRings = Array.from({length:6},(_,ring) => {
    const pitch = (ring/5-.5)*Math.PI;
    return Array.from({length:10},(_,side) => {
      const yaw = side/10*TAU;
      return [Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)];
    });
  });

  class Mesh {
    constructor() {
      this.vertices = [];
      this.buffer = null;
      this.size = 0;
      this.transform = null;
    }

    triangle(a, b, c, color, material = 0) {
      if (this.transform) {
        a = this.transform(a);
        b = this.transform(b);
        c = this.transform(c);
      }
      const n = unit(cross(sub(b, a), sub(c, a)));
      const light = material ? 1 : diffuse(n);
      const [r, g, blue] = rgb(color);
      for (const p of [a, b, c]) this.vertices.push(p[0], p[1], p[2], r * light, g * light, blue * light, material);
    }

    quad(a, b, c, d, color, material) {
      this.triangle(a, b, c, color, material);
      this.triangle(a, c, d, color, material);
    }

    box(x, y, z, w, h, l, color, angle = 0, pitch = 0, material = 0) {
      const co = Math.cos(angle), si = Math.sin(angle), cp = Math.cos(pitch), sp = Math.sin(pitch);
      function point(i, j, k) {
        const yy = j * h * cp - k * l * sp;
        const zz = j * h * sp + k * l * cp;
        return [x + i * w * co + zz * si, y + yy, z + zz * co - i * w * si];
      }
      const a = point(-0.5, -0.5, 0.5), b = point(0.5, -0.5, 0.5);
      const c = point(0.5, 0.5, 0.5), d = point(-0.5, 0.5, 0.5);
      const e = point(-0.5, -0.5, -0.5), f = point(0.5, -0.5, -0.5);
      const g = point(0.5, 0.5, -0.5), h0 = point(-0.5, 0.5, -0.5);
      this.quad(a, b, c, d, color, material);
      this.quad(b, f, g, c, color, material);
      this.quad(f, e, h0, g, color, material);
      this.quad(e, a, d, h0, color, material);
      this.quad(d, c, g, h0, color, material);
      this.quad(e, f, b, a, color, material);
    }

    frustum(x, y, z, radius, top, height, color, sides = 7, angle = 0, stretch = 1, lean = 0, material = 0) {
      for (let i = 0; i < sides; i++) {
        const a = angle + i / sides * TAU, b = angle + (i + 1) / sides * TAU;
        const ax = Math.cos(a), az = Math.sin(a), bx = Math.cos(b), bz = Math.sin(b);
        const p = [x + ax * radius, y, z + az * radius * stretch];
        const q = [x + bx * radius, y, z + bz * radius * stretch];
        const s = [x + lean + ax * top, y + height, z + az * top * stretch];
        const t = [x + lean + bx * top, y + height, z + bz * top * stretch];
        if (top) {
          this.quad(q, p, s, t, color, material);
          this.triangle(s, [x + lean, y + height, z], t, color, material);
        } else {
          this.triangle(q, p, s, color, material);
        }
      }
    }

    gem(x, y, z, width, height, depth, color, angle = 0, material = 0) {
      const co = Math.cos(angle), si = Math.sin(angle);
      const turns = [[width, 0], [0, depth], [-width, 0], [0, -depth]];
      const pts = turns.map(([a, b]) => [x + a * co + b * si, y, z + b * co - a * si]);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.triangle(pts[j], pts[i], [x, y + height, z], color, material);
        this.triangle(pts[i], pts[j], [x, y - height, z], color, material);
      }
    }

    ellipsoid(x, y, z, rx, ry, rz, color, pitch = 0) {
      const sin = Math.sin(pitch), cos = Math.cos(pitch), shade = rgb(color);
      const transform = this.transform;
      const origin = transform ? transform([0,0,0]) : null;
      const rings = roundRings.map(ring => ring.map(([a,b,c]) => {
        const y0 = b*ry, z0 = c*rz;
        const position = [x+a*rx,y+y0*cos-z0*sin,z+y0*sin+z0*cos];
        const normalY = b/ry, normalZ = c/rz;
        let normal = [a/rx,normalY*cos-normalZ*sin,normalY*sin+normalZ*cos];
        if (transform) normal = sub(transform(normal),origin);
        const light = diffuse(unit(normal));
        const p = transform ? transform(position) : position;
        return [...p,shade[0]*light,shade[1]*light,shade[2]*light,0];
      }));
      for (let r=0; r<rings.length-1; r++) {
        const lower = rings[r], upper = rings[r+1];
        for (let i=0; i<lower.length; i++) {
          const j = (i+1)%lower.length;
          if (r>0) this.vertices.push(...lower[j],...lower[i],...upper[i]);
          if (r<rings.length-2) this.vertices.push(...lower[j],...upper[i],...upper[j]);
        }
      }
    }
  }

  function viewProjection(aspect, eye, at, verticalFov) {
    const z = unit(sub(eye, at)), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
    const view = [
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
    ];
    const f = 1 / Math.tan(verticalFov / 2), near = 0.12, far = 430;
    const out = new Float32Array(16);
    for (let i = 0; i < 16; i += 4) {
      out[i] = view[i] * f / aspect;
      out[i + 1] = view[i + 1] * f;
      out[i + 2] = view[i + 2] * (far + near) / (near - far) + view[i + 3] * (2 * far * near) / (near - far);
      out[i + 3] = -view[i + 2];
    }
    return out;
  }

  const sceneVertex = `
    attribute vec3 position;
    attribute vec4 color;
    uniform mat4 camera;
    uniform vec3 offset;
    varying vec3 vWorld;
    varying vec4 vColor;
    varying float vDepth;
    varying float vChunkZ;
    void main() {
      vWorld = position + offset;
      gl_Position = camera * vec4(vWorld, 1.0);
      vDepth = gl_Position.w;
      vColor = color;
      vChunkZ = position.z;
    }
  `;
  const sceneFragment = `
    precision mediump float;
    varying vec3 vWorld;
    varying vec4 vColor;
    varying float vDepth;
    varying float vChunkZ;
    uniform vec3 fogColor;
    uniform float time;
    void main() {
      vec3 col = vColor.rgb;
      if (vColor.a > 0.5 && vColor.a < 1.5) {
        float wave = sin(vWorld.z*1.9 + vWorld.x*0.16 + time*1.4);
        float crossWave = sin(vWorld.x*0.49 - vWorld.z*0.23 + time*0.8);
        float ripples = smoothstep(0.80, 1.0, wave) * smoothstep(-0.18, 0.86, crossWave);
        float reflection = exp(-abs(vWorld.x + 21.0)*0.075);
        col *= 0.88 + 0.09*crossWave + wave*0.055;
        col += ripples * vec3(0.10, 0.22, 0.20) * (0.35 + 0.65*reflection) * (1.0 - smoothstep(35.0, 165.0, vDepth));
      } else if (vColor.a > 2.5) {
        float x = (abs(vWorld.x)-3.71)*0.72;
        float z = (mod(-vChunkZ, 8.0)-4.0)*0.63;
        float glint = exp(-x*x-z*z)*(.80+.20*sin(vChunkZ*13.0));
        col += glint * vec3(0.13, 0.083, 0.039);
      }
      float fog = smoothstep(23.0, 245.0, vDepth) * 0.94;
      gl_FragColor = vec4(mix(col, fogColor, fog), 1.0);
    }
  `;
  const screenVertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position*0.5 + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;
  const skyFragment = `
    precision mediump float;
    varying vec2 uv;
    uniform vec3 horizon;
    uniform vec3 zenith;
    uniform vec3 sunColor;
    uniform float aspect;
    uniform float polar;
    uniform float dock;
    void main() {
      vec2 ray = vec2((uv.x-0.33)*aspect, uv.y-0.70-dock*.038);
      float sunDistance = length(ray);
      vec3 col = mix(horizon, zenith, smoothstep(0.38, 1.05, uv.y));
      float halo = exp(-sunDistance * (7.0+dock*5.0)) * (0.37-dock*.21);
      float radius = 0.072-dock*.037;
      float disk = 1.0-smoothstep(radius, radius+.003, sunDistance);
      col = mix(col, sunColor, (halo + disk*0.78)*(1.0-polar*0.91));
      float band = sin(uv.x*5.0 + 0.9)*0.13 + sin(uv.x*13.0)*0.025;
      float ribbon = exp(-abs(uv.y-0.72-band)*11.0) * smoothstep(-0.8, 0.6, sin(uv.x*7.4+uv.y*3.0));
      col = mix(col, vec3(0.34, 0.90, 0.71), polar*ribbon*0.64);
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 4375.1453);
      gl_FragColor = vec4(col + (grain-0.5)*0.019, 1.0);
    }
  `;
  const overlayFragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D image;
    void main() { gl_FragColor = texture2D(image, vec2(uv.x, 1.0-uv.y)); }
  `;

  function program(gl, vert, frag, attributes, uniforms) {
    function shader(type, source) {
      const obj = gl.createShader(type);
      gl.shaderSource(obj, source);
      gl.compileShader(obj);
      if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(obj));
      return obj;
    }
    const vs = shader(gl.VERTEX_SHADER, vert);
    const fs = shader(gl.FRAGMENT_SHADER, frag);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const locations = { p };
    for (const key of attributes) locations[key] = gl.getAttribLocation(p, key);
    for (const key of uniforms) locations[key] = gl.getUniformLocation(p, key);
    return locations;
  }

  class Renderer {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true });
      if (!gl) throw new Error('WebGL unavailable');
      this.gl = gl;
      this.canvas = canvas;
      this.scene = program(gl, sceneVertex, sceneFragment, ['position', 'color'], ['camera', 'offset', 'fogColor', 'time']);
      this.sky = program(gl, screenVertex, skyFragment, ['position'], ['horizon', 'zenith', 'sunColor', 'aspect', 'polar', 'dock']);
      this.overlay = program(gl, screenVertex, overlayFragment, ['position'], ['image']);
      this.screenBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.screenBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.enabled = [];
      this.needsPixels = false;
    }

    use(p, attributes) {
      const gl = this.gl;
      gl.useProgram(p.p);
      for (const item of this.enabled) {
        if (!attributes.includes(item)) gl.disableVertexAttribArray(item);
      }
      for (const item of attributes) {
        if (!this.enabled.includes(item)) gl.enableVertexAttribArray(item);
      }
      this.enabled = attributes;
    }

    screen(p) {
      const gl = this.gl;
      this.use(p, [p.position]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.screenBuffer);
      gl.vertexAttribPointer(p.position, 2, gl.FLOAT, false, 0, 0);
    }

    begin(theme, time, eye, at, fov) {
      const gl = this.gl;
      const width = gl.drawingBufferWidth || this.canvas.width, height = gl.drawingBufferHeight || this.canvas.height;
      const aspect = width / height;
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const sky = this.sky;
      this.screen(sky);
      gl.uniform3fv(sky.horizon, rgb(theme.fog));
      gl.uniform3fv(sky.zenith, rgb(theme.sky));
      gl.uniform3fv(sky.sunColor, rgb(theme.sun));
      gl.uniform1f(sky.aspect, aspect);
      gl.uniform1f(sky.polar, theme.polar ? 1 : 0);
      gl.uniform1f(sky.dock, theme.dock ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const scene = this.scene;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      this.use(scene, [scene.position, scene.color]);
      gl.uniformMatrix4fv(scene.camera, false, viewProjection(aspect, eye, at, fov));
      gl.uniform3fv(scene.fogColor, rgb(theme.fog));
      gl.uniform1f(scene.time, time);
    }

    mesh(mesh, x = 0, y = 0, z = 0, dynamic = false) {
      const gl = this.gl, p = this.scene;
      if (!mesh.buffer) mesh.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      if (mesh.vertices.length) {
        mesh.size = mesh.vertices.length / 7;
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.vertices), dynamic ? gl.STREAM_DRAW : gl.STATIC_DRAW);
        mesh.vertices.length = 0;
      } else if (dynamic) mesh.size = 0;
      if (!mesh.size) return;
      gl.vertexAttribPointer(p.position, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(p.color, 4, gl.FLOAT, false, 28, 12);
      gl.uniform3f(p.offset, x, y, z);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.size);
    }

    drawUI(context, layer, dirty) {
      const gl = this.gl, p = this.overlay;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      if (dirty && !this.needsPixels) {
        try {
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer);
          this.needsPixels = gl.getError() !== gl.NO_ERROR;
        } catch (_) {
          this.needsPixels = true;
        }
      }
      if (dirty && this.needsPixels) {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const pixels = context.getImageData(0, 0, layer.width, layer.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixels.width, pixels.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels.data.buffer));
      }
      gl.blendFunc(this.needsPixels ? gl.SRC_ALPHA : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.screen(p);
      gl.uniform1i(p.image, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  return { Mesh, Renderer, TAU };
});
