/* The three WebGL backgrounds: aurora, tide, black hole. theme.js loads this file only when one of them is picked.
   SCENES.start(name, colour) returns false when the browser has no WebGL, and the page keeps its grid.
   Everything is drawn by the shaders below: no libraries, no pictures. */
(function () {
  'use strict';
  // per colour: main, second, deep
  var PAL = {
    blue: [[.36, .66, 1], [.16, .95, .74], [.45, .32, 1]],
    red: [[.86, .09, .13], [1, .34, .12], [.42, .02, .05]],
    orange: [[1, .50, .12], [1, .80, .34], [.70, .17, .03]]
  };
  var HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'uniform vec2 uSize;uniform float uT,uPx;uniform vec3 uA,uB,uC;uniform vec4 uCalm;uniform vec2 uHole;uniform float uR;\n';
  var LIB =
    'float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n' +
    'float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n' +
    // where the headline sits, everything is turned down so the words stay readable
    'float calm(vec2 c){vec2 d=max(uCalm.xy-c,c-uCalm.zw);return mix(.19,1.,smoothstep(-10.,130.,max(d.x,d.y)));}\n' +
    'vec3 star(vec2 p,float cell){vec2 i=floor(p/cell),f=fract(p/cell);float k=h1(i+7.);vec2 o=.2+.6*vec2(h1(i+1.3),h1(i+4.7));' +
    'float d=length(f-o)*cell,m=pow(h1(i+9.1),5.);float tw=.75+.25*sin(uT*(.6+k*2.)+k*40.);' +
    'return step(.45,k)*(.22+m)*tw*smoothstep(.7+m*.9,0.,d)*mix(vec3(.8,.88,1.),vec3(1.,.93,.84),h1(i+2.2));}\n';
  var QUAD = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var OUT = 'gl_FragColor=vec4(col,clamp(max(max(col.r,col.g),col.b),a,1.));}';

  var AURORA = HEAD + LIB +
    'void main(){vec2 c=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;float a=0.;vec3 col=star(c,46.)+star(c+400.,83.);' +
    'float x=(c.x-uSize.x*.5)/620.,y=c.y/clamp(uSize.y,600.,1000.);' +
    'for(int i=0;i<4;i++){float n=float(i),s=1.+n*.35;' +
    'float X=x*s+n*3.7;' +
    'float fold=(no(vec2(X*1.6+uT*.05,uT*.09+n*5.))-.5)*1.1+(no(vec2(X*4.-uT*.07,uT*.13+n))-.5)*.28;' +
    'float base=.34+.10*n+.11*sin(X*1.5+uT*.10+n*2.1)+.17*fold;' +
    'float d=base-y,u=X+fold*.55;' +
    'float ray=.30+.45*no(vec2(u*17.,uT*.22+n*3.))+.55*pow(no(vec2(u*52.+n*11.,uT*.5)),2.);' +
    'float len=mix(3.,8.5,no(vec2(u*3.,uT*.12+n*8.)));' +
    'float g=smoothstep(-.012,.018,d)*exp(-max(d,0.)*len)+.10*exp(-abs(d)*16.);' +
    'float slow=smoothstep(.22,.75,no(vec2(X*.8-uT*.06,n*4.+uT*.05)));' +
    'vec3 k=mix(uB,uA,smoothstep(.0,.17,d));k=mix(k,uC,smoothstep(.14,.42,d));' +
    'k+=.35*exp(-abs(d-.012)*90.);' +
    'col+=k*g*ray*slow*(1.05-.15*n);}' +
    'col*=calm(c);col=1.-exp(-col*1.25);' + OUT;

  // light bent round a black hole: rays near it are walked step by step through the real curved path
  var HOLE = HEAD + LIB +
    'float np(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float x0=mod(i.x,w),x1=mod(i.x+1.,w);' +
    'return mix(mix(h1(vec2(x0,i.y)),h1(vec2(x1,i.y)),f.x),mix(h1(vec2(x0,i.y+1.)),h1(vec2(x1,i.y+1.)),f.x),f.y);}\n' +
    // the disk's gas: inner rings run faster; two copies fade in and out so it never winds itself into mush
    'float gas(float r,float ph){float w=5.2/pow(r,1.5),s=0.;for(int k=0;k<2;k++){float q=uT/9.+float(k)*.5,f=fract(q);' +
    'float an=(ph-w*f*9.*.55)/6.28318;float sd=floor(q)*17.+float(k)*5.;' +
    's+=(1.-abs(2.*f-1.))*(np(vec2(an*10.,r*2.1+sd),10.)*.5+np(vec2(an*26.,r*5.+sd),26.)*.32+np(vec2(an*60.,r*11.+sd),60.)*.18);}return s;}\n' +
    'void main(){vec2 c=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;vec2 p=(c-uHole)/uR*2.6;p.y=-p.y;' +
    'float ro=-.32;p=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*p;float b2=dot(p,p),b=sqrt(b2);' +
    // the sky behind drifts, so you can watch stars slide round the rim
    'vec2 q=p*(1.-11./max(b2,.6))*uR/2.6;q+=vec2(uT*7.,uT*1.6);' +
    'vec3 col=star(q,46.)*min(1.6,1.+6./b2)+star(q*.8+300.,71.);float a=0.,cr=0.;' +
    'vec3 disk=vec3(0.);float through=1.,dead=0.;' +
    'if(b<11.5){float ti=.20;vec3 dir=vec3(0.,-sin(ti),-cos(ti)),up=vec3(0.,cos(ti),-sin(ti));' +
    'vec3 o=vec3(p.x,0.,0.)+up*p.y-dir*13.,v=dir;vec3 hv=cross(o,v);float h2=dot(hv,hv);' +
    'for(int i=0;i<96;i++){float r2=dot(o,o),r=sqrt(r2);if(r<1.02){dead=1.;break;}if(r>15.&&dot(o,v)>0.)break;' +
    'float dt=clamp(r*.13,.05,1.1);v+=-1.5*h2*o/(r2*r2*r)*dt;vec3 n=o+v*dt;' +
    'if(o.y*n.y<0.){cr+=1.;vec3 m=mix(o,n,o.y/(o.y-n.y));float R=length(m.xz);if(R>2.7&&R<10.){' +
    'float ed=smoothstep(2.7,3.3,R)*smoothstep(10.,5.,R),g=gas(R,atan(m.z,m.x));' +
    'float side=dot(normalize(vec3(-m.z,0.,m.x)),-normalize(v))/sqrt(R)*1.15;float dop=pow(1./(1.-side*.75),3.);' +
    'float hot=pow(3.2/R,1.7);vec3 k=mix(uC*.9,uA,smoothstep(.08,.45,hot));k=mix(k,uB*.55+uA*.45,smoothstep(.35,.8,hot)*.55);k=mix(k,vec3(1.,.97,.93),smoothstep(.75,1.7,hot*dop)*.8);' +
    'float den=ed*smoothstep(.16,.72,g)*(cr>2.5?0.:1.);disk+=through*k*den*(.22+1.45*hot)*min(dop,2.6);through*=1.-.72*den;}}o=n;}}' +
    'col=col*through*(1.-dead)+disk;a=dead*(1.-0.)*.96+(1.-through)*.6;' +
    'col+=uA*.10*exp(-b*.34)*(1.-dead);' +
    'float k=calm(c);col*=k;a*=mix(.75,1.,k);col=1.-exp(-col*1.15);' + OUT;

  // tide: the sky and the glow on the horizon, then the sea itself as a sheet of lit points
  var SKY = HEAD + LIB +
    'void main(){vec2 c=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;float a=0.,y=c.y-uHole.y,x=(c.x-uHole.x)/max(uSize.x,700.);' +
    'vec3 col=(star(c,46.)+star(c+400.,83.))*smoothstep(0.,-90.,y);' +
    'float g=exp(-x*x*5.);col+=uA*g*(y<0.?exp(y/70.)*.42:exp(-y/26.)*.30);col+=mix(uA,vec3(1.),.55)*g*exp(-abs(y)/1.6)*.55;' +
    'col*=mix(calm(c),1.,.25);' + OUT;
  var SEA_V = 'precision highp float;attribute vec2 p;uniform vec2 uSize;uniform float uT,uPx,uR;uniform vec2 uHole;uniform vec4 uCalm;uniform vec3 uPing[4];varying float vL,vP;\n' +
    'float w(vec2 d,vec2 q,float f,float s){float k=sin(dot(d,q)*f+uT*s)*.5+.5;return pow(k,2.2);}\n' +
    'void main(){float F=max(uSize.y-uHole.y,320.)*1.12,Z=exp(mix(.35,3.7,p.y));vec2 q=vec2(p.x*uSize.x*.56/F*Z,Z);' +
    'float h=w(vec2(.25,1.),q,1.15,1.05)*.40+w(vec2(-.62,.78),q,1.7,1.35)*.28+w(vec2(.86,.5),q,2.4,1.7)*.19+w(vec2(-.3,-.95),q,4.2,2.3)*.13;' +
    'float ping=0.;for(int i=0;i<4;i++){float ag=uPing[i].z;if(ag>0.&&ag<6.){float D=length(q-uPing[i].xy)-ag*2.1;ping+=(exp(-D*D*22.)+.35*exp(-(D+.55)*(D+.55)*30.))*pow(1.-ag/6.,1.5);}}' +
    'h+=ping*.10;vec2 s=vec2(uHole.x+q.x*F/Z,uHole.y+(1.-(h-.35)*.50)*F/Z);' +
    'gl_Position=vec4(s.x/uSize.x*2.-1.,1.-s.y/uSize.y*2.,0.,1.);' +
    'float fog=smoothstep(36.,7.,Z);gl_PointSize=uPx*uR*clamp(4.6/pow(Z,.55)*(.55+h*1.25)+ping*1.8,1.5,7.);' +
    'vec2 dd=max(uCalm.xy-s,s-uCalm.zw);float c=mix(.15,1.,smoothstep(-10.,130.,max(dd.x,dd.y)));' +
    'vL=(.20+pow(h,1.7)*3.1)*mix(.42,1.,fog)*c;vP=ping*c;}';
  var SEA_F = 'precision mediump float;uniform vec3 uA,uB;varying float vL,vP;void main(){float d=length(gl_PointCoord-.5);float m=smoothstep(.5,.18,d);' +
    'vec3 col=mix(uA*.85,mix(uA,vec3(1.),.6),smoothstep(.7,1.7,vL))*vL+mix(uB,vec3(1.),.35)*vP*1.7;col*=m;gl_FragColor=vec4(col,max(max(col.r,col.g),col.b));}';

  var cv = null, gl = null, progs = {}, quad, sea, seaN = 0, name = '', pal = PAL.blue, raf = 0, last = 0, T = 0, W = 0, H = 0, scale = 1, slow = [], calm = [0, 0, 0, 0], hole = [0, 0], R = 60, pings = [], nextPing = 1.2;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  function prog(key, v, f) {
    if (progs[key]) return progs[key];
    var P = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(key + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(P, s);
    });
    gl.bindAttribLocation(P, 0, 'p'); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(key + ': ' + gl.getProgramInfoLog(P));
    var u = {}; return (progs[key] = { p: P, u: function (n) { return n in u ? u[n] : (u[n] = gl.getUniformLocation(P, n)); } });
  }
  function build() {
    if (name === 'tide') { prog('sky', QUAD, SKY); prog('sea', SEA_V, SEA_F); } else prog(name, QUAD, name === 'aurora' ? AURORA : HOLE);
  }
  function layout() {
    var w = window.innerWidth, h = window.innerHeight; if (w === W && Math.abs(h - H) < 120) { measure(); return; }
    W = w; H = h; measure(); size();
    // the sea: more points on wider screens
    var nx = Math.min(800, Math.round(W / 5)), ny = 150, d = new Float32Array(nx * ny * 2), i = 0;
    for (var y = 0; y < ny; y++) for (var x = 0; x < nx; x++) { d[i++] = (x + (y % 2) * .5 + .25) / nx * 2 - 1; d[i++] = y / (ny - 1); }
    if (!sea) sea = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sea); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); seaN = nx * ny;
  }
  // soft pictures need few pixels: a cap keeps huge screens fast. The sea's points are cheap and stay sharp.
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), cap = name === 'tide' ? 6e6 : name === 'hole' ? 2.2e6 : 1.1e6;
    var px = Math.min(dpr, Math.sqrt(cap / (W * H))) * scale;
    cv.width = Math.max(1, Math.round(W * px)); cv.height = Math.max(1, Math.round(H * px));
  }
  function measure() {
    var h = document.querySelector('.intro h1'), p = document.querySelector('.intro p'), y = window.scrollY, r, l;
    if (h) {
      var g = document.createRange(); g.selectNodeContents(h); r = g.getBoundingClientRect(); g.selectNodeContents(p || h); l = g.getBoundingClientRect();
      var lib = document.querySelector('.lib-head,.toc'), low = lib ? lib.getBoundingClientRect().bottom : l.bottom;
      calm = [Math.min(r.left, l.left), r.top + y, Math.max(r.right, l.right), low + y];
    } else calm = [-999, -999, -998, -998];
    var wide = W >= 900;
    if (name === 'tide') { hole = [W * .5, wide ? 92 : 78]; R = Math.max(1, Math.min(1.5, W / 4000)); }   // here R is the dot size
    else {
      R = wide ? Math.max(50, Math.min(92, H * .072)) : 40;
      var edge = Math.min(W, W / 2 + 590); hole = wide ? [Math.max((calm[2] + edge) / 2 + 20, W * .7 > edge ? 0 : calm[2] + 150), 222] : [W * .74, 128];
      if (W > 1900) { R = Math.min(H * .125, (W / 2 - 590) * .2, 190); hole = [W / 2 + 590 + (W / 2 - 590) * .46, H * .42]; }   // room beside the page: go big
    }
  }
  function use(P, sy) {
    gl.useProgram(P.p); gl.uniform2f(P.u('uSize'), W, H); gl.uniform1f(P.u('uT'), T); gl.uniform1f(P.u('uPx'), cv.width / W); gl.uniform1f(P.u('uR'), R);
    gl.uniform3fv(P.u('uA'), pal[0]); gl.uniform3fv(P.u('uB'), pal[1]); gl.uniform3fv(P.u('uC'), pal[2]);
    gl.uniform4f(P.u('uCalm'), calm[0], calm[1] - sy, calm[2], calm[3] - sy); gl.uniform2f(P.u('uHole'), hole[0], hole[1]);
  }
  function bind(b) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  function draw() {
    var sy = window.scrollY;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
    var P = progs[name === 'tide' ? 'sky' : name]; use(P, sy); bind(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (name !== 'tide') return;
    P = progs.sea; use(P, sy); var a = new Float32Array(12);
    for (var i = 0; i < 4; i++) if (pings[i]) a.set([pings[i].x, pings[i].z, T - pings[i].t], i * 3);
    gl.uniform3fv(P.u('uPing[0]'), a); bind(sea); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, seaN);
  }
  function ping(x, z) { pings.unshift({ x: x, z: z, t: T - .01 }); pings.length = Math.min(pings.length, 4); }
  function frame(now) {
    raf = 0; if (!cv || !name) return;
    var ms = now - last, dt = Math.min(.05, ms / 1000 || 0); last = now;
    if (still.matches) { T = 14; pings = []; draw(); return; }          // reduced motion: one still picture
    T += dt; nextPing -= dt;
    if (name === 'tide' && nextPing <= 0) { ping((Math.random() - .5) * 5, 2.2 + Math.random() * 4); nextPing = 3.2 + Math.random() * 2.5; }
    draw();
    // a slow graphics chip gets a softer picture instead of a slow page
    if (ms < 200) slow.push(ms); if (slow.length >= 45) { slow.sort(function (a, b) { return a - b; }); if (slow[22] > 23 && scale > .4) { scale *= .78; size(); } slow = []; }
    raf = requestAnimationFrame(frame);
  }
  function run() { if (cv && name && !raf && !document.hidden) { last = performance.now(); slow = []; raf = requestAnimationFrame(frame); } }

  window.addEventListener('resize', function () { if (cv && name) { layout(); run(); } });
  window.addEventListener('scroll', function () { if (cv && name && still.matches) run(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else run(); });
  if (still.addEventListener) still.addEventListener('change', run);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (cv && name) { measure(); run(); } });
  // on the tide, a click or tap on the open water sends out a ping of its own
  document.addEventListener('pointerdown', function (e) {
    if (name !== 'tide' || still.matches || (e.target.closest && e.target.closest('a,button,.game,.card,.soon,.detail'))) return;
    var F = Math.max(H - hole[1], 320) * 1.12, dy = e.clientY - hole[1]; if (dy < 12) return;
    var z = F / dy; ping((e.clientX - hole[0]) * z / F, z); nextPing = Math.max(nextPing, 2.5);
  });

  window.SCENES = {
    start: function (which, colour) {
      pal = PAL[colour] || PAL.blue;
      if (cv && which === name) { run(); return true; }
      try {
        if (!cv) {
          cv = document.createElement('canvas'); cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true');
          gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
          if (!gl) { cv = null; return false; }
          cv.addEventListener('webglcontextlost', function () { window.SCENES.stop(); });
          progs = {}; sea = null; quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          W = 0; document.body.insertBefore(cv, document.body.firstChild);
        }
        name = which; scale = 1; slow = []; T = 14 + Math.random() * 30; pings = []; nextPing = .6; build(); layout(); size(); run();
        document.documentElement.setAttribute('data-scene', which); return true;
      } catch (e) { if (window.console) console.warn('background: ' + e.message); window.SCENES.stop(); return false; }
    },
    stop: function () {
      cancelAnimationFrame(raf); raf = 0; name = ''; document.documentElement.removeAttribute('data-scene');
      if (cv) { var x = gl && gl.getExtension('WEBGL_lose_context'), old = cv; cv = null; old.remove(); if (x && !gl.isContextLost()) x.loseContext(); gl = null; }
    }
  };
})();
