/* The living sea behind every page: one canvas of water and one of animals.
   - Water: each section names its water in CSS (--w1 at its top, --w2 at its bottom, --depth in
     metres). The shader blends them down the page and adds the surface, sun rays, light on the
     surface and drifting specks.
   - Bubbles: a few, on the animals' canvas because the water's is too coarse for a thin bright edge.
   - Animals: an empty <i data-swim="turtle"> in the page is where one swims; its CSS size and
     place are the animal's. The app's own illustrations are bent with a mesh, so they swim.
   Without WebGL, or with Reduce Motion on, the sections paint their own water and the animals are
   ordinary still pictures. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sections = [].slice.call(document.querySelectorAll('[data-water]'));
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* ---- Where the water is, by place on the page ---- */
  var filmed = !!document.querySelector('[data-surface]'), stops = [], depths = [], lineY = -1e4, pageH = 1, vw = innerWidth, vh = innerHeight;
  function rgb(hex) { var n = parseInt(hex.trim().slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function measure() {
    vw = innerWidth; vh = innerHeight; pageH = doc.scrollHeight;
    stops = []; depths = [];
    sections.forEach(function (s) {
      var r = s.getBoundingClientRect(), y = r.top + scrollY, c = getComputedStyle(s), pad = Math.min(r.height * 0.12, 140);
      if (!r.height) return;
      stops.push([y + pad, rgb(c.getPropertyValue('--w1'))], [y + r.height - pad, rgb(c.getPropertyValue('--w2'))]);
      depths.push([y + r.height / 2, parseFloat(c.getPropertyValue('--depth')) || 0]);
    });
    var line = document.querySelector('[data-waterline]');
    lineY = line ? line.getBoundingClientRect().top + scrollY : -1e4;
    if (lineY > 0) depths.unshift([lineY, 0]);
    swimmers.forEach(place);
  }
  function along(list, y, blend) {
    if (!list.length) return blend ? [0.05, 0.36, 0.62] : 0;
    if (y <= list[0][0]) return list[0][1];
    for (var i = 1; i < list.length; i++) if (y < list[i][0]) {
      var t = smooth((y - list[i - 1][0]) / (list[i][0] - list[i - 1][0] || 1)), a = list[i - 1][1], b = list[i][1];
      return blend ? [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] : mix(a, b, t);
    }
    return list[list.length - 1][1];
  }

  /* ---- WebGL helpers ---- */
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o);
    });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p: p, u: u };
  }

  var WATER = [
    'precision highp float;',
    'uniform vec2 R;uniform float T,L,D,Y;uniform vec3 A,M,C;',
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}',
    // Light rippling on the surface.
    'float web(vec2 p){float c=1.,k=.006;vec2 i=p;for(int q=0;q<3;q++){float t=T*.55*(1.-3./float(q+4));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/k),p.y/(cos(i.y+t)/k)));}c/=3.;c=1.17-pow(c,1.4);return min(1.,pow(abs(c),8.));}',
    'float specks(vec2 p,float s,float z){p=p*s+vec2(T*.02*z,-T*.05*z+Y*s*z);vec2 i=floor(p),f=fract(p)-.5;float r=h(i+z);vec2 o=(vec2(r,fract(r*17.3))-.5)*.7;return smoothstep(.055*r+.012,0.,length(f-o))*step(.62,fract(r*31.7));}',
    'void main(){',
    ' vec2 f=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float v=f.y/R.y,asp=R.x/R.y;vec2 u=f/R.y;',
    ' float a=min(1.,.55+asp*.3);',
    ' float w=L+a*(.010*sin(u.x*5.1+T*.62)+.006*sin(u.x*11.3-T*.94)+.0028*sin(u.x*23.+T*1.5));',
    ' vec3 c=v<.5?mix(A,M,v*2.):mix(M,C,v*2.-1.);',
    ' float sun=exp(-D*.075),under=v-w,lum=dot(c,vec3(.3,.6,.1));',
    // The underside of the surface, seen from below, and the sun's rays.
    ' float hz=.62-clamp(Y*.10,-.3,1.);',
    ' if(v<hz&&sun>.05&&L<.2){float z=1./max(hz-v,.02);vec2 q=vec2((u.x-asp*.5)*z,z*1.6)*.9;c+=web(q)*sun*.22*smoothstep(0.,.42,hz-v)*smoothstep(.15,-.5,L);}',
    ' vec2 s=vec2(u.x-asp*.68,u.y+.42+D*.004);float an=atan(s.x,s.y);',
    ' float ray=n(vec2(an*9.+T*.05,T*.11))*n(vec2(an*23.-T*.07,T*.07+4.));',
    ' c+=vec3(.75,.97,1.)*ray*sun*.5*smoothstep(1.5,.1,length(s)-.2)*smoothstep(0.,.12,under)*(1.-lum*.6);',
    // Specks in the water: bright in the dark, faint in the sun.
    ' float dk=.10+.30*(1.-sun);c+=(specks(u,9.,.5)+.8*specks(u+3.,16.,.8)+.6*specks(u+7.,26.,1.2))*dk*smoothstep(0.,.1,under);',
    // Above the surface: sky, sun and the sea running away to the horizon.
    ' if(v<w+.02){',
    '  float hr=w-.075;vec3 sky=mix(vec3(.46,.79,.96),vec3(.88,.97,.99),smoothstep(L-.62,L-.06,v));',
    '  vec2 g=vec2(u.x-asp*.8,u.y-(L-.40));float r=length(g);sky+=vec3(1.,.93,.72)*(.30*exp(-r*4.5)+.5*exp(-r*20.));',
    '  float cl=n(vec2(u.x*1.7+T*.012,u.y*6.))*.6+n(vec2(u.x*4.3+T*.02,u.y*13.))*.4;sky=mix(sky,vec3(1.),smoothstep(.46,.86,cl)*.8*smoothstep(L-.9,L-.35,v)*smoothstep(L-.08,L-.25,v));',
    '  float e=(v-hr)/max(w-hr,.001);vec3 sea=mix(vec3(.55,.85,.93),vec3(.09,.50,.75),e*e);',
    '  float gl=n(vec2(u.x*26.+T*.8,e*9.-T*.5))*n(vec2(u.x*61.-T*1.1,e*21.));sea+=vec3(1.,.97,.85)*smoothstep(.34,.6,gl)*(.35+.9*exp(-abs(u.x-asp*.8)*5.));',
    '  vec3 up=mix(sky,sea,smoothstep(-.02,.03,e));',
    '  float d=(v-w)*R.y;',
    '  c=mix(up,c,smoothstep(-1.2,1.2,d));',
    '  c+=vec3(1.)*.75*exp(-d*d/9.);c*=1.-.25*exp(-(d-9.)*(d-9.)/40.);',
    ' }',
    ' c+=(h(f+fract(T))-.5)/160.;',
    ' gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  /* mode: 0 fish, 1 shark, 2 flap (rays, turtles), 3 jelly, 4 octopus, 5 eel, 6 whale, 7 hover */
  var LIFE_V = [
    'attribute vec2 a;uniform vec2 R,P,S;uniform float yaw,roll,t,mode,amp;uniform vec4 W;varying vec2 q;varying float sh;',
    'void main(){',
    ' q=a;float s=a.x,y=a.y;vec3 p=vec3((s-.5)*S.x,(y-.5)*S.y,0.);float dz=0.;',
    ' if(mode<1.5){float k=mode<.5?4.6:3.4,m=amp*(.02+.17*s*s);p.z=S.x*m*sin(k*s-t);dz=m*k*cos(k*s-t)+amp*.34*s*sin(k*s-t);p.x*=1.-.30*dz*dz;}',
    ' else if(mode<2.5){float d=dot(a-W.xy,W.zw),e=abs(d);p.y-=S.x*amp*.62*e*e*sin(t-e*2.2);p.z=S.x*.3*e*e*cos(t-e*2.2);p.x-=S.x*.05*e*sin(t);dz=amp*e*cos(t-e*2.2)*1.3;}',
    ' else if(mode<3.5){float b=sin(t),j=smoothstep(.0,.42,y);p.x*=1.+amp*(.13*b*smoothstep(.0,.35,y)*(1.-j*.5));p.y+=S.y*amp*(-.05*b*(1.-j)+.03*b*j);p.x+=S.x*amp*.12*y*y*sin(y*4.5-t*.8);p.z=S.x*.1*y*sin(y*5.-t);}',
    ' else if(mode<4.5){vec2 o=a-vec2(.62,.4);float r=length(o);p.x+=S.x*amp*.035*r*2.*sin(y*7.+t);p.y+=S.x*amp*.045*r*r*4.*sin(s*8.-t*1.1);dz=amp*r*.5*cos(s*8.-t);}',
    ' else if(mode<5.5){float m=amp*.05*(.25+s);p.y+=S.x*m*sin(s*6.5-t);p.z=S.x*m*1.6*cos(s*6.5-t);dz=m*7.*cos(s*6.5-t);}',
    ' else if(mode<6.5){float m=amp*.13*s*s;p.y+=S.x*m*sin(2.6*s-t);dz=m*1.6*cos(2.6*s-t);}',
    ' else{p.y+=S.y*amp*.012*sin(s*9.+t*2.);p.x+=S.x*amp*.01*sin(y*8.+t*1.6);}',
    ' float c=cos(yaw),n=sin(yaw);p=vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n);float z=1./(1.+p.z/(S.x*2.6));p.xy*=z;',
    ' c=cos(roll);n=sin(roll);p.xy=vec2(p.x*c-p.y*n,p.x*n+p.y*c);',
    ' sh=1.-.55*dz+.10*(.5-y);vec2 o=(P+p.xy)/R*2.-1.;gl_Position=vec4(o.x,-o.y,0.,1.);}'
  ].join('\n');
  var LIFE_F = [
    'precision highp float;varying vec2 q;varying float sh;uniform sampler2D X;uniform vec3 haze;uniform float hz,al,sun,t;',
    'void main(){',
    ' vec4 c=texture2D(X,q);float g=sin(q.x*17.+t*.7+sin(q.y*9.+t))*sin(q.x*9.-t*.5+q.y*14.);',
    ' c.rgb*=clamp(sh,.55,1.35)+sun*.22*max(0.,g)*(1.-q.y);',
    ' c.rgb=mix(c.rgb,haze*c.a,hz);gl_FragColor=c*al;}'
  ].join('\n');
  /* One bubble: a clear middle, a thin edge brightest towards the sun, and a glint. Nothing round inside it. */
  var BUBBLE_V = 'attribute vec2 a;uniform vec2 R,P,S;varying vec2 q;void main(){q=a*2.-1.;vec2 o=(P+q*S)/R*2.-1.;gl_Position=vec4(o.x,-o.y,0.,1.);}';
  var BUBBLE_F = [
    'precision mediump float;varying vec2 q;uniform float al,e;',
    'void main(){float d=length(q)*(1.+e),up=dot(q/max(length(q),.001),vec2(-.55,-.835));',
    ' float body=1.-smoothstep(1.-e,1.+e,d),edge=smoothstep(.70,1.,d);edge*=edge;',
    ' float glint=smoothstep(.80,.97,up)*smoothstep(.58,.70,d)*(1.-smoothstep(.76,.88,d));',
    ' float k=body*(.05+edge*(.50+.22*up)+.75*glint)*al;gl_FragColor=vec4(vec3(.86,.97,1.)*k,k);}'
  ].join('\n');
  var MODES = { fish: 0, shark: 1, flap: 2, jelly: 3, octopus: 4, eel: 5, whale: 6, hover: 7 };
  var RATE = { fish: 5.2, shark: 2.6, flap: 1.5, jelly: 1.7, octopus: 1.4, eel: 2.6, whale: 2.4, hover: 1.2 };
  /* Where the wings are hinged: centre x, y, then the direction along them. */
  var WINGS = { manta: [0.42, 0.52, 0.55, 1.1], 'eagle-ray': [0.45, 0.5, 0.3, 1.2], turtle: [0.5, 0.35, 0.15, 1.1] };

  /* ---- The animals ---- */
  var kinds = {};
  try { kinds = JSON.parse(document.getElementById('swim-kinds').textContent); } catch (e) { /* none on this page */ }
  var swimmers = [];
  document.querySelectorAll('[data-swim]').forEach(function (el, i) {
    var slug = el.dataset.swim, k = kinds[slug]; if (!k) return;
    var n = parseInt(el.dataset.school, 10) || 0;
    var s = {
      el: el, slug: slug, mode: MODES[k.mode], rate: RATE[k.mode] * (0.9 + (i * 37 % 20) / 100), ratio: k.h / k.w,
      path: el.dataset.path || 'hover', face: el.dataset.face === 'r' ? 1 : -1, haze: parseFloat(el.dataset.haze) || 0,
      speed: parseFloat(el.dataset.speed) || 40, tilt: parseFloat(el.dataset.tilt) || 0,
      seed: i * 1.7 + 0.4, off: [0, 0], vel: [0, 0], yaw: 0, near: false, fish: null
    };
    s.yaw = s.face > 0 ? Math.PI : 0;
    if (n) {
      s.fish = [];
      for (var j = 0; j < n; j++) { var a = j * 2.399, r = Math.sqrt(j / n); s.fish.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: s.face * 20, vy: 0, z: 0.62 + (j * 73 % 100) / 180, p: j * 1.3, yaw: s.yaw }); }
      s.fish.sort(function (a, b) { return a.z - b.z; });
    }
    swimmers.push(s);
  });
  function place(s) {
    var r = s.el.getBoundingClientRect();
    s.w = r.width; s.h = s.fish ? r.height : r.width * s.ratio; s.x = r.left + r.width / 2; s.y = r.top + scrollY + r.height / 2; s.on = r.width > 0;
    // The small print it may pass behind.
    s.words = [];
    if (s.on) s.el.closest('section').querySelectorAll('p, .hero__down, .crumb').forEach(function (e) { var b = e.getBoundingClientRect(); if (b.width) s.words.push([b.left, b.right, b.top + scrollY, b.bottom + scrollY]); });
  }
  function stills() {
    swimmers.forEach(function (s) {
      if (s.fish || s.el.firstChild) return;
      var im = new Image(); im.alt = ''; im.loading = 'lazy'; im.sizes = s.el.offsetWidth + 'px'; im.srcset = '/assets/swim/' + s.slug + '-s.webp ' + Math.round(kinds[s.slug].w / 2) + 'w, /assets/swim/' + s.slug + '.webp ' + kinds[s.slug].w + 'w'; im.src = '/assets/swim/' + s.slug + '.webp'; im.width = kinds[s.slug].w; im.height = kinds[s.slug].h;
      if (s.face > 0) im.style.transform = 'scaleX(-1)';
      im.style.opacity = 1 - s.haze * 0.6; s.el.appendChild(im);
    });
  }

  /* ---- Depth on the rope and in the bar ---- */
  var sea = window.sea = { depth: 0, pointer: [-1e4, -1e4], onDepth: [], measure: measure };
  function tellDepth() {
    var y = scrollY + vh * 0.5, last = depths.length && depths[depths.length - 1][0], d = along(depths, Math.min(y, last || y), false);
    if (scrollY < 8 && lineY > 0) d = 0;
    sea.depth = d;
    for (var i = 0; i < sea.onDepth.length; i++) sea.onDepth[i](d, scrollY / Math.max(1, pageH - vh));
  }

  var waterEl = document.getElementById('water'), lifeEl = document.getElementById('life');
  // A machine that would draw this without a graphics card gets the still sea: moving water would only slow its page.
  var wgl = !still && waterEl && waterEl.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  // Some browsers don't admit to it, but the name of what draws does.
  if (wgl) { var named = wgl.getExtension('WEBGL_debug_renderer_info'); if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(wgl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : wgl.RENDERER))) wgl = null; }
  var lgl = null, prog = null, life = null, rising = null, count = 0, tex = {}, running = false, loop = 0;
  var scale = 0.5, px = 1, H = 0, now = 0, last = 0, slow = 0, frames = 0, t0 = performance.now();
  addEventListener('resize', function () { measure(); size(); tellDepth(); });
  addEventListener('load', function () { measure(); tellDepth(); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (Math.abs(doc.scrollHeight - pageH) > 2) measure(); }).observe(document.body);
  addEventListener('scroll', function () { if (!running) tellDepth(); }, { passive: true });

  /* Everything the graphics card holds, made at the start and again if it ever loses it. */
  function begin() {
    prog = wgl && program(wgl, 'attribute vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}', WATER);
    if (!prog) return false;
    wgl.bindBuffer(wgl.ARRAY_BUFFER, wgl.createBuffer());
    wgl.bufferData(wgl.ARRAY_BUFFER, new Float32Array([0, 0, 3, 0, 0, 3]), wgl.STATIC_DRAW);
    wgl.enableVertexAttribArray(0); wgl.vertexAttribPointer(0, 2, wgl.FLOAT, false, 0, 0); wgl.useProgram(prog.p);
    // The animals' canvas: a bendable mesh, drawn once per animal.
    lgl = lgl || lifeEl.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    life = lgl && program(lgl, LIFE_V, LIFE_F); tex = {};
    rising = lgl && program(lgl, BUBBLE_V, BUBBLE_F);
    if (lgl) {
      var NX = 36, NY = 14, v = [], ix = [];
      for (var yy = 0; yy <= NY; yy++) for (var xx = 0; xx <= NX; xx++) v.push(xx / NX, yy / NY);
      for (yy = 0; yy < NY; yy++) for (xx = 0; xx < NX; xx++) { var o = yy * (NX + 1) + xx; ix.push(o, o + 1, o + NX + 1, o + 1, o + NX + 2, o + NX + 1); }
      lgl.bindBuffer(lgl.ARRAY_BUFFER, lgl.createBuffer()); lgl.bufferData(lgl.ARRAY_BUFFER, new Float32Array(v), lgl.STATIC_DRAW);
      lgl.bindBuffer(lgl.ELEMENT_ARRAY_BUFFER, lgl.createBuffer()); lgl.bufferData(lgl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), lgl.STATIC_DRAW);
      lgl.enableVertexAttribArray(0); lgl.vertexAttribPointer(0, 2, lgl.FLOAT, false, 0, 0); count = ix.length;
      lgl.enable(lgl.BLEND); lgl.blendFunc(lgl.ONE, lgl.ONE_MINUS_SRC_ALPHA);
    }
    if (!life) stills();
    doc.classList.add('gl'); doc.classList.toggle('swims', !!life);
    waterEl.width = lifeEl.width = 0; size();
    return true;
  }
  function plain() { running = false; doc.classList.remove('gl', 'swims'); stills(); }
  /* A phone takes the graphics card back from a page left in the background. Until it returns, the still sea stands in. */
  var lost = function (e) { e.preventDefault(); plain(); };
  var back = function () { if (running || wgl.isContextLost() || lgl && lgl.isContextLost()) return; if (begin()) start(); };
  if (wgl) [waterEl, lifeEl].forEach(function (c) { c.addEventListener('webglcontextlost', lost); c.addEventListener('webglcontextrestored', back); });
  function start() { running = true; last = (performance.now() - t0) / 1000; cancelAnimationFrame(loop); loop = requestAnimationFrame(draw); }
  function texture(slug) {
    if (tex[slug]) return tex[slug];
    var e = tex[slug] = { at: 0 }, im = new Image();
    im.onload = function () {
      var go = function (src) {
        if (tex[slug] !== e) return; // The card was lost while this loaded
        e.t = lgl.createTexture(); lgl.bindTexture(lgl.TEXTURE_2D, e.t);
        lgl.pixelStorei(lgl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        lgl.texImage2D(lgl.TEXTURE_2D, 0, lgl.RGBA, lgl.RGBA, lgl.UNSIGNED_BYTE, src);
        lgl.generateMipmap(lgl.TEXTURE_2D);
        lgl.texParameteri(lgl.TEXTURE_2D, lgl.TEXTURE_MIN_FILTER, lgl.LINEAR_MIPMAP_LINEAR);
        lgl.texParameteri(lgl.TEXTURE_2D, lgl.TEXTURE_WRAP_S, lgl.CLAMP_TO_EDGE); lgl.texParameteri(lgl.TEXTURE_2D, lgl.TEXTURE_WRAP_T, lgl.CLAMP_TO_EDGE);
        e.at = now;
      };
      if (im.decode) im.decode().then(function () { go(im); }, function () { go(im); }); else go(im);
    };
    // The widest this animal is anywhere on the page decides which copy to fetch.
    var wide = Math.max.apply(null, swimmers.map(function (s) { return s.slug === slug ? s.fish ? 0 : s.w * px : 0; }));
    im.src = '/assets/swim/' + slug + (wide <= kinds[slug].w / 2 * 1.1 ? '-s' : '') + '.webp';
    return e;
  }

  /* Setting a canvas's size wipes it, and a phone says its window changed whenever its toolbar moves: only a real change counts. */
  function fit(c, w, h) { if (c.width === w && c.height === h) return false; c.width = w; c.height = h; return true; }
  function size() {
    if (!prog) return;
    // The tallest the phone's window gets, so the toolbar sliding away never shows a gap.
    H = Math.max(vh, waterEl.clientHeight || vh);
    var d = Math.min(devicePixelRatio || 1, 2);
    if (fit(waterEl, Math.round(vw * scale * Math.min(d, 1.5)), Math.round(H * scale * Math.min(d, 1.5)))) wgl.viewport(0, 0, waterEl.width, waterEl.height);
    if (lgl) { px = d; if (fit(lifeEl, Math.round(vw * d), Math.round(H * d))) lgl.viewport(0, 0, lifeEl.width, lifeEl.height); }
  }
  addEventListener('pointermove', function (e) { sea.pointer = [e.clientX, e.clientY]; }, { passive: true });
  addEventListener('pointerleave', function () { sea.pointer = [-1e4, -1e4]; });
  addEventListener('touchend', function () { sea.pointer = [-1e4, -1e4]; }, { passive: true });

  function draw(time) {
    if (!running) return;
    loop = requestAnimationFrame(draw);
    if (document.hidden) return;
    now = (time - t0) / 1000; var dt = Math.min(0.05, now - last); last = now;
    // A slow machine gets coarser water rather than a slower page.
    frames++; if (dt > 0.03) slow++; if (frames === 90) { if (slow > 40 && scale > 0.25) { scale *= 0.6; size(); } frames = slow = 0; }
    var y = scrollY;
    tellDepth();
    var u = prog.u, g = wgl, a = along(stops, y, true), m = along(stops, y + H / 2, true), b = along(stops, y + H, true);
    g.uniform2f(u.R, waterEl.width, waterEl.height); g.uniform1f(u.T, now + 20); g.uniform1f(u.L, filmed ? -1e4 : (lineY - y) / H);
    g.uniform1f(u.D, sea.depth); g.uniform1f(u.Y, y / H);
    g.uniform3fv(u.A, a); g.uniform3fv(u.M, m); g.uniform3fv(u.C, b);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (lgl) { lgl.clearColor(0, 0, 0, 0); lgl.clear(lgl.COLOR_BUFFER_BIT); if (rising) bubbles(y); }
    if (life) swim(dt, y, m);
  }
  function put(s, x, y, w, yaw, roll, phase, haze, alpha) {
    var u = life.u; lgl.uniform2f(u.P, x, y); lgl.uniform2f(u.S, w, w * s.ratio); lgl.uniform1f(u.yaw, yaw); lgl.uniform1f(u.roll, roll);
    lgl.uniform1f(u.t, phase); lgl.uniform1f(u.hz, haze); lgl.uniform1f(u.al, alpha); lgl.drawElements(lgl.TRIANGLES, count, lgl.UNSIGNED_SHORT, 0);
  }
  /* A few bubbles going up slowly. Each keeps to its own strip of the window, so no two ever meet, and moves with the page. */
  function bubbles(y) {
    var g = lgl, u = rising.u, n = Math.round(3 + vw / 200), strip = vw / n, line = lineY - y;
    g.useProgram(rising.p); g.uniform2f(u.R, vw, H);
    for (var i = 0; i < n; i++) {
      var a = i * 0.618 % 1, b = (i * 0.755 + 0.31) % 1, r = 4 + 8 * a * a, tall = H + 160;
      var x = (i + 0.3 + 0.4 * b) * strip + Math.sin(now * 0.4 + i * 2.1) * 4;
      var at = ((b * 7.3 + a) * tall - now * (13 + 9 * a) - y) % tall; if (at < 0) at += tall; at -= 80;
      var al = 0.8 * clamp((at - line - r) / 50, 0, 1); if (!al) continue;
      var e = 0.75 / (r * px); g.uniform2f(u.P, x, at); g.uniform2f(u.S, r * (1 + e), r * (1 + e)); g.uniform1f(u.e, e); g.uniform1f(u.al, al);
      g.drawElements(g.TRIANGLES, count, g.UNSIGNED_SHORT, 0);
    }
  }
  /* Behind small print an animal is far off in the blue, so the words stay easy to read: 0 clear of them, 1 behind them. */
  function behindWords(s, x, yy) {
    var k = 0, w = s.w * 0.5, h = s.h * 0.6;
    s.words.forEach(function (b) {
      var dx = Math.max(b[0] - x - w, x - w - b[1], 0), dy = Math.max(b[2] - yy - h, yy - h - b[3], 0);
      k = Math.max(k, smooth(1 - dx / 140) * smooth(1 - dy / 30));
    });
    return k;
  }
  function swim(dt, y, water) {
    var g = lgl, u = life.u, P = sea.pointer, sun = Math.exp(-sea.depth * 0.08);
    g.useProgram(life.p); g.uniform2f(u.R, vw, H); g.uniform1f(u.sun, sun); g.uniform3fv(u.haze, water);
    swimmers.forEach(function (s) {
      if (!s.on) return;
      var top = s.y - y, reach = Math.max(s.h, s.w) * 0.8 + 160;
      if (top < -reach - H * 0.6 || top > H * 1.6 + reach) return;
      var e = texture(s.slug); if (!e.t || top < -reach || top > H + reach) return;
      var fade = Math.min(1, (now - e.at) * 1.4), calm = vw < 700 || vh <= 480, amp = calm && s.mode === 2 ? 0.45 : 1, w = WINGS[s.slug] || [0.5, 0.45, 0.2, 1.1];
      g.bindTexture(g.TEXTURE_2D, e.t); g.uniform1f(u.mode, s.mode); g.uniform4f(u.W, w[0], w[1], w[2], w[3]); g.uniform1f(u.amp, amp);
      if (s.fish) return school(s, dt, top, fade);
      // On a phone an animal has only its own strip of water: smaller wingbeats and less rise and fall keep it inside.
      var t = now * 0.35 + s.seed * 9, x = s.x, yy = top, yaw = s.yaw, roll = s.tilt, haste = 1;
      if (s.path === 'cross') {
        // Out of one side of the window, a turn out of sight, and back.
        var span = vw + s.w * 1.5, trip = span / s.speed, leg = (now + s.seed * 13) / trip % 2, back = leg >= 1, f = back ? leg - 1 : leg;
        if (s.start == null) { s.start = clamp((s.x + s.w * 0.75) / span, 0, 1); }
        f = f + s.start; leg = (Math.floor(f) + (back ? 1 : 0)) % 2; f = f % 1; back = leg === 1;
        var right = (s.face > 0) !== back; f = right ? f : 1 - f;
        x = -s.w * 0.75 + f * span; yaw = right ? Math.PI : 0; yy += Math.sin(now * 0.3 + s.seed) * s.h * (calm ? 0.08 : 0.18); roll += Math.cos(now * 0.3 + s.seed) * 0.05 * (right ? 1 : -1);
      } else {
        var sway = s.mode === 3 ? 0.5 : 1;
        x += Math.sin(t) * s.w * 0.09 * sway; yy += Math.sin(t * 1.63 + 1) * s.w * 0.05; yaw += Math.sin(t * 0.8) * 0.28; roll += Math.cos(t * 1.63 + 1) * 0.045 * -s.face;
        if (s.mode === 3) yy -= Math.sin(now * s.rate - 0.9) * s.h * 0.03;
      }
      // Shy of the pointer.
      var dx = x + s.off[0] - P[0], dy = yy + s.off[1] - P[1], d = Math.hypot(dx, dy) || 1, r = s.w * 0.55 + 60, push = d < r ? (1 - d / r) * 900 : 0;
      s.vel[0] += (dx / d * push - s.off[0] * 5) * dt; s.vel[1] += (dy / d * push - s.off[1] * 5) * dt;
      s.vel[0] *= Math.exp(-dt * 2.6); s.vel[1] *= Math.exp(-dt * 2.6); s.off[0] += s.vel[0] * dt; s.off[1] += s.vel[1] * dt;
      haste = 1 + Math.min(2.2, Math.hypot(s.vel[0], s.vel[1]) / 120);
      s.phase = (s.phase || s.seed * 5) + dt * s.rate * haste;
      put(s, x + s.off[0], yy + s.off[1], s.w, yaw, roll, s.phase, calm ? s.haze : mix(s.haze, Math.max(s.haze, 0.8), behindWords(s, x + s.off[0], yy + s.off[1] + y)), fade);
    });
  }
  /* A school: each fish keeps with its neighbours, circles its patch of water, and scatters. */
  function school(s, dt, top, fade) {
    var F = s.fish, n = F.length, W = s.w / 2, HH = s.h / 2, size = s.size || (s.size = parseFloat(getComputedStyle(s.el).getPropertyValue('--fish')) || 54), P = sea.pointer;
    if (!s.begun) { F.forEach(function (f) { f.x *= W * 0.6; f.y *= HH * 0.6; }); s.begun = 1; }
    var tx = Math.sin(now * 0.21 + s.seed) * W * 0.62, ty = Math.sin(now * 0.34 + s.seed * 2) * HH * 0.45;
    for (var i = 0; i < n; i++) {
      var f = F[i], ax = 0, ay = 0, cx = 0, cy = 0, vx = 0, vy = 0, c = 0;
      for (var j = 0; j < n; j++) if (j !== i) {
        var o = F[j], dx = f.x - o.x, dy = f.y - o.y, q = dx * dx + dy * dy, near = size * 0.75;
        if (q < near * near) { var k = 1 - Math.sqrt(q) / near; ax += dx * k * 0.5; ay += dy * k * 1.1; }
        if (q < size * size * 7) { cx += o.x; cy += o.y; vx += o.vx; vy += o.vy; c++; }
      }
      if (c) { ax += (cx / c - f.x) * 0.10 + (vx / c - f.vx) * 0.9; ay += (cy / c - f.y) * 0.10 + (vy / c - f.vy) * 0.9; }
      ax += (tx - f.x) * 0.16; ay += (ty - f.y) * 0.22 + Math.sin(now * 1.3 + f.p) * 6;
      var px_ = s.x + f.x - P[0], py = top + f.y - P[1], d = Math.hypot(px_, py) || 1;
      if (d < 150) { ax += px_ / d * (150 - d) * 14; ay += py / d * (150 - d) * 10; }
      f.vx += ax * dt; f.vy += ay * dt; var sp = Math.hypot(f.vx, f.vy) || 1, max = d < 200 ? 260 : 74, min = 26;
      if (sp > max) { f.vx *= mix(1, max / sp, 0.12); f.vy *= mix(1, max / sp, 0.12); } else if (sp < min) { f.vx *= min / sp; f.vy *= min / sp; }
      f.vy *= 1 - dt * 0.9; f.x += f.vx * dt; f.y += f.vy * dt;
      var want = f.vx > 0 ? Math.PI : 0; f.yaw += (want - f.yaw) * Math.min(1, dt * 5);
      f.p += dt * s.rate * (0.8 + sp / 90);
      put(s, s.x + f.x, top + f.y, size * f.z, f.yaw, clamp(f.vy / (Math.abs(f.vx) + 40), -0.6, 0.6) * (f.vx > 0 ? 1 : -1), f.p, clamp(s.haze + (1 - f.z) * 0.6, 0, 0.8), fade);
    }
  }
  measure(); tellDepth();
  // The words come first: the sea starts once the page has painted.
  if (begin()) requestAnimationFrame(start); else plain();
})();
