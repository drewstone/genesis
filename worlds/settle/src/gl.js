/* The few pieces of WebGL2 the page needs. */
'use strict';
const V3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fy, as, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / as; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look(e, c, u) { const z = V3.norm(V3.sub(e, c)), x = V3.norm(V3.cross(u, z)), y = V3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]); },
  inv(m) { const a = Array.from(m), r = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (let i = 0; i < 4; i++) { let p = i; for (let j = i; j < 4; j++) if (Math.abs(a[i * 4 + j]) > Math.abs(a[i * 4 + p])) p = j; for (let k = 0; k < 4; k++) { let t = a[k * 4 + i]; a[k * 4 + i] = a[k * 4 + p]; a[k * 4 + p] = t; t = r[k * 4 + i]; r[k * 4 + i] = r[k * 4 + p]; r[k * 4 + p] = t; } const d = a[i * 4 + i]; for (let k = 0; k < 4; k++) { a[k * 4 + i] /= d; r[k * 4 + i] /= d; } for (let j = 0; j < 4; j++) if (j !== i) { const f = a[i * 4 + j]; for (let k = 0; k < 4; k++) { a[k * 4 + j] -= f * a[k * 4 + i]; r[k * 4 + j] -= f * r[k * 4 + i]; } } } return new Float32Array(r); },
  at(m, x, y, z) { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w]; }
};
let gl = null;
function program(vs, fs, name) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n' + s); gl.compileShader(o); gl.attachShader(p, o); p[t] = o; }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((name || 'program') + '\n' + (gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || '') + (gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || '') + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size, u: (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW) ? unit++ : -1 }; }
  return { p, u, use(v) { gl.useProgram(p); this.set(v); return this; },
    set(v) { for (const k in v) { const q = u[k]; if (!q) continue; const x = v[k]; switch (q.t) {
      case gl.FLOAT: q.n > 1 ? gl.uniform1fv(q.l, x) : gl.uniform1f(q.l, x); break; case gl.FLOAT_VEC2: gl.uniform2fv(q.l, x); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.l, x); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.l, x); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q.l, false, x); break; case gl.INT: case gl.BOOL: gl.uniform1i(q.l, x); break;
      default: gl.activeTexture(gl.TEXTURE0 + q.u); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(q.l, q.u); } } } };
}
function texture(o) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (o.img) gl.texImage2D(gl.TEXTURE_2D, 0, o.int || gl.RGBA8, o.fmt || gl.RGBA, gl.UNSIGNED_BYTE, o.img); else gl.texImage2D(gl.TEXTURE_2D, 0, o.int || gl.RGBA8, o.w, o.h, 0, o.fmt || gl.RGBA, o.type || gl.UNSIGNED_BYTE, o.data || null);
  const w = o.wrap || gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.near ? gl.NEAREST : o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 6); }
  return t;
}
function target(w, h, o) { o = o || {}; const f = gl.createFramebuffer(), t = texture({ w, h, mip: o.mip, near: o.near }); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t, w, h, free() { gl.deleteFramebuffer(f); gl.deleteTexture(t); } }; }
/* A mesh drawn many times: `per` lists the instance attributes, sizes in floats. */
function mesh(v, per, idx) {
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = per ? gl.createBuffer() : null; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
  [3, 3, 3].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, i * 12); });
  const m = { vao, count: v.length / 9, n: 0, ib, stride: 0, cap: 0 };
  if (per) { const st = per.reduce((a, b) => a + b, 0) * 4; m.stride = st; gl.bindBuffer(gl.ARRAY_BUFFER, ib); let o = 0; per.forEach((n, i) => { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, n, gl.FLOAT, false, st, o); gl.vertexAttribDivisor(3 + i, 1); o += n * 4; });
    m.fill = (a, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, ib); m.n = n === undefined ? a.length * 4 / st : n; const by = m.n * st / 4; if (by > m.cap) { gl.bufferData(gl.ARRAY_BUFFER, by * 4 * 1.5 | 0, gl.DYNAMIC_DRAW); m.cap = by * 1.5; } if (by) gl.bufferSubData(gl.ARRAY_BUFFER, 0, a.subarray ? a.subarray(0, by) : new Float32Array(a)); }; }
  m.draw = () => { if (per && !m.n) return; gl.bindVertexArray(vao); per ? gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.n) : gl.drawArrays(gl.TRIANGLES, 0, m.count); };
  gl.bindVertexArray(null); return m;
}
