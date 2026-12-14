// BADP 3D office: a real-time WebGL view of the same recorded office data.
// No libraries and no external assets: geometry is built here from boxes,
// cylinders and spheres, so every model is original. The pure helpers below
// (personLook, layout3d, route3d, walkAt) are tested in Node and shipped to the
// browser as source, like floorSlots.

// Deterministic appearance for a role id: an even mix of women and men.
export function personLook(id) {
  let h = 2166136261;
  for (const c of 'look:' + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h >>>= 0;
  const pickOf = (list, shift) => list[(h >>> shift) % list.length];
  const gender = (h >>> 1) % 2 ? 'woman' : 'man';
  const skins = ['#f3d2b8', '#e5b48f', '#c98d66', '#a86b45', '#7d4a2e', '#5a3420'];
  const hairs = ['#1c1410', '#3b2416', '#6b4423', '#a0692e', '#d1b07a', '#2f2f35', '#8c8c94'];
  const tops = gender === 'woman'
    ? ['#f1f5f9', '#1e3a5f', '#9f1239', '#0f766e', '#f9c5d1', '#ca8a04', '#334155', '#6d28d9']
    : ['#f1f5f9', '#1e3a5f', '#374151', '#93c5fd', '#4d5b2a', '#7f1d1d', '#d6c7a1', '#0f172a'];
  const bottoms = ['#1f2937', '#334155', '#3f3f46', '#57534e', '#1e3a8a', '#0b0f19'];
  return {
    gender,
    skin: pickOf(skins, 3),
    hair: pickOf(hairs, 6),
    hairStyle: gender === 'woman' ? pickOf(['long', 'bob', 'bun', 'ponytail'], 9) : pickOf(['short', 'buzz', 'side', 'curly'], 9),
    top: pickOf(tops, 12),
    bottom: pickOf(bottoms, 15),
    blazer: (h >>> 18) % 3 === 0,
    skirt: gender === 'woman' && (h >>> 20) % 2 === 0,
    glasses: (h >>> 22) % 4 === 0,
    beard: gender === 'man' && (h >>> 24) % 4 === 0
  };
}

// Floor plan in metres: team areas on a 4-column grid with corridors between
// them, and a double-width lobby (the owner's desk) in the front row.
export function layout3d(teams, colleagues) {
  const W = 8, G = 1.6, cols = 4;
  // Four desks per row; a team area grows deeper when a team has more than 12 roles.
  const most = Math.max(1, ...teams.map(t => colleagues.filter(c => c.team === t.id).length));
  const deskRows = Math.max(3, Math.ceil(most / 4)), D = Math.max(6, deskRows * 1.85 + .45);
  const cx = col => (col - (cols - 1) / 2) * (W + G), cz = row => row * (D + G);
  const cells = [];
  for (let row = 0; cells.length < teams.length; row++)
    for (let col = 0; col < cols && cells.length < teams.length; col++)
      if (!(row === 2 && (col === 1 || col === 2))) cells.push({col, row});
  const zones = teams.map((t, i) => ({id:t.id, color:t.color, x:cx(cells[i].col), z:cz(cells[i].row), w:W, d:D, row:cells[i].row}));
  const lobby = {id:'all', color:'#a87938', x:0, z:cz(2), w:2 * W + G, d:D, row:2};
  zones.push(lobby);
  const fill = [[0, 1], [0, 2], [1, 1], [1, 2], [0, 0], [0, 3], [1, 0], [1, 3], [2, 1], [2, 2], [2, 0], [2, 3]];
  for (let r = 3; r < deskRows; r++) fill.push([r, 1], [r, 2], [r, 0], [r, 3]);
  const seats = {};
  for (const z of zones) {
    if (z.id === 'all') continue;
    const members = colleagues.filter(c => c.team === z.id).slice(0, fill.length);
    members.forEach((c, i) => {
      const [r, k] = fill[i];
      seats[c.id] = {x:z.x + (k - 1.5) * 1.9, z:z.z - D / 2 + .95 + r * 1.85, zone:z.id};
    });
  }
  const rows = Math.max(...zones.map(z => z.row)) + 1;
  const owner = {x:0, z:lobby.z - .6};
  return {zones, seats, owner, corridorX:[...Array(cols + 1)].map((_, i) => cx(i) - (W + G) / 2),
    bounds:{minX:cx(0) - W / 2 - G, maxX:cx(cols - 1) + W / 2 + G, minZ:-D / 2 - G, maxZ:cz(rows - 1) + D / 2 + G}, G};
}

// Waypoints from a role's desk to a teammate's desk or to the owner, through
// the aisles of its own area and the corridors between areas.
export function route3d(plan, from, to) {
  const zone = id => plan.zones.find(z => z.id === id);
  const s = plan.seats[from];
  const a = zone(s.zone);
  const goal = to === 'owner' ? {x:plan.owner.x + ((from.length % 5) - 2) * .7, z:plan.owner.z + 1.5} : plan.seats[to];
  const b = to === 'owner' ? zone('all') : zone(goal.zone);
  // Desks are 1.4 m wide on a 1.9 m pitch: the aisle beside a desk is 0.95 m off its centre.
  const aisle = (p, z) => p.x + (p.x + .95 < z.x + z.w / 2 - .3 ? .95 : -.95);
  const ax = aisle(s, a);
  const route = [{x:s.x, z:s.z}, {x:ax, z:s.z}];
  const end = to === 'owner' ? [goal] : [{x:aisle(goal, b), z:goal.z}];
  // Inside one area, cross along the free strip at its front rather than through a row of chairs.
  if (a === b) { const strip = a.z + a.d / 2 - .2; return [...route, {x:ax, z:strip}, {x:end[0].x, z:strip}, ...end]; }
  const frontA = a.z + a.d / 2 + plan.G / 2, frontB = b.z + b.d / 2 + plan.G / 2;
  const bx = end[0].x;
  route.push({x:ax, z:frontA});
  if (a.row === b.row) route.push({x:bx, z:frontA});
  else {
    const inZone = (x, z0, z1) => plan.zones.some(z => z !== a && z !== b && Math.abs(x - z.x) < z.w / 2 &&
      Math.min(z0, z1) < z.z + z.d / 2 && Math.max(z0, z1) > z.z - z.d / 2);
    const vx = [...plan.corridorX].sort((p, q) => Math.abs(p - (ax + bx) / 2) - Math.abs(q - (ax + bx) / 2)).find(x => !inZone(x, frontA, frontB)) ?? plan.corridorX[0];
    route.push({x:vx, z:frontA}, {x:vx, z:frontB}, {x:bx, z:frontB});
  }
  return [...route, ...end];
}

// Position along a route at time `sec`: seated, walk out, stand by the
// target, walk back. `speed` in m/s. Pure so the cycle is testable.
export function walkAt(route, sec, speed) {
  const legs = [];
  let total = 0;
  for (let i = 1; i < route.length; i++) { const l = Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z); legs.push(l); total += l; }
  const walk = total / speed, sit = 4, stay = 5, cycle = sit + walk + stay + walk;
  let t = ((sec % cycle) + cycle) % cycle;
  if (t < sit || !total) return {at:route[0], moving:false, heading:0, away:false};
  t -= sit;
  let d, back = false;
  if (t < walk) d = t * speed;
  else if (t < walk + stay) return {at:route[route.length - 1], moving:false, heading:null, away:true};
  else { d = total - (t - walk - stay) * speed; back = true; }
  for (let i = 0; i < legs.length; i++) {
    if (d <= legs[i] || i === legs.length - 1) {
      const f = legs[i] ? Math.min(1, Math.max(0, d / legs[i])) : 0, p = route[i], q = route[i + 1];
      const dx = (q.x - p.x) * (back ? -1 : 1), dz = (q.z - p.z) * (back ? -1 : 1);
      return {at:{x:p.x + (q.x - p.x) * f, z:p.z + (q.z - p.z) * f}, moving:true, heading:Math.atan2(dx, dz), away:true};
    }
    d -= legs[i];
  }
  return {at:route[0], moving:false, heading:0, away:false};
}

// Browser renderer. `api` gives the current office state and callbacks.
export function office3d(api) {
  const canvas = api.canvas, wrap = canvas.parentElement, overlay = api.overlay;
  const gl = canvas.getContext('webgl', {antialias:true, alpha:false, powerPreference:'low-power'});
  if (!gl) return null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Reduced motion and low-performance mode both freeze the scene; it redraws only on interaction or new data.
  const still = () => reduce.matches || api.settings().low;
  const vs = `attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 vp;uniform mat4 m;uniform mat3 nm;uniform vec3 tint;uniform float lit;uniform float night;varying vec3 vc;
void main(){vec3 N=normalize(nm*n);float d=max(dot(N,normalize(vec3(.45,1.,.6))),0.);float h=.5+.5*N.y;
vec3 amb=mix(mix(vec3(.46,.43,.40),vec3(.80,.84,.92),h),mix(vec3(.16,.17,.24),vec3(.30,.34,.48),h),night);
vec3 sun=mix(vec3(1.,.97,.9)*.5,vec3(.55,.6,.8)*.32,night);
vc=lit>.5?c*tint:c*tint*(amb*.72+sun*d);gl_Position=vp*m*vec4(p,1.);}`;
  const fs = `precision mediump float;varying vec3 vc;uniform float alpha;void main(){gl_FragColor=vec4(vc,alpha);}`;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const loc = {p:gl.getAttribLocation(prog, 'p'), n:gl.getAttribLocation(prog, 'n'), c:gl.getAttribLocation(prog, 'c')};
  const u = {};
  for (const k of ['vp', 'm', 'nm', 'tint', 'alpha', 'lit', 'night']) u[k] = gl.getUniformLocation(prog, k);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  // --- small matrix kit (column-major) ---
  const I = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = v; } return o; };
  const T = (m, x, y, z) => mul(m, new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]));
  const RY = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1])); };
  const RX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1])); };
  const S = (m, x, y, z) => mul(m, new Float32Array([x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1]));
  const normalMat = m => {
    const [a, b, c, d, e, f, g, h, i] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1;
    return new Float32Array([A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det,
      (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det]);
  };
  const xf = (m, x, y, z, w = 1) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w];
  const rgb = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
  const mix = (x, y, f) => { const a = rgb(x), b = rgb(y); return '#' + a.map((v, i) => Math.round((v + (b[i] - v) * f) * 255).toString(16).padStart(2, '0')).join(''); };

  // --- unit shapes: positions and normals ---
  function boxGeo() {
    const P = [], N = [];
    const faces = [[[1,0,0],[0,0,-1],[0,1,0]], [[-1,0,0],[0,0,1],[0,1,0]], [[0,1,0],[1,0,0],[0,0,-1]], [[0,-1,0],[1,0,0],[0,0,1]], [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[-1,0,0],[0,1,0]]];
    for (const [n, uu, vv] of faces) {
      const corner = (a, b) => n.map((v, i) => v * .5 + uu[i] * a * .5 + vv[i] * b * .5);
      for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) { P.push(...corner(a, b)); N.push(...n); }
    }
    return {P, N};
  }
  function cylGeo(seg) {
    const P = [], N = [];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const [x0, z0, x1, z1] = [Math.sin(a0) * .5, Math.cos(a0) * .5, Math.sin(a1) * .5, Math.cos(a1) * .5];
      for (const [x, y, z, nx, nz] of [[x0,-.5,z0,x0,z0],[x1,-.5,z1,x1,z1],[x1,.5,z1,x1,z1],[x0,-.5,z0,x0,z0],[x1,.5,z1,x1,z1],[x0,.5,z0,x0,z0]]) { P.push(x, y, z); N.push(nx * 2, 0, nz * 2); }
      P.push(0,.5,0, x0,.5,z0, x1,.5,z1); N.push(0,1,0, 0,1,0, 0,1,0);
      P.push(0,-.5,0, x1,-.5,z1, x0,-.5,z0); N.push(0,-1,0, 0,-1,0, 0,-1,0);
    }
    return {P, N};
  }
  function sphereGeo(w, h) {
    const P = [], N = [];
    const pt = (i, j) => { const th = j / h * Math.PI, ph = i / w * Math.PI * 2; return [Math.sin(th) * Math.sin(ph) * .5, Math.cos(th) * .5, Math.sin(th) * Math.cos(ph) * .5]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j + 1), d = pt(i + 1, j);
      for (const q of [a, b, c, a, c, d]) { P.push(...q); N.push(q[0] * 2, q[1] * 2, q[2] * 2); }
    }
    return {P, N};
  }
  const geos = {box:boxGeo(), cyl:cylGeo(14), sph:sphereGeo(14, 10), gem:sphereGeo(4, 2)};
  function upload(P, N, C) {
    const buf = gl.createBuffer();
    const data = new Float32Array(P.length * 3);
    for (let i = 0, v = 0; v < P.length / 3; v++, i += 9) data.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], C ? C[v * 3] : 1, C ? C[v * 3 + 1] : 1, C ? C[v * 3 + 2] : 1], i);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return {buf, count:P.length / 3};
  }
  const unit = {};
  for (const [k, g] of Object.entries(geos)) unit[k] = upload(g.P, g.N, null);
  function bind(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(loc.c); gl.vertexAttribPointer(loc.c, 3, gl.FLOAT, false, 36, 24);
  }

  // --- static scene, baked into one vertex-coloured buffer ---
  let plan = null, statics = null, layoutKey = '';
  function bake(parts) {
    const P = [], N = [], C = [];
    for (const [kind, m, color] of parts) {
      const g = geos[kind], nm = normalMat(m), col = rgb(color);
      for (let v = 0; v < g.P.length / 3; v++) {
        const p = xf(m, g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2]);
        const n = [g.N[v * 3], g.N[v * 3 + 1], g.N[v * 3 + 2]];
        P.push(p[0], p[1], p[2]);
        N.push(nm[0] * n[0] + nm[3] * n[1] + nm[6] * n[2], nm[1] * n[0] + nm[4] * n[1] + nm[7] * n[2], nm[2] * n[0] + nm[5] * n[1] + nm[8] * n[2]);
        C.push(...col);
      }
    }
    return upload(P, N, C);
  }
  const box = (x, y, z, w, h, d, color, ry = 0) => ['box', S(RY(T(I(), x, y, z), ry), w, h, d), color];
  const cyl = (x, y, z, r, h, color) => ['cyl', S(T(I(), x, y, z), r * 2, h, r * 2), color];
  const ball = (x, y, z, r, color, sy = 1) => ['sph', S(T(I(), x, y, z), r * 2, r * 2 * sy, r * 2), color];
  function plant(parts, x, z, s = 1) {
    parts.push(cyl(x, .22 * s, z, .2 * s, .44 * s, '#8a5a3b'), ball(x, .7 * s, z, .34 * s, '#3f7d3a'), ball(x - .15 * s, .95 * s, z + .05, .24 * s, '#4c9444'), ball(x + .16 * s, .9 * s, z - .06, .22 * s, '#356b31'));
  }
  function buildStatic() {
    const parts = [], b = plan.bounds;
    parts.push(box((b.minX + b.maxX) / 2, -.05, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, .1, b.maxZ - b.minZ, '#cdbb9c'));
    // Back wall with windows across the whole floor.
    const wallZ = b.minZ - .1, span = b.maxX - b.minX;
    parts.push(box((b.minX + b.maxX) / 2, 1.6, wallZ, span, 3.2, .2, '#e7e3dc'));
    for (let x = b.minX + 2; x < b.maxX - 1.5; x += 3.2) parts.push(box(x + .8, 1.8, wallZ + .11, 2.4, 1.6, .04, '#a9cbe6'), box(x + .8, 1.8, wallZ + .12, .06, 1.6, .05, '#f8fafc'));
    for (const z of plan.zones) {
      const lobby = z.id === 'all';
      parts.push(box(z.x, .005, z.z, z.w, .02, z.d, lobby ? '#b8a07a' : mix(z.color, '#e9e5de', .78)));
      if (!lobby) {
        const wallC = '#f1efea', stripe = z.color, h = 1.05;
        parts.push(box(z.x, h / 2, z.z - z.d / 2, z.w, h, .08, wallC), box(z.x, h + .02, z.z - z.d / 2, z.w, .05, .1, stripe));
        for (const sx of [-1, 1]) parts.push(box(z.x + sx * z.w / 2, h / 2, z.z - .6, .08, h, z.d - 1.2, wallC), box(z.x + sx * z.w / 2, h + .02, z.z - .6, .1, .05, z.d - 1.2, stripe));
        plant(parts, z.x - z.w / 2 + .45, z.z - z.d / 2 + .45, .9);
      } else {
        // Reception: owner desk, sofa, coffee table, rug and plants.
        const o = plan.owner;
        parts.push(box(o.x, .37, o.z + .55, 2.6, .74, .7, '#5b4636'), box(o.x, .76, o.z + .55, 2.8, .05, .85, '#3b2f27'));
        parts.push(box(o.x + .7, 1.0, o.z + .55, .62, .38, .04, '#111827'), box(o.x + .7, .8, o.z + .55, .08, .1, .08, '#111827'));
        parts.push(box(o.x, .45, o.z - .25, .55, .08, .55, '#1f2937'), box(o.x, .78, o.z - .55, .55, .6, .07, '#1f2937'), cyl(o.x, .22, o.z - .25, .04, .42, '#6b7280'));
        parts.push(box(z.x + 5.4, .005, z.z + 1.2, 3.6, .02, 2.4, '#8f3b2f'));
        parts.push(box(z.x + 5.4, .25, z.z + .25, 2.6, .5, .8, '#4b5563'), box(z.x + 5.4, .6, z.z - .05, 2.6, .5, .25, '#4b5563'));
        parts.push(box(z.x + 5.4, .22, z.z + 1.5, 1.2, .08, .7, '#d6c7a1'), box(z.x + 5.4, .1, z.z + 1.5, .1, .2, .1, '#6b7280'));
        plant(parts, z.x - z.w / 2 + .6, z.z - z.d / 2 + .6, 1.3); plant(parts, z.x + z.w / 2 - .6, z.z - z.d / 2 + .6, 1.3);
        parts.push(box(z.x - 5.4, .55, z.z, 2.4, 1.1, .7, '#e5e7eb'), box(z.x - 5.4, 1.12, z.z, 2.6, .05, .85, '#a87938'));
      }
    }
    for (const id of Object.keys(plan.seats)) {
      const s = plan.seats[id], dz = s.z + .6;
      parts.push(box(s.x, .745, dz, 1.4, .05, .7, '#e8e1d5'), box(s.x - .66, .36, dz, .05, .72, .62, '#9ca3af'), box(s.x + .66, .36, dz, .05, .72, .62, '#9ca3af'));
      parts.push(box(s.x, 1.03, dz + .12, .62, .37, .03, '#1f2937'), box(s.x, .83, dz + .14, .06, .14, .05, '#374151'), box(s.x, .775, dz + .14, .22, .02, .14, '#374151'));
      parts.push(box(s.x - .05, .78, dz - .1, .42, .015, .13, '#d1d5db'), box(s.x + .4, .8, dz - .05, .08, .1, .08, '#f8fafc'));
      // Chair behind the desk.
      parts.push(box(s.x, .46, s.z, .5, .08, .48, '#2b3442'), box(s.x, .8, s.z - .26, .48, .58, .06, '#2b3442'), cyl(s.x, .23, s.z, .03, .42, '#6b7280'), box(s.x, .03, s.z, .55, .04, .08, '#4b5563'), box(s.x, .03, s.z, .08, .04, .55, '#4b5563'));
    }
    statics = bake(parts);
  }

  // --- camera ---
  const cam = {yaw:0, pitch:.92, dist:30, tx:0, tz:8, goal:null};
  let vp = I(), eye = [0, 0, 0];
  function camera(w, h) {
    if (cam.goal) {
      const g = cam.goal, f = .14;
      cam.tx += (g.tx - cam.tx) * f; cam.tz += (g.tz - cam.tz) * f; cam.dist += (g.dist - cam.dist) * f;
      if (Math.abs(g.tx - cam.tx) + Math.abs(g.tz - cam.tz) + Math.abs(g.dist - cam.dist) < .02) cam.goal = null;
    }
    const cp = Math.cos(cam.pitch);
    eye = [cam.tx + Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist];
    const f = 1 / Math.tan(.42), aspect = w / h, near = .5, far = 200;
    const proj = new Float32Array([f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) / (near - far),-1, 0,0,2 * far * near / (near - far),0]);
    const at = [cam.tx, 0, cam.tz];
    let zx = eye[0] - at[0], zy = eye[1] - at[1], zz = eye[2] - at[2]; const zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
    let xx = zz, xy = 0, xz = -zx; const xl = Math.hypot(xx, xz) || 1; xx /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const view = new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1]);
    vp = mul(proj, view);
  }
  const project = (x, y, z, w, h) => { const q = xf(vp, x, y, z); return q[3] <= 0 ? null : {x:(q[0] / q[3] * .5 + .5) * w, y:(-q[1] / q[3] * .5 + .5) * h, depth:q[2] / q[3]}; };

  // --- people ---
  const statusColor = {running:'#22c55e', waiting:'#f97316', blocked:'#ef4444', assigned:'#3b82f6', completed:'#14b8a6', available:'#94a3b8', needs_qualification:'#a78bfa', not_verified:'#a78bfa'};
  const grey = c => mix(c, '#9ca3af', .65);
  let drawList = [];
  const part = (kind, m, color, lit = 0) => drawList.push([kind, m, color, lit]);
  function person(c, look, base, pose, sec, dim) {
    const col = x => dim ? grey(x) : x;
    const skin = look.skin, top = col(look.top), bottom = col(look.bottom), hair = look.hair;
    const seated = pose.seated, walk = pose.moving ? Math.sin(sec * 7.5) : 0;
    const hipY = seated ? .5 : .9;
    const w = look.gender === 'woman';
    // Legs: thigh + shin per side.
    for (const side of [-1, 1]) {
      const swing = seated ? -Math.PI / 2 : walk * .45 * side;
      let m = RX(T(base, side * .1, hipY, 0), swing);
      part('cyl', S(T(m, 0, -.21, 0), .14, .44, .14), look.skirt ? skin : bottom);
      m = T(m, 0, -.43, 0);
      const knee = seated ? Math.PI / 2 : Math.max(0, -walk * side) * .5;
      m = RX(m, knee);
      part('cyl', S(T(m, 0, -.2, 0), .12, .42, .12), look.skirt ? mix(skin, '#1f2937', .35) : bottom);
      part('box', S(T(m, 0, -.43, .05), .12, .07, .24), '#1f2937');
    }
    if (look.skirt) part('cyl', S(T(base, 0, hipY - (seated ? .02 : .18), seated ? .1 : 0), .4, seated ? .16 : .42, seated ? .5 : .32), bottom);
    else part('box', S(T(base, 0, hipY + .03, 0), .34, .14, .22), bottom);
    // Torso, shirt front, team badge.
    const sw = w ? .36 : .42, ty = hipY + .32;
    part('box', S(T(base, 0, ty, 0), sw, .52, .24), look.blazer ? col('#1f2937') : top);
    if (look.blazer) part('box', S(T(base, 0, ty + .08, .121), .12, .34, .01), top);
    part('box', S(T(base, sw / 2 - .1, ty + .1, .125), .06, .08, .01), dim ? '#9ca3af' : api.teamColor(c.team));
    if (w) part('sph', S(T(base, 0, ty + .12, .06), .34, .2, .22), look.blazer ? col('#1f2937') : top);
    // Arms.
    const typing = c.status === 'running' && seated && !still() ? Math.sin(sec * 14 + base[12]) * .06 : 0;
    for (const side of [-1, 1]) {
      const a = seated ? -1.15 + typing * side : -walk * .5 * side;
      let m = RX(T(base, side * (sw / 2 + .06), ty + .22, 0), a);
      part('cyl', S(T(m, 0, -.15, 0), .1, .3, .1), look.blazer ? col('#1f2937') : top);
      m = RX(T(m, 0, -.3, 0), seated ? -.5 : -.1);
      part('cyl', S(T(m, 0, -.13, 0), .085, .26, .085), look.blazer ? col('#1f2937') : top);
      part('sph', S(T(m, 0, -.29, 0), .09, .1, .09), skin);
    }
    // Neck, head, face, hair.
    const hy = ty + .52;
    part('cyl', S(T(base, 0, ty + .3, 0), .1, .1, .1), skin);
    const head = T(base, 0, hy, 0);
    part('sph', S(head, .23, .27, .24), skin);
    for (const side of [-1, 1]) part('sph', S(T(head, side * .055, .02, .115), .035, .035, .02), '#1f2937');
    part('box', S(T(head, 0, -.06, .118), .06, .012, .01), mix(skin, '#7f1d1d', .45));
    if (look.glasses) { for (const side of [-1, 1]) part('box', S(T(head, side * .055, .02, .126), .07, .05, .01), '#111827'); part('box', S(T(head, 0, .03, .126), .04, .01, .01), '#111827'); }
    if (look.beard) part('sph', S(T(head, 0, -.07, .05), .2, .14, .17), hair);
    const cap = (sx, sy, sz, oy, oz) => part('sph', S(T(head, 0, oy, oz), sx, sy, sz), hair);
    switch (look.hairStyle) {
      case 'long': cap(.25, .2, .26, .06, -.01); part('box', S(T(head, 0, -.12, -.07), .25, .34, .1), hair); break;
      case 'bob': cap(.26, .24, .27, .03, -.01); break;
      case 'bun': cap(.245, .18, .255, .07, -.01); part('sph', S(T(head, 0, .1, -.13), .12, .12, .12), hair); break;
      case 'ponytail': cap(.245, .18, .255, .07, -.01); part('cyl', S(RX(T(head, 0, -.04, -.14), .3), .07, .26, .07), hair); break;
      case 'buzz': cap(.238, .13, .25, .08, -.005); break;
      case 'side': cap(.245, .15, .255, .08, -.01); part('box', S(T(head, .05, .14, .03), .14, .04, .16), hair); break;
      case 'curly': cap(.26, .17, .27, .09, -.01); break;
      default: cap(.24, .15, .25, .085, -.01);
    }
    // Status marker floating above the head.
    const spin = still() ? 0 : sec * 1.6;
    part('gem', S(RY(T(base, 0, hy + .42 + (still() ? 0 : Math.sin(sec * 2 + base[12]) * .03), 0), spin), .16, .22, .16), statusColor[c.status] ?? '#94a3b8', 1);
  }

  // --- overlay buttons (accessible picking and labels) ---
  const buttons = new Map();
  const zoneButtons = new Map();
  function personButton(c) {
    let b = buttons.get(c.id);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.className = 'p3';
      b.dataset.id = c.id;
      const label = document.createElement('span'); label.className = 'p3-label'; b.append(label);
      const tag = document.createElement('span'); tag.className = 'p3-tag'; b.append(tag);
      b.addEventListener('click', () => api.select(c.id));
      overlay.append(b); buttons.set(c.id, b);
    }
    return b;
  }

  // --- frame ---
  let raf = 0, visible = true, dirty = true, routes = new Map();
  function resize() {
    const dpr = api.settings().low ? 1 : Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2);
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    return [w, h];
  }
  function draw(now) {
    const state = api.state();
    if (!state || !plan) return;
    const [w, h] = resize();
    if (!w || !h) return;
    camera(w, h);
    const opts = api.settings(), night = opts.light === 'night';
    const sec = still() ? 0 : now / 1000;
    const [r, g, bl] = rgb(night ? '#0a101c' : '#d7dee8');
    gl.uniform1f(u.night, night ? 1 : 0);
    gl.uniform1f(u.lit, 0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(r, g, bl, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.vp, false, vp);
    gl.uniform1f(u.alpha, 1);
    gl.uniform3f(u.tint, 1, 1, 1);
    gl.uniformMatrix4fv(u.m, false, I());
    gl.uniformMatrix3fv(u.nm, false, new Float32Array([1,0,0, 0,1,0, 0,0,1]));
    bind(statics); gl.drawArrays(gl.TRIANGLES, 0, statics.count);
    drawList = [];
    const shadows = [], placed = [];
    const selected = api.selected();
    for (const c of state.colleagues) {
      const seat = plan.seats[c.id];
      if (!seat) continue;
      const look = personLook(c.id);
      const motion = api.motion(c);
      let pose = {at:seat, moving:false, heading:0, away:false};
      if (motion && !still()) {
        const key = c.id + '>' + motion.target;
        if (!routes.has(key)) routes.set(key, route3d(plan, c.id, motion.target === 'owner' || !plan.seats[motion.target] ? 'owner' : motion.target));
        let ph = 0; for (const ch of c.id) ph = (ph * 31 + ch.charCodeAt(0)) % 997;
        pose = walkAt(routes.get(key), sec + ph / 37, 1.1);
      }
      const seated = !pose.away;
      const heading = pose.heading == null ? (motion?.target === 'owner' ? Math.PI : 0) : pose.heading;
      const base = RY(T(I(), pose.at.x, 0, pose.at.z), seated ? 0 : heading);
      const dim = c.status === 'not_verified' || c.status === 'needs_qualification';
      person(c, look, base, {seated, moving:pose.moving}, sec, dim);
      // The monitor glows while the role is running recorded work.
      const glow = c.status === 'running' ? (night ? '#7dd3fc' : '#60a5fa') : c.status === 'blocked' ? '#f87171' : night ? '#1e293b' : '#0f172a';
      part('box', S(T(I(), seat.x, 1.03, seat.z + .705), .56, .31, .01), glow, c.status === 'running' || c.status === 'blocked' || night ? 1 : 0);
      shadows.push([pose.at.x, pose.at.z, selected === c.id]);
      placed.push([c, pose.at.x, seated ? 1.05 : 1.25, pose.at.z]);
    }
    // Owner at the reception desk.
    const ownerLook = {gender:'man', skin:'#c98d66', hair:'#1c1410', hairStyle:'short', top:'#f1f5f9', bottom:'#1f2937', blazer:true, skirt:false, glasses:false, beard:true};
    person({id:'owner', team:'', status:state.stats.waitingOnYou ? 'waiting' : 'available'}, ownerLook, T(I(), plan.owner.x, 0, plan.owner.z - .25), {seated:true, moving:false}, sec, false);
    for (const [kind, m, color, lit] of drawList) {
      bind(unit[kind]);
      gl.uniform1f(u.lit, lit);
      const cc = rgb(color);
      gl.uniform3f(u.tint, cc[0], cc[1], cc[2]);
      gl.uniformMatrix4fv(u.m, false, m);
      gl.uniformMatrix3fv(u.nm, false, normalMat(m));
      gl.drawArrays(gl.TRIANGLES, 0, unit[kind].count);
    }
    gl.uniform1f(u.lit, 0);
    // Soft contact shadows and the selection ring.
    gl.enable(gl.BLEND); gl.depthMask(false);
    bind(unit.cyl);
    for (const [x, z, sel] of shadows) {
      const m = S(T(I(), x, .02, z), sel ? 1.1 : .8, .01, sel ? 1.1 : .8);
      const cc = sel ? rgb(api.accent()) : [0, 0, 0];
      gl.uniform3f(u.tint, cc[0], cc[1], cc[2]); gl.uniform1f(u.alpha, sel ? .55 : .18);
      gl.uniformMatrix4fv(u.m, false, m); gl.uniformMatrix3fv(u.nm, false, normalMat(m));
      gl.drawArrays(gl.TRIANGLES, 0, unit.cyl.count);
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
    // Overlay: a hit target per person, sized to the projected body, and zone names.
    const seen = new Set();
    for (const [c, x, y, z] of placed) {
      const p = project(x, y, z, w, h), q = project(x, y + 1, z, w, h);
      const b = personButton(c);
      seen.add(c.id);
      if (!p || !q || p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) { b.hidden = true; continue; }
      const size = Math.max(18, Math.min(56, Math.abs(p.y - q.y) * 1.1));
      b.hidden = false;
      b.style.transform = `translate(${(p.x - size / 2).toFixed(1)}px,${(p.y - size / 2).toFixed(1)}px)`;
      b.style.width = b.style.height = size.toFixed(0) + 'px';
      b.style.zIndex = String(1000 - Math.round(p.depth * 900));
      const name = api.nameOf(c), st = api.statusLabel(c.status), going = api.going(c);
      const label = [name, st, going].filter(Boolean).join(' · ');
      if (b.getAttribute('aria-label') !== label) { b.setAttribute('aria-label', label); b.title = label; b.firstChild.textContent = name; }
      // Floating work tag for roles that are active now; text is the recorded status and task.
      const active = ['running', 'waiting', 'blocked'].includes(c.status);
      const tagText = active ? [st, api.headline(c)].filter(Boolean).join(' · ') : '';
      if (b.lastChild.textContent !== tagText) b.lastChild.textContent = tagText;
      b.lastChild.className = 'p3-tag t-' + c.status;
      b.lastChild.hidden = !active;
      b.classList.toggle('labels', opts.labels && size >= 30);
      b.classList.toggle('sel', selected === c.id);
    }
    for (const [id, b] of buttons) if (!seen.has(id)) { b.remove(); buttons.delete(id); }
    for (const zn of plan.zones) {
      const b = zoneButtons.get(zn.id);
      const p = project(zn.x, zn.id === 'all' ? 2 : 1.6, zn.z - zn.d / 2 + .2, w, h);
      if (!b) continue;
      if (!p) { b.hidden = true; continue; }
      b.hidden = false;
      b.style.transform = `translate(calc(${p.x.toFixed(1)}px - 50%),${(p.y - 14).toFixed(1)}px)`;
      b.style.zIndex = String(2000 - Math.round(p.depth * 900));
    }
    dirty = false;
  }
  const animating = () => !still() || cam.goal || drag;
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden || canvas.closest('[hidden]')) return;
    draw(now);
    if (animating()) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  // --- input: drag to orbit, buttons and keys to zoom ---
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = {x:e.clientX, y:e.clientY, yaw:cam.yaw, pitch:cam.pitch}; canvas.setPointerCapture(e.pointerId); kick(); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    cam.yaw = drag.yaw - (e.clientX - drag.x) * .006;
    cam.pitch = Math.max(.35, Math.min(1.35, drag.pitch + (e.clientY - drag.y) * .004));
    kick();
  });
  const end = () => { drag = null; kick(); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : .89); }, {passive:false});
  function zoom(f) { cam.goal = null; cam.dist = Math.max(6, Math.min(60, cam.dist * f)); kick(); }
  canvas.addEventListener('keydown', e => {
    const k = {ArrowLeft:() => cam.yaw += .12, ArrowRight:() => cam.yaw -= .12, ArrowUp:() => cam.pitch = Math.min(1.35, cam.pitch + .06),
      ArrowDown:() => cam.pitch = Math.max(.35, cam.pitch - .06), '+':() => zoom(.85), '=':() => zoom(.85), '-':() => zoom(1.18)}[e.key];
    if (!k) return;
    e.preventDefault(); k(); kick();
  });
  for (const [id, f] of [['zoom-in', .8], ['zoom-out', 1.25]]) document.getElementById(id)?.addEventListener('click', () => zoom(f));
  document.getElementById('view-reset')?.addEventListener('click', () => { cam.yaw = 0; cam.pitch = .92; overview(); });
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  addEventListener('resize', kick);
  reduce.addEventListener?.('change', kick);
  // On a lost context, hand back to 2D with a fresh canvas so 3D can start again.
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = 0; plan = null; overlay.replaceChildren(); canvas.replaceWith(canvas.cloneNode()); api.lost(); });

  function overview() {
    const b = plan.bounds, portrait = wrap.clientHeight > wrap.clientWidth;
    cam.goal = {tx:(b.minX + b.maxX) / 2, tz:(b.minZ + b.maxZ) / 2 + 1, dist:portrait ? 54 : 34};
    kick();
  }
  function focus(id) {
    if (!plan) return;
    if (id === 'all') return overview();
    const z = plan.zones.find(x => x.id === id);
    if (z) { cam.goal = {tx:z.x, tz:z.z - .3, dist:wrap.clientHeight > wrap.clientWidth ? 17 : 13}; kick(); }
  }
  function update() {
    const state = api.state();
    if (!state) return;
    const key = api.teams.map(t => t.id).join() + '|' + state.colleagues.map(c => c.team + ':' + c.id).join();
    if (key !== layoutKey) {
      layoutKey = key;
      plan = layout3d(api.teams, state.colleagues);
      routes = new Map();
      buildStatic();
      for (const b of zoneButtons.values()) b.remove();
      zoneButtons.clear();
      for (const zn of plan.zones) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'z3'; b.textContent = api.zoneName(zn.id);
        b.style.setProperty('--room', zn.color);
        b.addEventListener('click', () => api.move(zn.id));
        overlay.append(b); zoneButtons.set(zn.id, b);
      }
      if (!cam.goal && cam.tz === 8) { const b = plan.bounds; cam.tx = (b.minX + b.maxX) / 2; cam.tz = (b.minZ + b.maxZ) / 2 + 1; cam.dist = wrap.clientHeight > wrap.clientWidth ? 54 : 34; }
    }
    for (const [id, b] of zoneButtons) b.setAttribute('aria-pressed', String(api.room() === id));
    dirty = true; kick();
  }
  return {update, focus, kick, redraw:() => { dirty = true; kick(); }, focusPerson:id => buttons.get(id)?.focus()};
}
