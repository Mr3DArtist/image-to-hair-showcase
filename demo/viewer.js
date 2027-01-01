// Live demo: real hairstyles from Image to Hair with their real hair rigs and the addon's own physics (springs.js), drawn with WebGL 2. No library.
// Dragging moves the hair like G in Blender, that is what makes it swing. Turning the view does not. At rest nothing is calculated or drawn.
import { SpringMotion, inverse } from './springs.js?v=b6c60b35';
const LOOKS = [['buns', 'Twin buns', 0], ['wavy', 'Wavy', 1], ['soft', 'Soft', 6], ['short', 'Short', 2], ['bows', 'Bows', 3], ['long', 'Long', 4], ['wings', 'Winged', 5]];
/* name, color of the page, color of the hair (linear, as in the turning clips) */
const DYES = [['Pink', '#ff93c2', [.72, .22, .42]], ['Blue', '#58b0ff', [.012, .19, .62]], ['Gold', '#ffcb52', [.8, .52, .1]], ['Violet', '#c79bff', [.62, .26, .62]], ['Copper', '#ff8d61', [.42, .1, .05]], ['Indigo', '#8fa2ff', [.1, .16, .72]], ['No color, as it comes', '#dfe5f3', [.4, .4, .4]]];
const SKIN = `in vec3 p; in uvec2 b; in float w; uniform highp sampler2D bones; uniform mat3 view; uniform vec3 at;
mat4x3 bone(uint i){ int y = int(i); return transpose(mat3x4(texelFetch(bones, ivec2(0, y), 0), texelFetch(bones, ivec2(1, y), 0), texelFetch(bones, ivec2(2, y), 0))); }
mat4x3 skin(){ return bone(b.x)*w + bone(b.y)*(1. - w); }`;
const VS = `#version 300 es
precision highp float; ${SKIN} in vec3 n; in vec2 ao; uniform float aspect, zoom; uniform vec2 off; uniform mat4 sun; flat out vec3 N; out vec3 P, L; out vec2 A;
void main(){ mat4x3 m = skin(); vec3 q = view*(m*vec4(p*1.02396875, 1.) + at); N = view*(mat3(m)*n); P = q; A = ao; vec4 l = sun*vec4(q + normalize(N)*.004, 1.); L = l.xyz*.5 + .5;
  float z = 4. - q.z; gl_Position = vec4((q.x + off.x)*zoom/aspect, (q.y + off.y)*zoom, ((z - 1.6)/4.8*2. - 1.)*z, z); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; flat in vec3 N; in vec3 P, L; in vec2 A; uniform vec3 dye; uniform sampler2DShadow dark; uniform float part, taps; out vec4 o;
vec3 sunlight(vec3 l, vec3 c, float s, vec3 n, vec3 v){ float d = max(dot(n, l), 0.); if (d <= 0.) return vec3(0.); vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.), nv = max(dot(n, v), .05), a = .03112, t = nh*nh*(a - 1.) + 1., g = .25/(mix(nv, 1., .25)*mix(d, 1., .25)), f = .04 + .96*pow(1. - max(dot(h, v), 0.), 5.); return (dye + vec3(a/(t*t)*g*f))*c*(d*s*.3183); }
void main(){
  vec3 v = normalize(vec3(0., 0., 4.) - P), n = normalize(N); float ao = A.x; if (dot(n, v) < 0.) { n = -n; ao = A.y; } ao = pow(ao, 1.25);
  float s = 0.; if (taps > .5) { for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) s += texture(dark, vec3((L.xy + vec2(x, y)*.00085)*part, L.z - .0016)); s /= 9.; } else s = texture(dark, vec3(L.xy*part, L.z - .003));
  vec3 c = sunlight(vec3(.439, .643, .627), vec3(3.5), s*mix(.45, 1., ao), n, v) + sunlight(vec3(-.557, .5, -.663), vec3(1.1, 1.76, 2.2), ao, n, v) + sunlight(vec3(-.74, .259, .621), vec3(.95, 1.1, 1.25), ao, n, v) + sunlight(vec3(0., .1, .995), vec3(.5, .56, .62), ao, n, v) + dye*vec3(.05, .06, .09)*ao;
  c = clamp(c, 0., 1.); o = vec4(mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)), 1.); }`;
const SVS = `#version 300 es
precision highp float; ${SKIN} uniform mat4 sun; void main(){ gl_Position = sun*vec4(view*(skin()*vec4(p*1.02396875, 1.) + at), 1.); }`;
/* the lines have a shader of their own: together with flat shading some browsers draw them as triangles */
const LVS = `#version 300 es
precision highp float; ${SKIN} uniform float aspect, zoom; uniform vec2 off; void main(){ vec3 q = view*(skin()*vec4(p*1.02396875, 1.) + at); float z = 4. - q.z; gl_Position = vec4((q.x + off.x)*zoom/aspect, (q.y + off.y)*zoom, ((z - 1.6)/4.8*2. - 1.)*z - .006, z); }`;
const LFS = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(0., 0., 0., .7); }`;
const SFS = `#version 300 es
void main(){}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), base = new URL('./', import.meta.url), files = {"buns":"buns.bin?v=4d93970f","wavy":"wavy.bin?v=210bcebb","soft":"soft.bin?v=20b1edc9","short":"short.bin?v=973cd8c5","bows":"bows.bin?v=7835d654","long":"long.bin?v=7ac4006d","wings":"wings.bin?v=608e53f5"}, thumbs = {"buns":"buns.webp?v=1a904efc","wavy":"wavy.webp?v=59f2d880","soft":"soft.webp?v=9b9b9a3d","short":"short.webp?v=7db94d38","bows":"bows.webp?v=c6254c08","long":"long.webp?v=820fc3dc","wings":"wings.webp?v=7523f3ea"}, SH = 1536;

/* quality: size of the picture, of the shadow, soft shadow edges. It steps down by itself when the pictures come too slowly; at rest the best one is drawn */
const Q = [[2, 1536, 1], [1.25, 1024, 1], [1, 1024, 0], [.7, 640, 0], [.5, 512, 0]];
export async function start(host, { calm, lite, look: first, paint = () => {}, light = () => {} }) {
  host.innerHTML = `<canvas class="stage" tabindex="0" role="img" aria-label="A generated hairstyle in 3D. Drag it or use the arrow keys to move it, the strands follow."></canvas><div class="tip">Grab the hair and move it</div>
  <div class="looks" role="group" aria-label="Hairstyle">${LOOKS.map(l => `<button type="button" title="${l[1]}" aria-label="${l[1]}"><img src="${new URL(thumbs[l[0]], base)}" alt="" width="68" height="68"></button>`).join('')}</div>
  <div class="side" role="group" aria-label="Color">${DYES.map(d => `<button type="button" class="dye" style="--c:${d[1]}" title="${d[0]}" aria-label="${d[0]}"></button>`).join('')}</div>
  <div class="ctl">${[['Strength', 1, 1], ['Stiffness', 2, .69], ['Damping', 1, .33]].map(c => `<label><span>${c[0]}<output>${c[2].toFixed(2)}</output></span><input type="range" min="0" max="${c[1]}" step="0.01" value="${c[2]}"></label>`).join('')}
  <div class="acts"><span class="seg" role="group" aria-label="What dragging does"><button type="button" class="mv" aria-pressed="true">Move hair</button><button type="button" class="tn" aria-pressed="false">Turn view</button></span><button type="button" class="swing">Shake it</button><button type="button" class="quad" aria-pressed="false">Show quads</button></div></div>`;
  const cv = host.querySelector('canvas'); let cpu = false; try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'); cpu = /swiftshader|basic render|llvmpipe|software/i.test(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {}
  const gl = cv.getContext('webgl2', { antialias: !cpu, alpha: true }); if (!gl) throw new Error('no WebGL2');
  const prog = (v, f) => { const q = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(q, x); } ['p', 'b', 'w', 'ao', 'n'].forEach((a, i) => gl.bindAttribLocation(q, i, a)); gl.linkProgram(q); if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q)); const u = {}; for (let i = 0, n = gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(q, i).name; u[k] = gl.getUniformLocation(q, k); } return { q, u }; };
  const main = prog(VS, FS), shade = prog(SVS, SFS), wire = prog(LVS, LFS); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const dt = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const meshes = {};
  async function mesh(k) {
    if (meshes[k]) return meshes[k]; const r = await fetch(new URL(files[k], base)); if (!r.ok) throw new Error('mesh ' + r.status); const B = await r.arrayBuffer(), jl = new Uint32Array(B, 0, 1)[0], J = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, jl))), nv = J.v, nf = J.f; let o = 4 + jl;
    const pos = new Int16Array(B, o, nv * 3); o += nv * 6; const bi = new Uint8Array(B, o, nv * 2); o += nv * 2; const bw = new Uint8Array(B, o, nv); o += nv; const ao = new Uint8Array(B, o, nv * 2); o += nv * 2; o += (4 - o % 4) % 4; const Q = new Uint16Array(B, o, nf * 4);
    /* every face gets its own corners: flat shading, as in Blender */
    const data = new ArrayBuffer(nf * 4 * 16), i16 = new Int16Array(data), u8 = new Uint8Array(data), i8 = new Int8Array(data), tri = new Uint32Array(nf * 6); let t = 0;
    for (let f = 0; f < nf; f++) {
      const v = [Q[f * 4], Q[f * 4 + 1], Q[f * 4 + 2], Q[f * 4 + 3]], g = (a, c) => pos[v[a] * 3 + c], d1 = [0, 1, 2].map(c => g(2, c) - g(0, c)), d2 = [0, 1, 2].map(c => g(3, c) - g(1, c)), n = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]], l = Math.hypot(...n) || 1, z = f * 4;
      for (let c = 0; c < 4; c++) { const s = v[c], y = (z + c) * 16; i16[y / 2] = pos[s * 3]; i16[y / 2 + 1] = pos[s * 3 + 1]; i16[y / 2 + 2] = pos[s * 3 + 2]; u8[y + 6] = bi[s * 2]; u8[y + 7] = bi[s * 2 + 1]; u8[y + 8] = bw[s]; u8[y + 9] = ao[s * 2]; u8[y + 10] = ao[s * 2 + 1]; for (let a = 0; a < 3; a++) i8[y + 11 + a] = Math.round(n[a] / l * 127); }
      tri[t++] = z; tri[t++] = z + 1; tri[t++] = z + 2; if (v[2] !== v[3]) { tri[t++] = z; tri[t++] = z + 2; tri[t++] = z + 3; }
    }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 16, 0); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 16, 6); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 16, 8); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 16, 9); gl.vertexAttribPointer(4, 3, gl.BYTE, true, 16, 11); for (let a = 0; a < 5; a++) gl.enableVertexAttribArray(a);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri.subarray(0, t), gl.STATIC_DRAW); gl.bindVertexArray(null);
    const nb = J.bones.length, bt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, bt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 3, nb); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return meshes[k] = { vao, ib, lb: null, Q, nf, bt, nb, tris: t, lines: 0, bones: J.bones, inv: J.bones.map(b => inverse(b[4])), skin: new Float32Array(nb * 12) };
  }

  /* the edges are only needed for "Show quads" */
  function edges(m) { if (m.lb) return; const ed = new Uint32Array(m.nf * 8), had = new Set(), Q = m.Q; let e = 0; for (let z = 0; z < m.nf * 4; z += 4) for (let c = 0; c < 4; c++) { const d = (c + 1) % 4, a = Q[z + c], q = Q[z + d]; if (a === q) continue; const id = a < q ? a * 65536 + q : q * 65536 + a; if (!had.has(id)) { had.add(id); ed[e++] = z + c; ed[e++] = z + d; } } m.lb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.lb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ed.subarray(0, e), gl.STATIC_DRAW); m.lines = e; }

  const S = { q: cpu ? 3 : lite ? 2 : 0, m: null, mo: null, was: null, at: [0, 0, 0], goal: null, yaw: -.35, pitch: .06, vy: 0, vp: 0, hold: '', turn: false, quads: false, dye: DYES[0][2].slice(), to: DYES[0][2], o: { strength: 1, stiffness: .69, damping: .33 }, shake: 0, left: 0 };
  let raf = 0, was = 0, W = 0, H = 0, on = true, slow = 16, n = 0;
  const view = () => { const a = Math.sin(S.yaw), b = Math.cos(S.yaw), c = Math.sin(S.pitch), d = Math.cos(S.pitch); return [[b, -a, 0], [c * a, c * b, d], [-d * a, -d * b, c]]; };   // rows: right, up, to the eye
  const sun = (() => { const z = [.439, .643, .627], x = [.627, 0, -.439].map(v => v / Math.hypot(.627, .439)), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return c => { const r = .92, q = a => a[0] * c[0] + a[1] * c[1] + a[2] * c[2]; return new Float32Array([x[0] / r, y[0] / r, -z[0] / 1.4, 0, x[1] / r, y[1] / r, -z[1] / 1.4, 0, x[2] / r, y[2] / r, -z[2] / 1.4, 0, -q(x) / r, -q(y) / r, q(z) / 1.4, 1]); }; })();
  const room = () => { const z = W < 560 ? 3.35 : 4.35; return { z, w: 4 * W / H / z, h: 4 / z }; };
  function tick() { S.was = S.mo.rot; S.mo.update(S.at, S.o); }
  function draw(best) {
    if (!S.m || !W) return; if (S.quads) edges(S.m); const ql = Q[best ? Math.min(S.q, cpu ? 2 : 1) : S.q], k = ql[0] >= 2 ? clamp((devicePixelRatio || 1) * 1.5, 1.5, 2) : ql[0], w = Math.round(W * k), hh = Math.round(H * k), sh = ql[1]; if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } const v = view(), M = new Float32Array([v[0][0], v[1][0], v[2][0], v[0][1], v[1][1], v[2][1], v[0][2], v[1][2], v[2][2]]), c = v.map(r => r[0] * S.at[0] + r[1] * S.at[1] + r[2] * S.at[2]), L = sun(c), g = S.m;
    SpringMotion.skin(S.mo.bones, S.was && S.mo.ticks ? SpringMotion.between(S.was, S.mo.rot, clamp(S.left * 30, 0, 1)) : S.mo.rot, g.inv, g.skin);
    gl.bindVertexArray(g.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.bt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, g.nb, gl.RGBA, gl.FLOAT, g.skin); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, sh, sh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(shade.q); gl.uniform1i(shade.u.bones, 0); gl.uniformMatrix3fv(shade.u.view, false, M); gl.uniform3fv(shade.u.at, S.at); gl.uniformMatrix4fv(shade.u.sun, false, L); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.drawElements(gl.TRIANGLES, g.tris, gl.UNSIGNED_INT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, dt); gl.useProgram(main.q); const u = main.u; gl.uniform1i(u.bones, 0); gl.uniform1i(u.dark, 1); gl.uniform1f(u.part, sh / SH); gl.uniform1f(u.taps, ql[2]); gl.uniformMatrix3fv(u.view, false, M); gl.uniform3fv(u.at, S.at); gl.uniformMatrix4fv(u.sun, false, L); gl.uniform1f(u.aspect, W / H); gl.uniform1f(u.zoom, room().z); gl.uniform2f(u.off, 0, W < 560 ? .0 : .02); gl.uniform3fv(u.dye, S.dye); gl.drawElements(gl.TRIANGLES, g.tris, gl.UNSIGNED_INT, 0);
    if (S.quads) { gl.enable(gl.BLEND); gl.depthMask(false); const l = wire.u; gl.useProgram(wire.q); gl.uniform1i(l.bones, 0); gl.uniformMatrix3fv(l.view, false, M); gl.uniform3fv(l.at, S.at); gl.uniform1f(l.aspect, W / H); gl.uniform1f(l.zoom, room().z); gl.uniform2f(l.off, 0, W < 560 ? .0 : .02); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.lb); gl.drawElements(gl.LINES, g.lines, gl.UNSIGNED_INT, 0); gl.depthMask(true); }
  }
  const moving = () => S.hold || S.shake > 0 || S.goal || S.mo && S.mo.ticks || Math.abs(S.vy) + Math.abs(S.vp) > .01 || S.to.some((c, i) => Math.abs(c - S.dye[i]) > .003);
  function frame(t) {
    raf = 0; if (document.hidden || !on || !S.m) { was = 0; return; } const gap = was ? t - was : 0, h = Math.min(.1, (gap || 16) / 1000); was = t;
    if (gap > 0 && gap < 400) { slow += (gap - slow) * .18; if (++n > 7 && slow > 36 && S.q < Q.length - 1) { S.q++; n = 0; slow = 16; if (S.q > 2) light(); } }
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - h); const u = 1.5 - S.shake, a = Math.sin(u * Math.PI * 2 / .75) * .34 * Math.min(1, S.shake / .35), v = view()[0]; S.at = S.mid.map((m, i) => m + v[i] * a); }
    else if (S.goal) { const f = 1 - Math.exp(-h * 11); S.at = S.at.map((v, i) => v + (S.goal[i] - v) * f); if (S.at.every((v, i) => Math.abs(v - S.goal[i]) < .0008)) { S.at = S.goal; S.goal = null; } }
    if (S.hold !== 'turn') { S.yaw += S.vy * h; S.pitch = clamp(S.pitch + S.vp * h, -.7, 1.1); const f = Math.exp(-h * 5); S.vy *= f; S.vp *= f; }
    S.dye = S.dye.map((c, i) => c + (S.to[i] - c) * Math.min(1, h * 10)); S.left += h; while (S.left >= 1 / 30) { S.left -= 1 / 30; tick(); } draw(); if (moving()) wake(); else { was = 0; n = 0; S.left = 0; S.was = null; draw(true); }
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function size() { const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; draw(!moving()); }
  new ResizeObserver(size).observe(cv); new IntersectionObserver(e => { on = e[e.length - 1].isIntersecting; if (on) wake(); }).observe(cv); document.addEventListener('visibilitychange', () => wake());

  const looks = [...host.querySelectorAll('.looks button')], dyes = [...host.querySelectorAll('.dye')]; let asked = 0;
  function dye(i) { S.to = DYES[i][2]; dyes.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); paint(DYES[i][1], true); if (calm) S.dye = S.to.slice(); wake(); }
  async function look(i) { const n = ++asked, m = await mesh(LOOKS[i][0]); if (n !== asked) return; S.m = m; S.mo = new SpringMotion(m.bones); S.at = [0, 0, 0]; S.goal = null; S.was = null; S.mo.update(S.at, S.o); looks.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); dye(LOOKS[i][2]); if (!calm) shake(); }
  function shake() { S.mid = S.goal || S.at.slice(); S.goal = null; S.shake = 1.5; wake(); }
  function keepIn(a) { const v = view(), r = room(), d = v.map(x => x[0] * a[0] + x[1] * a[1] + x[2] * a[2]); d[0] = clamp(d[0], -Math.max(.05, r.w - .42), Math.max(.05, r.w - .42)); d[1] = clamp(d[1], -Math.max(.05, r.h - .5), Math.max(.05, r.h - .5)); return [0, 1, 2].map(i => v[0][i] * d[0] + v[1][i] * d[1] + v[2][i] * d[2]); }
  function by(x, y, from) { const v = view(); return keepIn([0, 1, 2].map(i => from[i] + v[0][i] * x + v[1][i] * y)); }
  looks.forEach((b, i) => b.addEventListener('click', () => look(i).catch(() => {}))); dyes.forEach((b, i) => b.addEventListener('click', () => dye(i)));
  host.querySelectorAll('.ctl input').forEach((x, i) => x.addEventListener('input', () => { S.o[['strength', 'stiffness', 'damping'][i]] = +x.value; x.previousElementSibling.querySelector('output').textContent = (+x.value).toFixed(2); wake(); }));
  host.querySelector('.swing').addEventListener('click', shake); const qb = host.querySelector('.quad'); qb.addEventListener('click', () => { S.quads = !S.quads; qb.setAttribute('aria-pressed', S.quads); draw(); });
  const mv = host.querySelector('.mv'), tn = host.querySelector('.tn'), tip = host.querySelector('.tip'); function mode(t) { S.turn = t; mv.setAttribute('aria-pressed', !t); tn.setAttribute('aria-pressed', t); cv.classList.toggle('turning', t); tip.textContent = t ? 'Drag to look from another side' : 'Grab the hair and move it'; } mv.addEventListener('click', () => mode(false)); tn.addEventListener('click', () => mode(true));
  let lx = 0, ly = 0, lt = 0, grab = null;
  cv.addEventListener('pointerdown', e => { if (e.button > 2) return; cv.setPointerCapture(e.pointerId); S.hold = S.turn !== (e.button === 2 || e.button === 1) ? 'turn' : 'move'; S.shake = 0; S.goal = null; S.vy = S.vp = 0; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; grab = S.at.slice(); host.classList.add('touched'); wake(); });
  cv.addEventListener('pointermove', e => {
    if (!S.hold) return; if (S.hold === 'move') { const k = 2 * room().h / H; S.at = by((e.clientX - lx) * k, -(e.clientY - ly) * k, grab); return; }   // the hair stays under the pointer, like G
    const dx = (e.clientX - lx) * .0085, dy = (e.clientY - ly) * .006, h = Math.max(.004, (e.timeStamp - lt) / 1000); S.yaw += dx; S.pitch = clamp(S.pitch + dy, -.7, 1.1); S.vy = S.vy * .6 + clamp(dx / h, -8, 8) * .4; S.vp = S.vp * .6 + clamp(dy / h, -4, 4) * .4; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; });
  const end = e => { if (!S.hold) return; if (S.hold === 'move' || e.timeStamp - lt > 90) S.vy = S.vp = 0; S.hold = ''; wake(); }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('dblclick', () => { S.goal = [0, 0, 0]; wake(); });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); host.classList.add('touched'); if (S.turn) { S.vy = d[0] * 3; S.vp = -d[1] * 2; } else { S.shake = 0; S.goal = by(d[0] * .22, d[1] * .16, S.goal || S.at); } wake(); });
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => location.reload());
  size(); const from = LOOKS.findIndex(l => l[0] === first); await look(from < 0 ? 0 : from);
  const api = { pick: k => look(LOOKS.findIndex(l => l[0] === k)).catch(() => {}), dye: c => dye(Math.max(0, DYES.findIndex(d => d[1] === c))) };
  host._v = { S, draw, tick, size, look, dye, wake, idle: () => !raf };
  return api;
}
