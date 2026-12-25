// The sea at the top of the home page: a lens held half under water, traced ray by ray.
// Every wave turns a whole number of times in one loop, so the last frame runs into the first.
#include <metal_stdlib>
using namespace metal;

constant int CASCADES = 4;
struct Wave { float2 k; float amp; float phase; float w; float pad; };
struct Scene {
  float time, aspect, tanY, line;       // seconds; width / height; vertical half field; waterline, 0 top to 1 bottom
  float4 tile;                          // metres each cascade repeats over
  float4 count;                         // waves in each
  float eye, port, camY, camX;          // eye above the local water; distance to the glass
  uint seed; uint spp; float sunAz, sunEl;
};
constexpr sampler rep(filter::linear, mip_filter::linear, address::repeat, max_anisotropy(8));
constexpr sampler pan(filter::linear, address::repeat, address::clamp_to_edge);

static float h1(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
static uint pcg(thread uint &s) { s = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28) + 4u)) ^ s) * 277803737u; return (w >> 22) ^ w; }
static float rnd(thread uint &s) { return float(pcg(s) >> 8) / 16777216.0; }

/* ---- The water's shape: height, slope and slope squared (for roughness once blurred) ---- */
kernel void waves(texture2d<float, access::write> out [[texture(0)]], constant Wave *w [[buffer(0)]],
                  constant Scene &S [[buffer(1)]], constant uint2 &which [[buffer(2)]], uint2 id [[thread_position_in_grid]]) {
  float L = S.tile[which.x]; float2 x = (float2(id) + .5) / float(out.get_width()) * L, p = x;
  uint n = which.y;
  // Crests are sharper than troughs: find the water that has been pushed to this spot.
  for (int i = 0; i < 3; i++) {
    float2 d = 0;
    for (uint j = 0; j < n; j++) { float a = dot(w[j].k, p) - w[j].w * S.time + w[j].phase; d += normalize(w[j].k) * w[j].amp * sin(a); }
    p = x + d * .9;
  }
  float h = 0; float2 s = 0;
  for (uint j = 0; j < n; j++) { float a = dot(w[j].k, p) - w[j].w * S.time + w[j].phase; h += w[j].amp * cos(a); s -= w[j].k * w[j].amp * sin(a); }
  out.write(float4(h, s, dot(s, s)), id);
}

/* ---- Sunlight through the ripples, gathered where it falls ---- */
kernel void photons(texture2d<float> w1 [[texture(0)]], device atomic_uint *bin [[buffer(0)]], uint2 id [[thread_position_in_grid]]) {
  float2 uv = (float2(id) + .5) / 2048.0; float4 s = w1.sample(rep, uv, level(0));
  float2 q = fract(uv + s.yz * 1.15 / 11.3) * 512.0; int2 c = int2(floor(q - .5)); float2 f = fract(q - .5);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    int2 o = (c + int2(x, y) + 512) % 512; float a = (x ? f.x : 1 - f.x) * (y ? f.y : 1 - f.y);
    atomic_fetch_add_explicit(&bin[o.y * 512 + o.x], uint(a * 256.0), memory_order_relaxed);
  }
}
kernel void gather(device uint *bin [[buffer(0)]], texture2d<float, access::write> out [[texture(0)]], uint2 id [[thread_position_in_grid]]) {
  out.write(float4(float(bin[id.y * 512 + id.x]) / (256.0 * 16.0)), id); bin[id.y * 512 + id.x] = 0;
}

/* ---- The sky, once: blue air and fair-weather clouds ---- */
static float h3(float3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
static float n3(float3 p) {
  float3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6 - 15) + 10);
  return mix(mix(mix(h3(i), h3(i + float3(1,0,0)), f.x), mix(h3(i + float3(0,1,0)), h3(i + float3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + float3(0,0,1)), h3(i + float3(1,0,1)), f.x), mix(h3(i + float3(0,1,1)), h3(i + 1), f.x), f.y), f.z);
}
static float worley(float3 p) {
  float3 i = floor(p), f = fract(p); float d = 1;
  for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    float3 o = float3(x, y, z), c = i + o; float3 r = o + float3(h3(c), h3(c + 17.1), h3(c + 41.7)) - f; d = min(d, dot(r, r)); }
  return 1 - sqrt(d);
}
static float fbm(float3 p) { float a = 0, w = .5; for (int i = 0; i < 5; i++) { a += w * n3(p); p = p * 2.03 + 11.7; w *= .5; } return a / .97; }
static float cloud(float3 p, bool fine) {
  float y = (p.y - 1300) / 1300; if (y < 0 || y > 1) return 0;
  float3 q = p / 1000;
  float big = fbm(float3(q.x * .62 + 3.7, 2.5, q.z * .62 + 1.3)), shape = smoothstep(.525, .74, big);
  if (shape < .01) return 0;
  float puff = worley(q * float3(1.9, 2.3, 1.9)) * .55 + worley(q * 4.3 + 3) * .30 + worley(q * 9.1 + 7) * .15;
  float body = shape * (.55 + .75 * puff) - pow(y, 1.8) * 2.1 - .20;
  body = min(body, y * 7. + .02 * puff);
  if (body < -.12) return 0;
  if (fine) body -= (1 - fbm(q * 9.)) * .20 + (1 - worley(q * 21.)) * .09 - .10;
  return saturate(body * 5.);
}
static float3 air(float3 d, float3 sun) {
  float e = max(d.y, 0.), g = max(dot(d, sun), 0.);
  float3 c = mix(float3(.70, .885, .965), float3(.36, .68, .945), 1 - exp(-e * 3.4));
  c = mix(c, float3(.12, .36, .78), smoothstep(.35, 1., e));
  c = pow(c, 2.2);
  c += float3(1., .9, .70) * (.30 * pow(g, 10.) + .55 * pow(g, 90.) + 1.2 * pow(g, 900.));
  return c;
}
static float reach(float up, float H) { const float Re = 6.36e6; float b = Re * up, c = 2 * Re * H + H * H; return c / (b + sqrt(b * b + c)); }   // to a height, over the curve of the Earth
kernel void sky(texture2d<float, access::write> out [[texture(0)]], constant float3 &sun [[buffer(0)]], constant uint &row [[buffer(1)]], uint2 at [[thread_position_in_grid]]) {
  uint2 id = uint2(at.x, at.y + row);
  float az = (float(id.x) + .5) / out.get_width() * 2 * M_PI_F, v = (float(id.y) + .5) / out.get_height(), el = v * v * M_PI_F / 2;
  float3 d = float3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)), col = air(d, sun);
  const float Re = 6.36e6;
  float t0 = reach(d.y, 1300), t1 = min(reach(d.y, 2800), t0 + 26000.); 
  if (t0 < 60000) {
    const int N = cos(az) > .6 && d.y < .75 ? 620 : 90;   // fine where the lens points, coarse where only the water mirrors it
    float T = 1, dt = (t1 - t0) / N; float3 C = 0; float g = max(0., dot(d, sun));
    float phase = .80 + .55 * pow(g, 5.) + .9 * pow(g, 40.), t = t0 + dt * h1(float2(id));
    for (int i = 0; i < N && T > .01; i++, t += dt) {
      float3 p = d * t; p.y += t * t * (1 - d.y * d.y) / (2 * 6.36e6);
      float r = cloud(p, true); if (r < .003) continue;
      float s = 0; for (int j = 1; j <= 6; j++) s += cloud(p + normalize(sun + float3(0, .5, 0)) * 45. * float(j) * (1 + .3 * j), false) * (1 + .6 * j);
      float light = .66 * exp(-s * .42) + .34 * exp(-s * .07), up = saturate((p.y - 1300) / 900);
      float3 L = float3(1., .97, .92) * 1.05 * light * phase + mix(float3(.50, .66, .82), float3(.72, .86, .98), up) * .60;
      float a = 1 - exp(-r * dt * .011); C += T * a * L; T *= 1 - a;
    }
    float haze = exp(-t0 / 30000.) * .92;
    col = mix(col, C + col * T, haze);
  }
  out.write(float4(col, 1), id);
}

/* ---- Looking at it ---- */
static float height(texture2d_array<float> W, float4 L, float2 p, float px) {
  float h = 0; for (int i = 0; i < CASCADES; i++) h += W.sample(rep, p / L[i], i, level(max(0., log2(px * 512 / L[i] + 1e-6)))).x; return h;
}
// xy: slope. z: how much slope the blur has hidden.
static float3 slope(texture2d_array<float> W, float4 L, float2 p, float px, float4 much = 1) {
  float3 r = 0; for (int i = 0; i < CASCADES; i++) { float4 s = W.sample(rep, p / L[i], i, level(max(0., log2(px * 512 / L[i] + 1e-6)))); r.xy += s.yz * much[i]; r.z += max(0., s.w - dot(s.yz, s.yz)) * much[i] * much[i]; } return r;
}
static float3 skyAt(texture2d<float> K, float3 d) {
  d.y = max(d.y, .001); d = normalize(d); float el = asin(d.y), az = atan2(d.x, -d.z);
  return K.sample(pan, float2(az / (2 * M_PI_F), sqrt(el / (M_PI_F / 2)))).rgb;
}
static float3 deep(float3 d, float depth, float3 sun) {   // the colour of open water in a direction
  float u = d.y; float3 low = float3(.0045, .105, .350), mid = float3(.0070, .145, .425), high = float3(.018, .26, .57);
  float3 c = u < 0 ? mix(mid, low, smoothstep(0., -.7, u)) : mix(mid, high, smoothstep(0., .75, u));
  float g = max(0., dot(d, sun)); return c * (1 + .35 * pow(g, 3.)) * exp(-depth * float3(.10, .035, .02));
}

kernel void view(texture2d_array<float> W [[texture(0)]], texture2d<float> K [[texture(1)]], texture2d<float> G [[texture(2)]],
                 texture2d<float, access::read_write> acc [[texture(3)]], constant Scene &S [[buffer(0)]], uint2 id [[thread_position_in_grid]]) {
  float2 R = float2(acc.get_width(), acc.get_height());
  uint seed = id.x * 1973u + id.y * 9277u + S.seed * 26699u; pcg(seed);
  float2 j = float2(rnd(seed), rnd(seed)); j = float2(j.x + rnd(seed), j.y + rnd(seed)) - .5;   // a soft, tent-shaped pixel
  float2 uv = (float2(id) + j) / R; float px = 2 * S.tanY / R.y;
  float3 sun = float3(sin(S.sunAz) * cos(S.sunEl), sin(S.sunEl), -cos(S.sunAz) * cos(S.sunEl));
  float3 E = float3(S.camX, S.camY + S.eye, 0);
  float drop = S.eye / S.port;                                  // the waterline, below the horizon, as a slope
  float sx = (uv.x - .5) * 2 * S.tanY * S.aspect, sy = -(uv.y - S.line) * 2 * S.tanY - drop;
  float3 d = float3(sx, sy, -1), P = E + d * S.port; float len = length(d); d /= len;
  float over = P.y - height(W, S.tile, P.xz, S.port * px);     // metres of air (or water) at the glass
  float edge = over / (S.port * 2 * S.tanY);                   // the same, in picture heights
  float3 col;
  const float film = .0042;
  if (over > 0) {
    float bend = saturate(1 - edge / film); if (bend > 0) { d.y += bend * bend * .55; d = normalize(d); }
    float t = 0; bool hit = false; 
    if (d.y < .25) for (int i = 0; i < 190; i++) {
      float3 p = P + d * t; if (p.y > .9 && d.y > 0) break; if (t > 3000) break;
      float g = p.y - height(W, S.tile, p.xz, (t + S.port) * px * 1.5);
      if (g < .0004 + t * px * .12) { hit = true; break; }
      t += max(g / (abs(min(d.y, 0.)) + .42), .0006 + t * px * .35);
    }
    if (hit) {
      float3 p = P + d * t; float dist = t + S.port;
      float3 s = slope(W, S.tile, p.xz, dist * px * 1.6);
      float3 n = normalize(float3(-s.x, 1, -s.y));
      float c = dot(-d, n); if (c < .02) { n = normalize(n - d * (.02 - c)); c = .02; }
      float rough = s.z;
      // Waves too small to see still tilt the light: pick one of them.
      float a1 = 2 * M_PI_F * rnd(seed), r1 = sqrt(-log(max(1e-5, 1 - rnd(seed))) * rough * .5);
      float3 m = normalize(float3(-s.x + cos(a1) * r1, 1, -s.y + sin(a1) * r1)); float cm = max(.03, dot(-d, m));
      float F = .02 + .98 * pow(1 - cm, 5.) ; F = min(F, .94);
      float3 r = reflect(d, m); if (r.y < 0) r.y = -r.y * .5;
      float3 up = skyAt(K, r);
      float lift = saturate(.5 + (p.y - S.camY) * 3.2), through = pow(saturate(dot(normalize(float3(d.x, 0, d.z)), normalize(float3(sun.x, 0, sun.z))) * .5 + .5), 3.);
      float3 body = float3(.010, .215, .345) * (.55 + .8 * lift) + float3(.03, .42, .40) * through * lift * (.25 + .75 * saturate(1 - n.y) * 6);
      col = mix(body, up, F);
      float3 H = normalize(sun - d); float sl = length_squared(H.xz / H.y + s.xy), v = rough + .0016;
      col += float3(1., .95, .84) * min(5., exp(-sl / v) / v * .010) * pow(1 - max(0., dot(H, -d)), 2.) * 2.6;
      col = mix(col, skyAt(K, float3(d.x, .012, d.z)), 1 - exp(-dist / 900.));
    } else col = skyAt(K, d);
    if (bend > 0) {   // water clinging to the glass
      float3 f = mix(col, float3(.10, .55, .72), .55 * bend) + float3(.85, .97, 1.) * .60 * exp(-pow((edge / film - .55) / .24, 2.));
      col = mix(col, f, smoothstep(0., .2, bend));
    }
  } else {
    // Under water the lens looks up a little, at the underside of the surface.
    float below = -edge, el = 1.0 * exp(-below * 4.6) - below * .50 - .05;
    float3 u = normalize(float3(sx * 1.05, tan(el), -1));
    float depth0 = -over, sigR = .20; float3 sig = float3(sigR, .062, .040);
    float t = .02; bool hit = false; float far = 26;
    if (u.y > 0) for (int i = 0; i < 150; i++) {
      float3 p = P + u * t; if (t > far || p.y > .9) break;
      float g = height(W, S.tile, p.xz, (t + S.port) * px * 3) - p.y;
      if (g < .0005 + t * px * .2) { hit = true; break; }
      t += max(g / (u.y + .45), .001 + t * px * .4);
    }
    col = deep(u, 0, sun);
    if (hit) {
      float3 p = P + u * t; float3 s = slope(W, S.tile, p.xz, (t + S.port) * px * 2.2, float4(.8, 1.05, 2.9, 3.4)); s.z += .004;
      float3 n = normalize(float3(-s.x, 1, -s.y));
      float c = dot(u, n), k = 1 - 1.777 * (1 - c * c), soft = .10 + s.z * 1.2; float3 r = reflect(u, n);
      float turn = r.y + u.y, light = .80 + .62 * turn / (1 + .9 * abs(turn));      // facets that tip towards the sun side shine
      float3 mirror = deep(normalize(float3(r.x, min(r.y, -.02), r.z)), .5, sun) * max(light, .42), q = mirror;
      float open = smoothstep(-soft, soft * 1.4, k);                               // where the sky shows through
      if (open > 0 && c > 0) {
        float kk = max(k, .0004); float3 o = normalize(1.333 * u + (sqrt(kk) - 1.333 * c) * n);
        q = mix(mirror, min(skyAt(K, o) * float3(.13, .52, .78), .85), open * (1 - .98 * pow(1 - sqrt(kk), 5.)));
      }
      col = mix(col, q, exp(-t * (sig + .10)));
    }
    // Shafts of light, following the sun's rays down from the ripples.
    float3 sd = normalize(float3(sun.x * .75, 1.05, sun.z * .75)); float shaft = 0;
    const float at[5] = {.9, 1.7, 2.8, 4.4, 6.8};
    for (int i = 0; i < 5; i++) {
      float z = at[i] * (1 + .06 * (rnd(seed) - .5)); float3 p = P + u * z; float dp = max(0., S.camY - p.y); float2 q = p.xz + sd.xz / sd.y * dp;
      float c = G.sample(rep, q / S.tile[1], level(2.2)).x; shaft += pow(max(c, 0.), 1.6) * smoothstep(.02, .7, dp) * exp(-(z * .20 + dp * .34));
    }
    float g = max(0., dot(normalize(float3(u.x, u.y + .25, u.z)), sun));
    col += float3(.010, .062, .085) * max(0., shaft - .75) * (.30 + .9 * pow(g, 2.5));
    float b = saturate(1 - below / (film * 2.4)); col *= 1 - .38 * b * b;                      // the shadow under the film
    col += float3(.10, .42, .55) * exp(-pow((below - film * .25) / (film * .45), 2.)) * .55;
  }
  float4 was = acc.read(id); acc.write(was + float4(min(col, 6.), 1), id);
}

/* ---- Print: a soft shoulder, then sRGB, then the video's own brightness and colour planes ---- */
static float3 print(float3 c) {
  float3 k = 1 - exp(-(c - .72) / .28); c = select(c, .72 + .28 * k, c > .72);
  float l = dot(c, float3(.2126, .7152, .0722)); c = max(0., mix(float3(l), c, 1.04));
  return select(1.055 * pow(c, 1 / 2.4) - .055, c * 12.92, c < .0031308);
}
kernel void show(texture2d<float> acc [[texture(0)]], texture2d<float, access::write> out [[texture(1)]], uint2 id [[thread_position_in_grid]]) {
  float4 a = acc.read(id); out.write(float4(saturate(print(a.rgb / a.a)), 1), id);
}
kernel void luma(texture2d<float> rgb [[texture(0)]], texture2d<float, access::write> Y [[texture(1)]], constant float2 &q [[buffer(0)]], uint2 id [[thread_position_in_grid]]) {
  constexpr sampler s(filter::linear); float3 c = rgb.sample(s, (float2(id) + .5) / float2(Y.get_width(), Y.get_height())).rgb;
  float y = (16 + 219 * dot(c, float3(.2126, .7152, .0722))) * q.y; y += q.x * (h1(float2(id) * .137) + h1(float2(id) * .137 + 9.1) - 1);
  Y.write(float4(y / (q.y > 1 ? 1023.984 : 255.)), id);
}
kernel void chroma(texture2d<float> rgb [[texture(0)]], texture2d<float, access::write> C [[texture(1)]], constant float2 &q [[buffer(0)]], uint2 id [[thread_position_in_grid]]) {
  constexpr sampler s(filter::linear); float2 R = float2(C.get_width(), C.get_height());
  float3 c = (rgb.sample(s, (float2(id) + float2(.25, .25)) / R).rgb + rgb.sample(s, (float2(id) + float2(.25, .75)) / R).rgb) * .5;
  float y = dot(c, float3(.2126, .7152, .0722)); float2 v = (128 + 224 * float2((c.b - y) / 1.8556, (c.r - y) / 1.5748)) * q.y;
  v += q.x * (h1(float2(id) * .171 + 3.3) + h1(float2(id) * .171 + 5.9) - 1);
  C.write(float4(v.x, v.y, 0, 0) / (q.y > 1 ? 1023.984 : 255.), id);
}
kernel void clear(texture2d<float, access::write> acc [[texture(0)]], uint2 id [[thread_position_in_grid]]) { acc.write(float4(0), id); }
