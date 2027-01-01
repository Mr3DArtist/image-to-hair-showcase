// The hair physics of the Image to Hair addon (live_springs.py), line by line in JavaScript: same chain of bones, same numbers,
// same 30 ticks a second. test: node physics_test.mjs compares it with the addon's own Python on the same rigs.
const TAU_LIMIT = 42 * Math.PI / 180, mul = (a, b) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); return o; };
const qm = q => { const [w, x, y, z] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0, 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0, 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0]; };
const arc = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d < -.999999) return [0, 1, 0, 0]; const q = [1 + d, a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...q); return q.map(v => v / l); };
const part = (q, t) => { const w = Math.min(1, Math.abs(q[0])), h = Math.acos(w), s = Math.sin(h); if (s < 1e-7) return [1, 0, 0, 0]; const k = Math.sin(h * t) / s * (q[0] < 0 ? -1 : 1); return [Math.cos(h * t), q[1] * k, q[2] * k, q[3] * k]; };   // slerp from no rotation
export const inverse = m => { const [a, b, c, x, d, e, f, y, g, h, i, z] = m; return [a, d, g, -(a * x + d * y + g * z), b, e, h, -(b * x + e * y + h * z), c, f, i, -(c * x + f * y + i * z)]; };   // rest matrices do not scale
export class SpringMotion {
  constructor(bones) { this.bones = bones.map(b => ({ parent: b[0], length: b[1], stiff: b[2], rel: b[3] })); this.at = [0, 0, 0]; this.tails = new Map(); this.ticks = 0; this.rot = bones.map(() => [1, 0, 0, 0]); }
  clear() { this.rot = this.rot.map(() => [1, 0, 0, 0]); this.tails.clear(); this.ticks = 0; }
  update(at, { strength, stiffness, damping }, duration = 1 / 30) {
    const moved = at.some((v, i) => Math.abs(v - this.at[i]) > 1e-6); if (moved) this.ticks = 75; if (!moved && !this.ticks && this.tails.size) return; const from = this.at; this.at = at.slice();
    const steps = Math.max(1, Math.min(16, Math.ceil(duration * 120 - 1e-9))), dt = duration / steps, momentum = Math.exp(-(1.5 + 16 * damping) * dt), fade = Math.min(1, this.ticks / 15), pose = [];
    for (let s = 0; s < steps; s++) {
      const u = (s + 1) / steps, root = moved ? at.map((v, i) => from[i] + (v - from[i]) * u) : at;
      for (let n = 0; n < this.bones.length; n++) {
        const b = this.bones[n]; if (b.parent < 0) { const f = b.rel.slice(); f[3] += root[0]; f[7] += root[1]; f[11] += root[2]; pose[n] = f; continue; }
        const f = mul(pose[b.parent], b.rel), L = b.length; if (L < 1e-7) { pose[n] = f; continue; }
        const head = [f[3], f[7], f[11]], rest = [f[1], f[5], f[9]], tail = [0, 1, 2].map(i => head[i] + rest[i] * L), [prev, cur] = this.tails.get(n) || [tail, tail], spring = (70 + 160 * b.stiff) * stiffness;
        let d = [0, 1, 2].map(i => cur[i] + (cur[i] - prev[i]) * momentum + (tail[i] - cur[i]) * spring * dt * dt - head[i]); const l = Math.hypot(...d); d = l < 1e-9 ? rest : d.map(v => v / l);
        const angle = Math.acos(Math.max(-1, Math.min(1, d[0] * rest[0] + d[1] * rest[1] + d[2] * rest[2]))), start = TAU_LIMIT * .65;
        if (angle > start) { const span = TAU_LIMIT - start, eased = start + span * Math.tanh((angle - start) / span), r = qm(part(arc(rest, d), eased / angle)); d = [0, 1, 2].map(i => r[i * 4] * rest[0] + r[i * 4 + 1] * rest[1] + r[i * 4 + 2] * rest[2]); }
        this.tails.set(n, [cur, [0, 1, 2].map(i => head[i] + d[i] * L)]);
        const local = [0, 1, 2].map(i => f[i] * d[0] + f[4 + i] * d[1] + f[8 + i] * d[2]), q = part(arc([0, 1, 0], local), strength * fade); if (this.ticks && s === steps - 1) this.rot[n] = q; pose[n] = mul(f, qm(q));
      }
    }
    if (this.ticks && !--this.ticks) this.clear();
  }
  /* bone matrices for the skin, without the place of the rig: pose * inverse rest */
  static skin(bones, rot, inv, out) { const P = []; for (let n = 0; n < bones.length; n++) { const b = bones[n], f = b.parent < 0 ? b.rel : mul(P[b.parent], b.rel); P[n] = mul(f, qm(rot[n])); out.set(mul(P[n], inv[n]), n * 12); } return out; }
  static between(a, b, t) { return a.map((q, i) => { const p = b[i], s = q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3] < 0 ? -1 : 1, r = q.map((v, j) => v + (p[j] * s - v) * t), l = Math.hypot(...r); return r.map(v => v / l); }); }
}
