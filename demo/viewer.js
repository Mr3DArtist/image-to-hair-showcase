// Live demo: real hairstyles from Image to Hair, drawn with WebGL. No library.
// The picture is only drawn while something moves (hand, swing, settling). At rest nothing runs.
const LOOKS = [['buns', 'Twin buns', '#ff93c2'], ['wavy', 'Wavy', '#58b0ff'], ['short', 'Short', '#ffcb52'], ['bows', 'Bows', '#c79bff'], ['long', 'Long', '#ff8d61'], ['wings', 'Winged', '#7f9bff']];
const DYES = [['Pink', '#ff93c2'], ['Blue', '#58b0ff'], ['Gold', '#ffcb52'], ['Violet', '#c79bff'], ['Copper', '#ff8d61'], ['Mint', '#63e6bd'], ['Silver', '#dfe5f3']];
const VS = `#version 300 es
in vec3 p; in vec3 n; in vec3 t; in float d; uniform vec4 lag; uniform vec2 turn; uniform float aspect, lift, zoom, off; out vec3 N, T, P; out float D;
vec3 ry(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x + s*v.z, v.y, c*v.z - s*v.x); }
vec3 rx(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); }
void main(){
  float w = smoothstep(.0, .9, d), a = lag.x*w*1.15 + lag.y*w*w*1.3, b = lag.z*w*.8 + lag.w*w*w;      // the further from the root, the later it follows
  float out_ = min(1.6, abs(lag.x) + abs(lag.y))*w*w*.34;                                                // fast turns lift the tips
  vec3 q = p; q.xz *= 1. + out_*1.3; q.y += out_*.32; q = ry(q, a); q = rx(q, b);
  N = rx(ry(rx(ry(n, a), b), turn.x), turn.y); T = rx(ry(rx(ry(t, a), b), turn.x), turn.y); q = rx(ry(q, turn.x), turn.y); P = q; D = d;
  float z = 3.4 - q.z; gl_Position = vec4(q.x*zoom/aspect, (q.y - off)*zoom, (z - 2.)*1.2 - lift*z*.0016, z); }`;
const FS = `#version 300 es
precision highp float; in vec3 N, T, P; in float D; uniform vec3 dye; uniform float line, quads; out vec4 o;
void main(){
  if (line > .5) { o = vec4(mix(dye, vec3(1.), .25), 1.); return; }
  vec3 V = normalize(vec3(0., 0., 3.4) - P), n = normalize(N); if (dot(n, V) < 0.) n = -n; vec3 t = normalize(T), L = normalize(vec3(-.55, .8, .75)), R = normalize(vec3(.8, .35, -.5));
  float inside = smoothstep(.12, -.35, dot(n, normalize(P + vec3(0., .12, 0.))));                          // the inner side of the hair gets less light
  float k = pow(max(dot(n, L), 0.), 1.15)*.9 + .16 + .12*n.y; vec3 H = normalize(L + V); vec3 t1 = normalize(t + n*.12); float th = dot(t1, H), s = pow(sqrt(max(0., 1. - th*th)), 70.)*max(dot(n, L), 0.);
  float rim = pow(1. - max(dot(n, V), 0.), 3.)*max(dot(n, R)*.6 + .5, 0.);
  vec3 base = pow(dye, vec3(2.2)), deep = base*base*.28 + base*.035; vec3 c = mix(deep, base*1.12, clamp(k*(1. - .86*inside), 0., 1.));
  c += (base*.75 + .25)*s*.7*(1. - inside) + mix(base, vec3(1.), .2)*rim*.3*(1. - .8*inside); if (quads > .5) { float g = dot(c, vec3(.3, .5, .2)); c = mix(vec3(g*.35), base*.2, .4); }
  o = vec4(pow(c, vec3(1./2.2)), 1.); }`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const base = new URL('./', import.meta.url), files = {"buns":"buns.bin?v=10ab20c5","wavy":"wavy.bin?v=755cbaeb","short":"short.bin?v=76f7e86e","bows":"bows.bin?v=1957e7b8","long":"long.bin?v=3f8ae6a5","wings":"wings.bin?v=b97832ba"}, thumbs = {"buns":"buns.webp?v=0c172a68","wavy":"wavy.webp?v=7d2dae25","short":"short.webp?v=b554f642","bows":"bows.webp?v=c5dd2b03","long":"long.webp?v=ef35d4db","wings":"wings.webp?v=68113e83"};

export async function start(host, { calm, root }) {
  host.innerHTML = `<canvas class="stage" tabindex="0" role="img" aria-label="A generated hairstyle in 3D. Drag or use the arrow keys to turn it."></canvas><div class="tip">Drag to turn, let go to see it swing</div>
  <div class="looks" role="group" aria-label="Hairstyle">${LOOKS.map(l => `<button type="button" title="${l[1]}" aria-label="${l[1]}"><img src="${new URL(thumbs[l[0]], base)}" alt="" width="68" height="68"></button>`).join('')}</div>
  <div class="side" role="group" aria-label="Color">${DYES.map(d => `<button type="button" class="dye" style="--c:${d[1]}" title="${d[0]}" aria-label="${d[0]}"></button>`).join('')}</div>
  <div class="ctl">${[['Strength', 1, 1], ['Stiffness', 2, .69], ['Damping', 1, .33]].map(c => `<label><span>${c[0]}<output>${c[2].toFixed(2)}</output></span><input type="range" min="0" max="${c[1]}" step="0.01" value="${c[2]}"></label>`).join('')}
  <div class="acts"><button type="button" class="swing">Swing it</button><button type="button" class="quad" aria-pressed="false">Show quads</button></div></div>`;
  const cv = host.querySelector('canvas'), gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false }); if (!gl) throw new Error('no WebGL2');
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); ['p', 'n', 't', 'd'].forEach((a, i) => gl.bindAttribLocation(pr, i, a)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); const U = {}; for (const u of ['lag', 'turn', 'aspect', 'lift', 'zoom', 'off', 'dye', 'line', 'quads']) U[u] = gl.getUniformLocation(pr, u); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);

  const meshes = {};
  async function mesh(k) {
    if (meshes[k]) return meshes[k]; const r = await fetch(new URL(files[k], base)); if (!r.ok) throw new Error('mesh ' + r.status); const b = await r.arrayBuffer(), [nv, nf] = new Uint32Array(b, 0, 2); let o = 8 + nv * 13; o += o % 2;
    const q = new Uint16Array(b, o, nf * 4), tri = new Uint16Array(nf * 6), ed = new Uint16Array(nf * 8); let e = 0, i = 0; const had = new Set();
    for (let f = 0; f < nf * 4; f += 4) { const v = [q[f], q[f + 1], q[f + 2], q[f + 3]]; tri[i++] = v[0]; tri[i++] = v[1]; tri[i++] = v[2]; if (v[2] !== v[3]) { tri[i++] = v[0]; tri[i++] = v[2]; tri[i++] = v[3]; }
      for (let j = 0; j < 4; j++) { const a = v[j], c = v[(j + 1) % 4]; if (a === c) continue; const id = a < c ? a * 65536 + c : c * 65536 + a; if (!had.has(id)) { had.add(id); ed[e++] = a; ed[e++] = c; } } }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), lb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * 13), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 3, nv * 6); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 3, nv * 9); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 1, nv * 12); for (let a = 0; a < 4; a++) gl.enableVertexAttribArray(a);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri.subarray(0, i), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ed.subarray(0, e), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return meshes[k] = { vao, ib, lb, tris: i, lines: e };
  }

  /* hand -> turn; two followers in a row per axis, like a strand: the middle follows the head, the tip follows the middle */
  const S = { m: null, yaw: -.35, pitch: .05, vy: 0, vp: 0, hold: false, quads: false, dye: hex(LOOKS[0][2]), to: hex(LOOKS[0][2]), str: 1, sti: .69, dam: .33, a: [0, 0, 0, 0], v: [0, 0, 0, 0], swing: 0 };
  S.a = [S.yaw, S.yaw, S.pitch, S.pitch]; let raf = 0, was = 0, W = 0, H = 0, on = true;
  function step(h) {
    if (S.swing > 0) { S.swing -= h; S.yaw = S.mid + Math.sin((1.5 - Math.max(0, S.swing)) * Math.PI * 2 / .75) * .62 * Math.min(1, S.swing * 2); }
    else if (!S.hold) { S.yaw += S.vy * h; S.pitch += S.vp * h; const f = Math.exp(-h * 3.2); S.vy *= f; S.vp *= f; S.pitch = clamp(S.pitch, -.55, .6); }
    const k = 10 + S.sti * 85, c = 2 * Math.sqrt(k) * (.05 + S.dam * .8);
    for (const [i, goal] of [[0, S.yaw], [1, S.a[0]], [2, S.pitch], [3, S.a[2]]]) { const kk = i % 2 ? k * .7 : k; S.v[i] += ((goal - S.a[i]) * kk - S.v[i] * c) * h; S.a[i] += S.v[i] * h; }
  }
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!S.m) return;
    const g = x => 1.25 * Math.tanh(x / 1.25) * S.str; gl.uniform4f(U.lag, g(S.a[0] - S.yaw), g(S.a[1] - S.a[0]), g(S.a[2] - S.pitch), g(S.a[3] - S.a[2])); gl.uniform2f(U.turn, S.yaw, S.pitch); gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.zoom, W < 560 ? 3.9 : 5.3); gl.uniform1f(U.off, W < 560 ? .03 : .0); gl.uniform3fv(U.dye, S.dye); gl.uniform1f(U.quads, S.quads ? 1 : 0);
    gl.bindVertexArray(S.m.vao); gl.uniform1f(U.line, 0); gl.uniform1f(U.lift, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.m.ib); gl.drawElements(gl.TRIANGLES, S.m.tris, gl.UNSIGNED_SHORT, 0);
    if (S.quads) { gl.uniform1f(U.line, 1); gl.uniform1f(U.lift, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.m.lb); gl.drawElements(gl.LINES, S.m.lines, gl.UNSIGNED_SHORT, 0); }
  }
  function busy() { return S.hold || S.swing > 0 || Math.abs(S.vy) + Math.abs(S.vp) > .004 || S.v.some(v => Math.abs(v) > .004) || Math.abs(S.a[1] - S.yaw) + Math.abs(S.a[3] - S.pitch) > .002 || S.to.some((c, i) => Math.abs(c - S.dye[i]) > .004); }
  function frame(t) { raf = 0; if (document.hidden || !on) { was = 0; return; } let h = Math.min(.05, (t - (was || t - 16)) / 1000); was = t; S.dye = S.dye.map((c, i) => c + (S.to[i] - c) * Math.min(1, h * 9)); for (; h > 1e-5; h -= 1 / 120) step(Math.min(h, 1 / 120)); draw(); if (busy()) wake(); else was = 0; }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function size() { const r = cv.getBoundingClientRect(), k = Math.min(1.5, devicePixelRatio || 1); if (!r.width) return; W = r.width; H = r.height; cv.width = Math.round(W * k); cv.height = Math.round(H * k); draw(); }
  new ResizeObserver(size).observe(cv); new IntersectionObserver(e => { on = e[e.length - 1].isIntersecting; if (on) wake(); }).observe(cv); document.addEventListener('visibilitychange', () => wake());

  const looks = [...host.querySelectorAll('.looks button')], dyes = [...host.querySelectorAll('.dye')]; let asked = 0;
  function dye(c) { S.to = hex(c); dyes.forEach((b, i) => b.setAttribute('aria-pressed', DYES[i][1] === c)); root.style.setProperty('--hair', c); dispatchEvent(new Event('ih-dye')); if (calm) S.dye = S.to; wake(); }
  async function look(i, first) { const n = ++asked, m = await mesh(LOOKS[i][0]); if (n !== asked) return; S.m = m; looks.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); dye(LOOKS[i][2]); if (!calm) swing(); }
  function swing() { S.mid = S.yaw; S.vy = S.vp = 0; S.swing = 1.5; wake(); }
  looks.forEach((b, i) => b.addEventListener('click', () => look(i).catch(() => {}))); dyes.forEach((b, i) => b.addEventListener('click', () => dye(DYES[i][1])));
  host.querySelectorAll('.ctl input').forEach((x, i) => x.addEventListener('input', () => { S[['str', 'sti', 'dam'][i]] = +x.value; x.previousElementSibling.querySelector('output').textContent = (+x.value).toFixed(2); wake(); }));
  host.querySelector('.swing').addEventListener('click', swing); const qb = host.querySelector('.quad'); qb.addEventListener('click', () => { S.quads = !S.quads; qb.setAttribute('aria-pressed', S.quads); wake(); draw(); });
  let lx = 0, ly = 0, lt = 0;
  cv.addEventListener('pointerdown', e => { if (e.button) return; cv.setPointerCapture(e.pointerId); S.hold = true; S.swing = 0; S.vy = S.vp = 0; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; host.classList.add('touched'); wake(); });
  cv.addEventListener('pointermove', e => { if (!S.hold) return; const dx = (e.clientX - lx) * .0085, dy = (e.clientY - ly) * .005, h = Math.max(.004, (e.timeStamp - lt) / 1000); S.yaw += dx; S.pitch = clamp(S.pitch + dy, -.55, .6); S.vy = S.vy * .6 + clamp(dx / h, -9, 9) * .4; S.vp = S.vp * .6 + clamp(dy / h, -4, 4) * .4; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; });
  const end = e => { if (!S.hold) return; S.hold = false; if (e.timeStamp - lt > 90) S.vy = S.vp = 0; wake(); }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -1.5], ArrowDown: [0, 1.5] }[e.key]; if (!d) return; e.preventDefault(); S.swing = 0; S.vy = d[0]; S.vp = d[1]; host.classList.add('touched'); wake(); });
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => location.reload());
  size(); await look(0, true); host._v = { S, draw, step, size, look, idle: () => !raf };
}
