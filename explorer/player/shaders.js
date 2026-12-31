// All the shaders. The light is the same sum in each, and the same as in engine/kit/daylight.py. One shader does all solid things; `ground` finds out by itself what it's made of.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DArrayShadow; precision highp samplerCube;
layout(std140) uniform Frame {
  mat4 view;            // from the world, seen from the eye, to the screen
  mat4 sunMap[4];       // from there to each of the four shadow maps, 0 to 1
  vec4 eye;             // w: the time
  vec4 sun;             // towards it. w: 1 over the size of a shadow map
  vec4 power;           // its light. w: exposure
  vec4 haze;            // w: how far you see
  vec4 hazeSun;         // w: 1 while a mirror is being drawn: light as it is, and not as a film shows it
  vec4 texel;           // how wide one dot of each shadow map is, in metres
  vec4 more;            // x: how blurred a mirror can be, y: how much of the new mirror, z: 1 over the picture's width, w: over its height
};
`;
// Light from the sky is blue, and in the shade there's no other. An eye gets used to that and a camera is set for it, so grey-green walls don't turn blue: a third of the colour goes, and none of the light
const EASED = `vec3 eased(vec3 a) { return mix(vec3(dot(a, vec3(.25, .62, .13))), a, .62); }
`;
export const TONE = `
vec3 tone(vec3 x) {
  if (hazeSun.w > .5) return min(x, vec3(200.));
  x *= power.w;
  const mat3 A = mat3(.842479, .0423282, .0423756, .0784336, .878468, .0784336, .0792237, .0791661, .879142);
  const mat3 B = mat3(1.19688, -.0528969, -.0529716, -.0980209, 1.15190, -.0980435, -.0990297, -.0989612, 1.15107);
  vec3 v = clamp((log2(max(A * x, 1e-10)) + 12.47393) / 16.5, 0., 1.), w = v * v, q = w * w;
  v = 15.5 * q * w - 40.14 * q * v + 31.96 * q - 6.868 * w * v + .4298 * w + .1191 * v - .00232;
  v = pow(max(v, 0.), vec3(1.22));
  v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, 1.14);
  return clamp(B * v, 0., 1.);
}
vec3 air(vec3 d) { float m = max(dot(d, sun.xyz), 0.), k = m * m; return haze.rgb + hazeSun.rgb * k * k * m; }
`;
// the sun: the finest map that has this spot. What's between two maps is mixed, so that no line shows
const SHADE = `
uniform sampler2DArrayShadow shade;
const vec2 DISC[8] = vec2[8](vec2(.35, .1), vec2(-.42, .55), vec2(.1, -.62), vec2(-.75, -.2), vec2(.72, .62), vec2(.8, -.5), vec2(-.35, -.9), vec2(-.1, .95));
float one(int k, vec3 p, vec3 n, float turn, int m) {
  float t = texel[k]; vec3 q = (sunMap[k] * vec4(p + n * t * 1.4, 1.)).xyz; float c = cos(turn), s = sin(turn), v = 0.; mat2 r = mat2(c, s, -s, c) * sun.w * 1.6;
  for (int i = 0; i < m; i++) v += texture(shade, vec4(q.xy + r * DISC[i], float(k), q.z)); return v / float(m);
}
float sunny(vec3 p, vec3 n, float turn) {
  for (int k = 0; k < 4; k++) { vec3 q = abs((sunMap[k] * vec4(p, 1.)).xyz - .5); float e = max(q.x, q.y); if (e < .49 && q.z < .5) { int m = TAPS; float v = one(k, p, n, turn, k == 0 ? m : (m + 1) / 2); if (k < 3 && e > .46) v = mix(v, one(k + 1, p, n, turn, 2), (e - .46) / .03); return v; } }
  return 1.;
}`;
const OCT = `vec3 oct(vec2 e) { vec3 n = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y); if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.); return normalize(n); }`;
const SIX = `layout(location=6) in vec4 i0; layout(location=7) in vec4 i1; layout(location=8) in vec4 i2;
layout(location=9) in vec4 e0; layout(location=10) in vec4 e1; layout(location=11) in vec4 e2; layout(location=12) in vec4 e3; layout(location=13) in vec4 e4; layout(location=14) in vec4 e5; layout(location=15) in vec2 i3;`;
const LEAF = `
vec3 far(vec3 base, vec3 N, float open, vec3 amb, vec3 w, float vis) {
  float z = length(w); vec3 v = -w / z; float nl = dot(N, sun.xyz); vis *= .25 + .75 * smoothstep(-.4, .6, nl); open *= open * .8 + .2;
  vec3 l = base * .3183 * ((power.rgb * max(nl, 0.) * vis + amb * open) * .62 + vec3(1.5, 1.35, .5) * .09 * (power.rgb * max(-nl, 0.) * vis + amb * open * .45));
  return tone(mix(l, air(-v), 1. - exp(-z / haze.w))); }`;

// places come in as they are on the map, and go on from the eye, so that small numbers stay exact
export const thingV = (o = {}) => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec2 aN; layout(location=3) in vec4 aC; layout(location=4) in vec4 aL; layout(location=5) in uvec4 aM;
${o.copies ? SIX + "uniform float high; // of the shape itself, if it has a crown. How deep in it a corner is, aL.a says" : ""}
out vec2 vUV; out vec3 vN; out vec3 vAmb; out vec4 vC; out vec3 vP; out float vO; out vec2 vS; /* which picture and which sort: the same at all three corners. Never "flat": Safari's graphics on Apple's chips break down on that with big meshes */
#define vM ivec2(aM.xy)
${OCT}
${EASED}
void main() {
  vec3 n = oct(aN), l = aL.rgb * aL.rgb * 24.;
  ${o.copies ? `vec4 q = vec4(aP, 1.); if (high > 0. && aL.r < .998) q.xyz -= n * aL.r * aL.r * (1. - floor(i3.y) / 16.); /* limbs as thick as this tree's trunk asks for: aL.r says how thick each is */ vec3 w = vec3(dot(i0, q), dot(i1, q), dot(i2, q)) - eye.xyz, a = vec3(i0.x, i1.x, i2.x), c = vec3(i0.y, i1.y, i2.y), d = vec3(i0.z, i1.z, i2.z);
  vN = normalize(a * n.x / dot(a, a) + c * n.y / dot(c, c) + d * n.z / dot(d, d));
  // a leaf is seen from either side, and shows the light of that side: from below, what comes from below
  vec3 nl = aM.y == 3u && dot(vN, w) > 0. ? -vN : vN, s = nl * nl, e = s.x * (nl.x > 0. ? e0.rgb * e0.rgb : e3.rgb * e3.rgb) + s.y * (nl.y > 0. ? e1.rgb * e1.rgb : e4.rgb * e4.rgb) + s.z * (nl.z > 0. ? e2.rgb * e2.rgb : e5.rgb * e5.rgb); float in_ = mix(i3.x, fract(i3.y), smoothstep(.1, .5, aP.y / max(high, 1.))); l = e * 24. * (high > 0. ? aL.r < .998 ? in_ * (.45 + .55 * aL.a) : mix(in_, 1., aL.a * aL.a) : in_ * aL.a); /* a limb is in the shade of all the crown over it */` : `vec3 w = aP - eye.xyz; vN = n;`}
  ${o.ground ? "if (aC.a > 0.) w.y += length(w) * .0007;" : ""}
  vP = w; vAmb = eased(l); vO = aL.a; vUV = aUV; vS = vec2(aM.xy); vC = vec4(aC.rgb * aC.rgb * 4., aC.a);
  ${o.copies ? "{ vec3 k = vM.y == 3 ? vec3(e0.a, e1.a, e2.a) : vec3(e3.a, e4.a, e5.a); vC.rgb *= k * k * 4.; }" : ""}
  // a wire far off is never thinner than a dot, but lets the more of what's behind it through
  if (aM.y == 7u) { float r = length(w) * more.w * 1.1; w += vN * max(r - .012, 0.); vP = w; vO = clamp(.012 / max(r, .012) * 1.3, .12, 1.); } gl_Position = view * vec4(w, 1.);
}`;

export const thingF = (o = {}) => HEAD + `
in vec2 vUV; in vec3 vN; in vec3 vAmb; in vec4 vC; in vec3 vP; in float vO; in vec2 vS;
#define vM ivec2(vS + .5)

uniform sampler2DArray colour, bumps; uniform sampler2D grime, close; uniform samplerCube mirror, mirrorOld; uniform vec4 kinds[32]; // each material's metres, how it weathers (blotches, streaks)
${o.ground ? "uniform sampler2D soft, land; uniform vec4 tile; uniform vec3 means[32]; uniform float lush; /* are there blades on the grass? */" : ""}
layout(location=0) out vec4 o;
${EASED}
${TONE}
#define TAPS 7
${SHADE}
// which way the picture lies on the surface, from how both change on the screen
mat3 lie(vec3 N, vec3 p, vec2 uv) { vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(uv), d = dFdy(uv); vec3 e = cross(b, N), f = cross(N, a), T = e * c.x + f * d.x, B = e * c.y + f * d.y; return mat3(T, B, N * sqrt(max(max(dot(T, T), dot(B, B)), 1e-20))); }
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// The room behind a window: a box some 4 m wide and deep, that our look goes into. day: the light that falls on the window from outside. Every room has its own walls, and some have curtains
float dice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 room(vec3 w, vec3 v, vec3 N, vec3 day, vec3 tone_) {
  vec3 X = normalize(vec3(N.z, 0., -N.x)); vec2 size = vec2(4.2, 2.9); vec3 d = vec3(-dot(v, X), -v.y, dot(v, N)); d.z = max(d.z, .05); vec2 p = vec2(dot(w, X), w.y - .35), id = floor(p / size), q = p - id * size; float side = dot(w, N);
  vec3 seed = vec3(id, floor(side * .5 + .25)); float a = dice(seed), b = dice(seed + 3.1), deep = 3.2 + 2.4 * b; vec3 e = 1. / d; float tx = (d.x > 0. ? size.x - q.x : -q.x) * e.x, ty = (d.y > 0. ? size.y - q.y : -q.y) * e.y, tz = deep * e.z, t = min(min(tx, ty), tz); vec3 h = vec3(q, 0.) + d * t;
  vec3 wall = mix(vec3(.5, .46, .38), vec3(.36, .4, .41), a) * (.7 + .5 * b), c = t == tz ? wall : t == tx ? wall * .8 : d.y > 0. ? vec3(.62) : vec3(.2, .135, .085);
  // something dark stands along the back, and a picture hangs over it
  if (t == tz) { float f = step(h.y, .75 + .5 * a) * step(abs(h.x - size.x * (.3 + .4 * b)), .9); c = mix(c, vec3(.09, .07, .055) * (1. + a), f); vec2 g = abs(vec2(h.x - size.x * (.35 + .3 * a), h.y - 1.75)); if (g.x < .45 && g.y < .3) c = mix(vec3(.3, .22, .16), vec3(.12, .2, .24), b); }
  // light comes in at the window and gets less with every metre
  vec3 l = c * day * .3183 * (.34 / (1. + h.z * h.z * .3) + .02);
  // curtains hang close behind the glass, at the sides of the room's window
  if (a > .45) { float o = abs(q.x + d.x * .12 * e.z - size.x * .5) / size.x, open = .22 + .2 * b, fold = .8 + .2 * sin((q.x + d.x * .12 * e.z) * 38.); if (o > open) l = mix(vec3(.62, .58, .5), vec3(.42, .46, .5), b) * day * .3183 * .3 * fold; }
  return l * mix(vec3(1.), tone_ / max(dot(tone_, vec3(.333)), .001), .25);
}
void main() {
  vec3 N0 = normalize(vN), v = -vP, w = vP + eye.xyz; float far = length(v); v /= far;
  float open = 1.; vec3 base, N; float rough; int sort = 0; vec3 amb = vAmb;
  int lay = vM.x; sort = vM.y; vec4 b = texture(bumps, vec3(vUV, lay)); vec3 c = texture(colour, vec3(vUV, lay)).rgb; vec4 kind = kinds[lay];
  float coat = step(.002, vC.a), wear = coat * clamp((vC.a * 1.7 - b.a * .8 - .12) * 6., 0., 1.); base = mix(c * mix(vC.rgb, vec3(1.), coat), vC.rgb, wear);
  vec2 g = vUV * kind.x; base *= (1. + (texture(grime, g / vec2(17., 13.)).r - .5) * kind.y * 1.6) * (1. + (texture(grime, g / vec2(5.3, 23.)).g - .5) * kind.z * 1.6);
  if (sort == 3) { if (!gl_FrontFacing) N0 = -N0; base *= .84; open = vO; }
  float seen = 0.;
  if (sort == 4) { // a wall from afar: a window in the middle of each square, as sharp as the picture allows, and only their mean where they're too small to see
    base = vC.rgb * (1. + (texture(grime, vUV * vec2(.17, .25)).r - .5) * .5); vec2 e = max(fwidth(vUV), 1e-4), f = fract(vUV) - vec2(.5, .53), id = floor(vUV), q; float big = .5 * sqrt(min(vC.a, .8)); q = clamp((vec2(big * .95, big * 1.05) - abs(f)) / e + .5, 0., 1.); float blurred = clamp(max(e.x, e.y) * 2.2 - .5, 0., 1.), in_ = step(0., vUV.y) * step(.012, vC.a); seen = mix(q.x * q.y, vC.a, blurred) * in_;
    float d = fract(sin(dot(id + floor(vP.x + eye.x + vP.z + eye.z) * 0., vec2(12.9898, 78.233)) + vC.a * 40.) * 43758.5453); vec3 room = mix(vec3(.018, .02, .022), vec3(.24, .22, .18), step(.68, d)); base = mix(base, mix(room, vec3(.07), blurred), seen); b = vec4(.5, .5, mix(.9, .08, seen), 0.); }
  vec2 xy = b.xy * 2. - 1.; mat3 T = lie(N0, vP, vUV); N = dot(T[2], T[2]) < 1e-19 ? N0 : normalize(T * vec3(xy * (sort == 1 || sort == 2 ? .5 : 1.), sqrt(max(1. - dot(xy, xy), .01)))); rough = sort == 1 || sort == 2 ? .03 : b.z;
  ${o.ground ? `
  // the ground has its light on a sheet of its own; and what grows or lies loose takes its tone from the photo, blurred as that is, so that no two lawns are the same green
  vec2 at = (w.xz - tile.xy) / 400.; amb = texture(soft, (at * 200. + .5) / 201.).rgb; amb = eased(amb * amb * 24.);
  vec3 y = texture(land, (at * tile.z + tile.w) / (tile.z + 2. * tile.w)).rgb * 255.; vec2 cc = y.yz - 128.; cc = sign(cc) * 127. / 16. * .5 * (exp(abs(cc) / 127. * 3.4667) - exp(-abs(cc) / 127. * 3.4667)); vec3 photo = clamp(vec3(y.x + 1.402 * cc.y, y.x - .344 * cc.x - .714 * cc.y, y.x + 1.772 * cc.x) / 255., 0., 1.); photo *= photo * (photo * .305 + .682) + .0125;
  // shade in the photo is blue, and that's the photo's own evening, not the ground's
  float tone_ = dot(photo, vec3(.3, .6, .1)); photo = max(photo, vec3(.03)); photo.b = min(photo.b, photo.g * (kind.w > .7 ? .24 : .7)); photo.r = clamp(photo.r, photo.g * .62, photo.g * 1.5); photo *= max(tone_, .055) / max(dot(photo, vec3(.3, .6, .1)), .01);
  if (kind.w > 0. && coat < .5) base = mix(base, photo * .85 * base / max(means[lay], vec3(.01)), kind.w); base *= 1. + (texture(grime, w.xz / 61.).g - .5) * .3;
  // close by there are real blades on it (grassV), and between those it's dark
  if (kind.w > .7 && coat < .5) base *= vec3(.84, .82, .8) * mix(vec3(1.), mix(vec3(.42, .5, .4), vec3(1.), smoothstep(8., 22., length(vP))), lush);
  if (sort == 6) { vec2 r0 = texture(bumps, vec3(w.xz / 9. + eye.w * vec2(.012, .007), lay)).xy + texture(bumps, vec3(w.zx / 6.3 - eye.w * vec2(.009, .011), lay)).xy - 1.; N = normalize(vec3(r0.x * .3, 1., r0.y * .3)); base = vec3(.018, .034, .032); rough = .04; }` : ""}
  // what's too close by for the field of light: worked out from the picture itself
  float near = hazeSun.w > .5 ? 1. : texture(close, gl_FragCoord.xy * more.zw).r; ${o.copies ? "" : "amb *= near;"}
  float turn = noise(gl_FragCoord.xy) * 6.28, vis = sunny(vP, N0, turn), nl = dot(N, sun.xyz), n0 = dot(N0, sun.xyz); if (sort == 3) vis *= .35 + .65 * open;
  float lit = max(nl, 0.) * vis * smoothstep(-.02, .06, n0);
  amb *= max(1. + dot(N - N0, vec3(-.38, .75, -.12)), .3);
  vec3 light = base * (power.rgb * lit + amb) * .3183;
  if (sort == 1 && hazeSun.w < .5) light = room(w, v, N0, amb + power.rgb * lit * .5, vC.rgb);
  if (sort == 3) light = light * .62 + base * vec3(1.5, 1.35, .5) * .09 * .3183 * (power.rgb * max(-nl, 0.) * vis + amb * .5);
  bool pane = sort == 1 || sort == 2; float nv = max(dot(N, v), 1e-3), f0 = pane ? .074 : .04, a_ = max(rough * rough, .003), edge = max(1. - rough, f0) - f0, fr = f0 + edge * mix(${o.ground ? "edge" : ".75"}, 1., step(rough, .05)) * pow(1. - nv, 5.);
  vec3 h = normalize(v + sun.xyz); float nh = max(dot(N, h), 0.), dd = nh * nh * (a_ * a_ - 1.) + 1., k = a_ * .5, s = a_ * a_ / (3.14159 * dd * dd) * .25 / ((nv * (1. - k) + k) * (max(nl, 0.) * (1. - k) + k)) * (f0 + (1. - f0) * pow(1. - max(dot(v, h), 0.), 5.)); if (sort == 3) { s *= .3; fr *= .35; }
  vec3 env = vec3(0.); if (hazeSun.w > .5) env = air(vec3(0., 1., 0.)); else if (rough < .8) { vec3 r = reflect(-v, N); float lod = rough * more.x; env = textureLod(mirror, r, lod).rgb; if (more.y < 1.) env = mix(textureLod(mirrorOld, r, lod).rgb, env, more.y); }
  float dull = clamp(dot(amb, vec3(.3)) * .11, 0., 1.); if (pane) dull = mix(dull, 1., .5);
  // what's rough mirrors all that it sees at once, and that's the light it gets anyway: so grass in the shade doesn't shine like the horizon
  ${o.ground ? "if (kind.w > 0.) fr *= .35;" : "if (kind.w < 0.) { fr *= .5; s *= .3; } /* slates are rough: under a white sky a roof stays dark */"}
  float wide = smoothstep(.35, .8, rough); env = mix(env * dull, amb * .3183, wide); dull = 1.;
  light = light * (1. - fr) + env * fr * dull + power.rgb * min(s, 60.) * lit;
  o = vec4(tone(mix(light, air(-v), 1. - exp(-far / haze.w))), sort == 7 ? vO : 1.);
  ${o.show ? `if (hazeSun.w < .5) o = vec4(${o.show}, 1.);` : ""} // ?show=base, amb/20., vec3(near), env*fr, N*.5+.5: one part of the sum by itself, to find what's wrong
}`;

// leaves and twigs: there are so many of them, one over the other, that each dot has to be cheap. One colour, one shadow, what shines through, and no pictures but the bark's
export const leafF = (o = {}) => HEAD + `
in vec2 vUV; in vec3 vN; in vec3 vAmb; in vec4 vC; in vec3 vP; in float vO; in vec2 vS;
#define vM ivec2(vS + .5)
uniform sampler2DArray colour; uniform vec3 means[32]; layout(location=0) out vec4 o;
${TONE}
#define TAPS 3
${SHADE}
void main() {
  vec3 N = normalize(vN); bool leaf = vM.y == 3; if (leaf && !gl_FrontFacing) N = -N; float far = length(vP), nl = dot(N, sun.xyz), open = leaf ? vO : 1.;
  vec3 base = vC.rgb * (leaf ? means[vM.x] * .84 : far < 25. ? texture(colour, vec3(vUV, vM.x)).rgb : means[vM.x]);
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.28, vis = sunny(vP, N, turn) * (.35 + .65 * open); vec3 l = base * .3183 * (power.rgb * max(nl, 0.) * vis + vAmb);
  if (leaf) { l = l * .62 + base * vec3(1.5, 1.35, .5) * .09 * .3183 * (power.rgb * max(-nl, 0.) * vis + vAmb * .5); vec3 v = -vP / far, h = normalize(v + sun.xyz); float s = pow(max(dot(N, h), 0.), 24.) * .06 * step(0., nl); l += power.rgb * s * vis + vAmb * .3183 * .04 * pow(1. - max(dot(N, v), 0.), 3.); }
  o = vec4(tone(mix(l, air(vP / far), 1. - exp(-far / haze.w))), 1.);
  ${o.leaf ? `if (hazeSun.w < .5) o = vec4(${o.leaf}, 1.);` : ""} // ?leaf=vec3(vis), vAmb/10., base, vec3(vO)
}`;

// A tuft of nine blades, worked out from its number alone. It takes its colour and light from where it stands, as the ground does
export const grassV = HEAD + `
layout(location=0) in vec4 aT; uniform sampler2D soft, land; uniform vec4 tile; uniform vec3 how; out vec3 vP; out vec3 vA; out vec3 vK; out float vH; // how: 1 is all there are, less is fewer and wider ones; how far there's any; and 9 corners to a blade that bends, or 3 to a straight one
${EASED}
float rnd(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  int m = int(how.z), b = gl_VertexID / m, k = gl_VertexID % m; float seed = floor(aT.w) * 7. + float(b) * 13.7 + aT.x * 3.1, tall = fract(aT.w), a = rnd(seed) * 6.2832, off = rnd(seed + 1.) * .09, lean = .25 + .75 * rnd(seed + 2.); vec3 at = aT.xyz - eye.xyz; float far = length(at);
  // two squares and a point: corners 0 1 2, 1 3 2, 2 3 4
  int c = m == 3 ? k * k : int[9](0, 1, 2, 1, 3, 2, 2, 3, 4)[k]; float h = c < 2 ? 0. : c < 4 ? .55 : 1., s = c == 4 ? 0. : (c & 1) == 1 ? 1. : -1.; vec2 d = vec2(cos(a), sin(a)); float high = (.034 + .03 * tall * (.5 + .5 * rnd(seed + 3.))) * smoothstep(how.y, how.y * .55, far), wide = .0026 / how.x * (1. - h * .35);
  vec3 p = at + vec3(d.x, 0., d.y) * (off + h * h * high * lean * .8) + vec3(-d.y, 0., d.x) * s * wide + vec3(0., h * high - .004, 0.);
  vec2 u = (aT.xz - tile.xy) / 400.; vec3 y = textureLod(land, (u * tile.z + tile.w) / (tile.z + 2. * tile.w), 0.).rgb * 255.; vec2 cc = y.yz - 128.; cc = sign(cc) * 127. / 16. * .5 * (exp(abs(cc) / 127. * 3.4667) - exp(-abs(cc) / 127. * 3.4667)); vec3 f = clamp(vec3(y.x + 1.402 * cc.y, y.x - .344 * cc.x - .714 * cc.y, y.x + 1.772 * cc.x) / 255., 0., 1.); f *= f * (f * .305 + .682) + .0125;
  float t = max(dot(f, vec3(.3, .6, .1)), .055); vK = mix(vec3(.078, .118, .017), vec3(.15, .135, .04), smoothstep(.72, 1., rnd(seed + 4.)) * .8) * (t / .1) * (.8 + .4 * rnd(seed + 5.));
  vA = textureLod(soft, (u * 200. + .5) / 201., 0.).rgb; vA = eased(vA * vA * 24.); vP = p; vH = h; gl_Position = view * vec4(p, 1.); }`;
export const grassF = HEAD + `
in vec3 vP; in vec3 vA; in vec3 vK; in float vH; layout(location=0) out vec4 o;
${TONE}
#define TAPS 2
${SHADE}
void main() { float vis = sunny(vP, vec3(0., 1., 0.), fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.28), far = length(vP); vec3 v = -vP / far, l = vK * .3183 * (vA * (.28 + .6 * vH) + power.rgb * vis * (.3 + .55 * vH) * (.55 + .6 * pow(max(dot(-v, sun.xyz), 0.), 3.))); o = vec4(tone(mix(l, air(-v), 1. - exp(-far / haze.w))), 1.); }`;

export const shadeV = (o = {}) => `#version 300 es
precision highp float; layout(location=0) in vec3 aP; ${o.copies ? "layout(location=6) in vec4 i0; layout(location=7) in vec4 i1; layout(location=8) in vec4 i2; layout(location=2) in vec2 aN; layout(location=4) in vec4 aL; layout(location=15) in vec2 i3; uniform float high; " + OCT : ""} uniform mat4 to; uniform vec3 from;
void main() { ${o.copies ? "vec4 q = vec4(aP, 1.); if (high > 0. && aL.r < .998) q.xyz -= oct(aN) * aL.r * aL.r * (1. - floor(i3.y) / 16.); vec3 p = vec3(dot(i0, q), dot(i1, q), dot(i2, q));" : "vec3 p = aP;"} gl_Position = to * vec4(p - from, 1.); }`;
export const shadeF = `#version 300 es
precision mediump float; void main() {}`;
// only how far things are, for what follows
export const depthV = (o = {}) => HEAD + `layout(location=0) in vec3 aP; ${o.copies ? "layout(location=6) in vec4 i0; layout(location=7) in vec4 i1; layout(location=8) in vec4 i2;" : ""}
void main() { ${o.copies ? "vec4 q = vec4(aP, 1.); vec3 p = vec3(dot(i0, q), dot(i1, q), dot(i2, q));" : "vec3 p = aP;"} gl_Position = view * vec4(p - eye.xyz, 1.); }`;

const FULL = `#version 300 es
precision highp float; uniform vec2 part; out vec2 vU, vT; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; vU = p * .5 + .5; vT = vU * part; gl_Position = vec4(p, 0., 1.); }`; // vU: where on the screen, vT: where in the picture, of which only a part may be in use
// How much of what's within some 60 cm is in the way: for each dot, slices of its surroundings and how high things rise in them, with a different turn for each of 4 x 4 dots, evened out by `calm`
export const closeV = FULL, closeF = `#version 300 es
precision highp float; in vec2 vU, vT; uniform sampler2D depth; uniform vec4 lens; uniform vec4 dots; uniform vec2 part; layout(location=0) out vec4 o; // lens: what a dot of the screen is in space at 1 m, near. dots: 1 over size, reach, a turn
float away(vec2 u) { return lens.z / max(1. - textureLod(depth, clamp(u, dots.xy * .5, 1. - dots.xy * .5) * part, 0.).r, 1e-7) ; }
vec3 spot(vec2 u) { u = (floor(u / dots.xy) + .5) * dots.xy; float z = away(u); // where that dot's middle is, or ground seen flat would turn into steps
  return vec3((u * 2. - 1.) * lens.xy * z, -z); }
void main() {
  vec3 p = spot(vU); if (-p.z > 160.) { o = vec4(1., 0., 0., 1.); return; }
  vec2 d = dots.xy; vec3 l = p - spot(vU - vec2(d.x, 0.)), r = spot(vU + vec2(d.x, 0.)) - p, b = p - spot(vU - vec2(0., d.y)), t = spot(vU + vec2(0., d.y)) - p, dx = abs(l.z) < abs(r.z) ? l : r, dy = abs(b.z) < abs(t.z) ? b : t, n = normalize(cross(dx, dy)), v = normalize(-p);
  float reach = dots.z, size = clamp(reach / (-p.z * lens.y) * .5, d.y * 2., .22), sum = 0.; ivec2 q = ivec2(gl_FragCoord.xy) & 3; float turn = (float((q.x * 5 + q.y * 7) & 15) + dots.w) / 16., jump = float((q.x * 3 + q.y * 5) & 7) / 8.;
  for (int s = 0; s < 3; s++) {
    float a = (float(s) + turn) * 1.0472; vec2 w = vec2(cos(a) * lens.y / lens.x, sin(a)) * size; vec3 way = vec3(cos(a), sin(a), 0.), side = normalize(cross(way, v)), flat_ = n - side * dot(n, side); float len = length(flat_), g = sign(dot(flat_, way - v * dot(way, v))) * acos(clamp(dot(flat_, v) / max(len, 1e-5), -1., 1.)); vec2 top = vec2(-1.);
    for (int e = 0; e < 2; e++) { float sg = e == 0 ? -1. : 1.; for (int i = 0; i < 4; i++) { float f = (float(i) + jump * .9 + .1) / 4.; vec3 c = spot(vU + w * sg * f * f) - p; float m = length(c); float over = dot(c, n) / max(m, 1e-4); top[e] = max(top[e], mix(-1., dot(c, v) / max(m, 1e-4), clamp(1.6 - m / reach * 1.6, 0., 1.) * smoothstep(.04, .16, over))); } }
    float h0 = -acos(clamp(top.x, -1., 1.)), h1 = acos(clamp(top.y, -1., 1.)); h0 = g + max(h0 - g, -1.5708); h1 = g + min(h1 - g, 1.5708); sum += len * .25 * ((cos(g) + 2. * h0 * sin(g) - cos(2. * h0 - g)) + (cos(g) + 2. * h1 * sin(g) - cos(2. * h1 - g)));
  }
  o = vec4(clamp(sum / 6., 0., 1.), 0., 0., 1.); // half of it, as single dots go over 1 and only their mean doesn't
}`;
export const calmF = `#version 300 es
precision highp float; in vec2 vU, vT; uniform sampler2D depth, raw; uniform vec4 dots; uniform vec4 lens; uniform vec2 part; layout(location=0) out vec4 o;
void main() { float z = lens.z / max(1. - textureLod(depth, vT, 0.).r, 1e-7), s = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 u = clamp(vU + (vec2(x, y) + .5) * dots.xy, dots.xy * .5, 1. - dots.xy * .5) * part; float q = lens.z / max(1. - textureLod(depth, u, 0.).r, 1e-7), k = exp(-abs(q - z) / (z * .015 + .02) ) + 1e-4; s += textureLod(raw, u, 0.).r * k; w += k; } s = min(s / w * 2.04, 1.); o = vec4(s * s * .35 + s * .65, 0., 0., 1.); }`;

export const waterV = HEAD + `uniform vec4 sheet; out vec3 vP;
// rings round the eye, 16 sides each: one square of 120 km came out wrong for eyes close above it
void main() { int q = gl_VertexID % 6, i = gl_VertexID / 6, ring = i / 16, far = q == 2 || q == 3 || q == 5 ? 1 : 0, side = i % 16 + (q == 1 || q == 4 || q == 5 ? 1 : 0); float r = float[6](0., 12., 150., 2000., 12000., 60000.)[ring + far], a = float(side) * .392699; vP = vec3(cos(a) * r + 1.37, sheet.y - eye.y, sin(a) * r + 2.11); gl_Position = view * vec4(vP, 1.); }`;
export const waterF = HEAD + `
in vec3 vP; uniform sampler2DArray bumps; uniform samplerCube mirror; uniform float layer; layout(location=0) out vec4 o;
${TONE}
#define TAPS 3
${SHADE}
void main() {
  vec3 v = -vP; float far = length(v); v /= far; vec2 p = vP.xz + eye.xz; float t = eye.w;
  vec2 a = texture(bumps, vec3(p / 24. + vec2(.013, .006) * t, layer)).xy + texture(bumps, vec3(p.yx / 17. + vec2(-.009, .012) * t, layer)).xy + texture(bumps, vec3(p / 71. + vec2(.004, -.003) * t, layer)).xy * 1.2 - 1.6;
  float calm = 1. / (1. + far * .0022); vec3 N = normalize(vec3(a.x * .5 * calm, 1., a.y * .5 * calm)); float nv = max(dot(N, v), .0) + .19, f = .02 + .98 * pow(max(1. - nv, 0.), 5.);
  vec3 r = reflect(-v, N); r.y = abs(r.y) + .12; vec3 c = vec3(.35, .72, .74) * .6 * (1. - f) + textureLod(mirror, r, 1. + min(far * .003, 1.6)).rgb * f;
  vec3 h = normalize(v + sun.xyz); float w = .1 + min(far * .0003, .16), q = max(dot(N, h), 0.), d = q * q * (w * w - 1.) + 1.;
  c += power.rgb * min(w * w / (3.14159 * d * d) * .25 / max(nv, .06), 60.) * max(sun.y, 0.) * 2.2 * (.02 + .98 * pow(1. - max(dot(v, h), 0.), 5.)) * sunny(vP, vec3(0., 1., 0.), 0.);
  o = vec4(tone(mix(c, air(-v), 1. - exp(-far / haze.w))), 1.);
}`;

// ---- the other hand. A cartoon's light: an even sky, warm low down and blue above, less of it where the real light says that things stand close, and a sun that bends round every edge. As in engine/player/flat.js
const TOON = `
vec3 seen(vec3 c, float far) { c = mix(c, vec3(.78, .87, .95), 1. - exp(-far / 2600.)); c *= (1. + c * .08) / (1. + c * .32); return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
export const toonV = HEAD + `
layout(location=0) in vec3 aP; layout(location=2) in vec2 aN; layout(location=3) in vec4 aC; layout(location=4) in vec4 aL; layout(location=5) in uvec4 aM; uniform vec3 means[32]; out vec3 vP; out vec3 vN; out vec3 vC; out float vO;
${OCT}
void main() { vP = aP - eye.xyz; vN = oct(aN); vC = aC.rgb * aC.rgb * 4. * (aM.y == 4u ? vec3(1.) : aM.x < 32u ? means[aM.x] : vec3(1.));
  float u = .5 + .5 * vN.y, open = 11. * u + (1. - u) * 3.7 + 2.6 * max(dot(vN, sun.xyz), 0.); vO = clamp(aL.g * aL.g * 24. / open * 1.25, 0., 1.); gl_Position = view * vec4(vP, 1.); }`;
export const toonF = HEAD + `
in vec3 vP; in vec3 vN; in vec3 vC; in float vO; uniform sampler2D close; layout(location=0) out vec4 o;
${TOON}
#define TAPS 4
${SHADE}
void main() { vec3 N = normalize(vN); float w = smoothstep(-.08, .6, dot(N, sun.xyz)), s = w > 0. ? sunny(vP, N, 0.) : 0., t = pow(clamp(N.y, 0., 1.), .6), near = texture(close, gl_FragCoord.xy * more.zw).r;
  vec3 l = mix(vec3(1., .93, .82) * .74, vec3(.62, .8, 1.08) * .86, .35 + .65 * t) * mix(.42, 1., vO) * mix(.6, 1., near) + vec3(1., .91, .76) * 1.14 * w * s; o = vec4(seen(vC * l, length(vP)), 1.); }`;
export const toonSkyF = HEAD + `in vec3 vD; layout(location=0) out vec4 o; void main() { vec3 d = normalize(vD); float t = clamp(d.y, 0., 1.); vec3 c = mix(vec3(.90, .94, .95), vec3(.42, .67, .90), pow(t, .55)); float m = dot(d, sun.xyz); c = mix(c, vec3(1., .98, .88), smoothstep(.9985, .9992, m) * .9 + .22 * pow(max(m, 0.), 40.)); o = vec4(c, 1.); }`;
export const toonSeaF = HEAD + `in vec3 vP; layout(location=0) out vec4 o;
${TOON}
#define TAPS 4
${SHADE}
void main() { float far = length(vP); vec2 p = vP.xz + eye.xz; float t = eye.w, a = sin(p.x * .35 + sin(p.y * .21 + t * .5) * 1.7 + t * .6) * sin(p.y * .9 + sin(p.x * .17) * 2. - t * .4), line = smoothstep(.86, .93, a) * exp(-far / 90.), f = pow(1. - clamp(-vP.y / far, 0., 1.), 4.); vec3 c = mix(vec3(.07, .29, .38), vec3(.36, .58, .70), f) * mix(.72, 1.15, sunny(vP, vec3(0., 1., 0.), 0.)); o = vec4(seen(c * 1.25 + line * .22, far), 1.); }`;

export const skyV = HEAD + `uniform mat4 back; out vec3 vD; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; vec4 a = back * vec4(p, 0., 1.); vD = a.xyz / a.w; gl_Position = vec4(p, 1., 1.); }`;
export const skyF = HEAD + `
in vec3 vD; uniform sampler2D sky, skyLight; uniform vec2 span, stops; layout(location=0) out vec4 o;
${TONE}
void main() {
  vec3 d = normalize(vD); float a = fract(atan(d.x, -d.z) / 6.2831853 + .25), h = asin(d.y);
  if (hazeSun.w > .5) { vec3 c = textureLod(skyLight, vec2(a, h / 3.14159265 + .5), 0.).rgb; o = vec4(c * c * 64., 1.); return; }
  h = max(h, .012); /* the sky's picture has dark treetops of another place along its foot: from high up one saw them over the sea */ vec2 u = vec2(a, (h - span.x) / (span.y - span.x)), dx = dFdx(u), dy = dFdy(u); dx.x -= round(dx.x); dy.x -= round(dy.x); vec3 c = tone(stops.x * exp2(textureGrad(sky, u, dx, dy).rgb * stops.y)); c += smoothstep(.985, 1., dot(d, sun.xyz)) * vec3(.05, .04, .02);
  o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
}`;

// a tree far off, as a picture of itself from the nearest of sixteen sides
export const cardV = HEAD + SIX + `
uniform vec4 card; out vec3 vU; out vec3 vP; out mat3 vR; out vec3 vE[6]; out vec3 vK; /* the same for the whole card */
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 at = vec3(i0.w, i1.w, i2.w) - eye.xyz, v = -at, a = vec3(i0.x, i1.x, i2.x), d = vec3(i0.z, i1.z, i2.z);
  vec2 l = vec2(dot(v, a) / dot(a, a), dot(v, d) / dot(d, d)); float k = mod(round(atan(l.x, l.y) / 6.2831853 * 16.), 16.); vec3 z = normalize(vec3(v.x, 0., v.z)), x = vec3(z.z, 0., -z.x);
  vP = at + x * (c.x * 2. - 1.) * card.x * length(a) + vec3(0., mix(card.y, card.z, c.y) * i1.y, 0.); vU = vec3((vec2(mod(k, 4.), floor(k / 4.)) + c * .984 + .008) / 4., card.w); vR = mat3(normalize(a), vec3(0., 1., 0.), normalize(d)); vE = vec3[6](e0.rgb, e1.rgb, e2.rgb, e3.rgb, e4.rgb, e5.rgb); vK = vec3(e0.a, e1.a, e2.a); vK *= vK * 4.; gl_Position = view * vec4(vP, 1.); }`;
export const cardF = HEAD + TONE + "\n#define TAPS 1\n" + SHADE + `
in vec3 vU; in vec3 vP; in mat3 vR; in vec3 vE[6]; in vec3 vK; uniform sampler2DArray cardA, cardB; layout(location=0) out vec4 o;
${LEAF}
${EASED}
void main() { vec4 c = texture(cardA, vU), b = texture(cardB, vU); float a = clamp((c.a - .42) / max(fwidth(c.a), .08) + .5, 0., 1.); if (a < .1) discard;
  vec3 N = normalize(vR * (b.xyz * 2. - 1.)), s = N * N, e = s.x * (N.x > 0. ? vE[0] : vE[3]) + s.y * (N.y > 0. ? vE[1] : vE[4]) + s.z * (N.z > 0. ? vE[2] : vE[5]); e = eased(e);
  o = vec4(far(c.rgb * vK / max(c.a, .02), N, b.a, e * e * 24., vP, sunny(vP + sun.xyz * 2.5, N, 0.)), a); }`;
// taking that picture: colour and how much is covered, then which way it faces and how open it is
export const shotV = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=2) in vec2 aN; layout(location=3) in vec4 aC; layout(location=4) in vec4 aL; layout(location=5) in uvec4 aM; uniform mat4 to; out vec3 vN; out vec4 vC; out float vS;
${OCT}
void main() { vN = oct(aN); vC = vec4(aC.rgb * aC.rgb * 4., aL.a); vS = float(aM.x); gl_Position = to * vec4(aP, 1.); }`;
export const shotF = `#version 300 es
precision highp float; in vec3 vN; in vec4 vC; in float vS; uniform vec3 means[32]; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main() { vec3 n = normalize(gl_FrontFacing ? vN : -vN); a = vec4(means[int(vS + .5)] * vC.rgb * .84, 1.); b = vec4(n * .5 + .5, vC.a); }`;

// the end: many pictures of the same view into one, and that on the screen
export const addF = `#version 300 es
precision highp float; in vec2 vU, vT; uniform sampler2D now; uniform float share; layout(location=0) out vec4 o; void main() { o = vec4(textureLod(now, vT, 0.).rgb, share); }`;
export const showF = `#version 300 es
precision highp float; in vec2 vU, vT; uniform sampler2D now; uniform vec4 dots; uniform vec2 part; layout(location=0) out vec4 o; // dots.z: how much sharper
void main() { vec2 q = clamp(vT, dots.xy * .5, part - dots.xy * .5); vec3 c = textureLod(now, q, 0.).rgb, n = textureLod(now, q + vec2(0., dots.y), 0.).rgb, s = textureLod(now, q - vec2(0., dots.y), 0.).rgb, e = textureLod(now, q + vec2(dots.x, 0.), 0.).rgb, w = textureLod(now, q - vec2(dots.x, 0.), 0.).rgb, lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w))); c = clamp(c + (c * 4. - n - s - e - w) * dots.z, lo, hi); o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.); }`;
