// 배경의 빛과 큰 글자를 그립니다. 외부 라이브러리나 이미지 없이 셰이더로만 만듭니다.

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 uRes, uPtr; uniform float uT, uFill, uOn, uIn;
uniform vec3 uA,uB,uC, pA,pB,pC, uJ,uK; uniform vec4 uS, pS;
uniform sampler2D uTex; uniform vec4 uBox;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }

// 아래에서 올라오는 거품. 먼 것은 작고 또렷하게, 가까운 것은 크고 흐리게 보입니다.
vec3 bubbles(vec3 col, vec2 p, vec3 B, vec3 C){
  for(int i=0;i<3;i++){ float f=float(i);
    float k=i==0?15.:i==1?9.:4.2, blur=i==0?.34:i==1?.30:.60;
    vec2 q=p*k; q.x+=f*3.7; q.y-=uT*(i==0?.62:i==1?.46:.17)+uPtr.y*.05*f;
    vec2 id=floor(q), u=fract(q); float r=hash(id+f*19.);
    if(r>(i==0?.84:i==1?.83:.80)){
      float R=(i==0?.07:i==1?.12:.20)+(i==2?.10:.13)*hash(id+11.);
      vec2 o=vec2(.36+.28*hash(id+3.),.36+.28*hash(id+7.)); o.x+=.05*sin(uT*1.3+r*40.);
      vec2 v=u-o; float d=length(v), e=R*blur;
      float disc=smoothstep(R+e,R-e,d);
      vec2 n=v/max(d,.001); float lit=smoothstep(-.5,1.,dot(n,normalize(vec2(-.55,.8))));
      float rim=smoothstep(R*.55,R,d)*disc;
      float spot=smoothstep(R*(.24+blur*.5),0.,length(v-vec2(-.36,.42)*R));
      float low=smoothstep(R*.5,0.,length(v-vec2(.28,-.46)*R))*disc;
      vec3 hi=mix(C,vec3(1.),.45); float a=i==2?.15:i==1?.34:.30;
      col+=(hi*(rim*(.12+.62*lit)+spot*(i==2?.15:.50))+C*low*.16+B*disc*.07)*a;
    } }
  return col;
}
// 잔 속 술의 결: 한쪽은 또렷하고 한쪽은 번진 빛의 물결을 세 겹 겹칩니다.
vec3 glow(vec2 p, float H, vec3 D, vec3 B, vec3 C, vec4 S){
  float t=uT*.13, c=cos(S.x), s=sin(S.x);
  vec2 q=p-vec2(.5,H*S.y); q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
  vec3 col=D*(1.+.5*smoothstep(1.2,0.,length(p-vec2(.5,H*S.y))));
  for(int i=0;i<3;i++){ float f=float(i);
    float y=S.w*sin(q.x*(2.1-f*.35)+t*(1.5-f*.3)+f*2.1+S.z)+S.w*.42*sin(q.x*4.3-t*1.9+f*4.)+(.36-f*.34);
    y+=uPtr.y*.012*(f+1.)+uPtr.x*.02*(f-1.)*q.x;
    float d=y-q.y;
    float focus=.5+.5*sin(q.x*(1.7+f*.5)+S.z*1.7+f*2.4+t*1.1);
    float soft=mix(.004,.17,focus*focus);
    float body=smoothstep(-soft,soft,d);
    float fall=exp(-max(d,0.)*(5.2-f*1.1));
    vec3 hot=mix(B,C,smoothstep(.35,1.,fall)*(1.-focus*.45));
    vec3 lay=mix(D*.72,hot,fall*(f<.5?.55:f<1.5?.95:.8));
    col=mix(col,lay,body);
    col+=C*exp(-abs(d)*mix(150.,16.,focus))*(1.-focus)*.55;
    col+=B*exp(-max(-d,0.)*9.)*(1.-body)*.16;
  }
  // 물결은 은은한 배경으로만 깔고, 앞은 거품이 채웁니다.
  col=D*1.15+(col-D)*.30+B*.10*smoothstep(1.1,.1,length(p-vec2(.5,H*S.y)));
  return bubbles(col,p,B,C);
}
void main(){
  vec2 px=gl_FragCoord.xy; float m=uRes.x, H=uRes.y/m; vec2 p=px/m;
  float g=hash(px+fract(uT)*91.);

  // 장면 전환: 빛의 수면이 천천히 차오르며 앞 장면을 덮습니다.
  float lv=uFill*(H+.75)-.25+.05*sin(p.x*3.1+uT*1.1)+.022*sin(p.x*6.7-uT*1.7);
  float under=lv-p.y, sf=.03+.09*(.5+.5*sin(p.x*2.6+uT*.6));
  vec3 col;
  if(uFill>=1.) col=glow(p,H,uA,uB,uC,uS);
  else {
    float k=smoothstep(-sf*.3,sf,under);
    vec3 a=k<1.?glow(p,H,pA,pB,pC,pS):vec3(0.), b=k>0.?glow(p,H,uA,uB,uC,uS):vec3(0.);
    col=mix(a,b,k)+uC*exp(-abs(under)*24.)*.45*(1.-uFill*.6);
  }

  if(uOn>.5){
    vec2 uv=(px-uBox.xy)/uBox.zw; uv.y=1.-uv.y;
    float off=1.-uIn;
    if(uv.x>-.05&&uv.x<1.05&&uv.y>-.6&&uv.y<1.6){
      // 초점이 맞으며 나타나기: 세로로 번진 글자가 모여 또렷해집니다.
      float a=0., h=0.;
      if(off>.002){ for(int i=0;i<21;i++){ float o=(float(i)-10.+(g-.5))/10.; vec2 u=uv+vec2(0.,o*off*.42-off*.10);
          if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec4 s=texture2D(uTex,u); float q=(1.-o*o)/13.3; a+=s.r*q; h+=s.g*q; } } }
      else if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ vec4 s=texture2D(uTex,uv); a=s.r; h=s.g; }
      float show=smoothstep(0.,.55,uIn);
      col*=1.-h*.38*show; col+=uC*h*.20*show;
      // 글자 안을 비스듬히 지나가는 빛
      float l=(uv.x-.5)*.55-(uv.y-.5)*.9+.22*sin(uT*.34+uv.x*2.4);
      vec3 ink=mix(uK,uJ,smoothstep(-.42,.18,l));
      col=mix(col,ink,a*show);
    }
  }
  col+=(g-.5)*.010; // 어두운 색이 띠처럼 끊겨 보이지 않을 만큼만
  gl_FragColor=vec4(col,1.);
}`;

/** 장면마다의 빛: [바탕, 중간빛, 가장 밝은 빛, 글자 밝은 쪽, 글자 어두운 쪽], 물결의 [기울기, 높이, 모양, 굴곡] */
export const DRINKS = {
    cherry: [['#12030a', '#b5122f', '#ff9466', '#fffaf1', '#ffb591'], [.42, .60, .4, .13]],
    ale: [['#120802', '#b65406', '#ffcf78', '#fffbef', '#ffc46b'], [-.34, .52, 2.2, .15]],
    melon: [['#02100c', '#0c7a58', '#c8f7a0', '#fbffee', '#9fe8a8'], [.75, .46, 3.4, .12]],
    milk: [['#150510', '#b82a5e', '#ffc3bd', '#fff8f4', '#ffa9b4'], [-.6, .55, 5.1, .14]],
    blue: [['#03061a', '#1c3fca', '#9fd0ff', '#f7fbff', '#8fb6ff'], [.25, .42, 1.3, .17]],
    stout: [['#0c0604', '#7a3a14', '#ffc583', '#fff6e6', '#f0b269'], [-.18, .66, 4.2, .10]],
    bar: [['#030c0b', '#0b5a4c', '#f3c27c', '#fff8ea', '#f2bf7c'], [-.12, .20, .9, .09]],
    lime: [['#0a0d02', '#6d8d08', '#f0ffa0', '#fffff0', '#d9ef7a'], [.55, .5, 2.9, .13]],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const shapes = new Map();
/** 글자 모양을 텍스처로 만듭니다. R은 또렷한 글자, G는 둘레에 번지는 빛입니다. */
export function letters(lines, font) {
    const key = lines.join('\n');
    if (shapes.has(key)) return shapes.get(key);
    const c = document.createElement('canvas');
    let g = c.getContext('2d', { willReadFrequently: true });
    const tight = (ctx, size) => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * .055}px`; };
    const base = 200;
    g.font = `${base}px ${font}`;
    tight(g, base);
    const wide = Math.max(...lines.map(l => g.measureText(l).width));
    const size = Math.min(380, base * 820 / wide);
    const lh = size * (/[가-힣]/.test(key) ? .98 : /[a-z]/.test(key) ? .9 : .80), pad = Math.ceil(size * .1);
    const w = c.width = Math.ceil(wide / base * size) + pad * 2;
    const h = c.height = Math.ceil(lh * lines.length + size * .06) + pad * 2;
    g = c.getContext('2d', { willReadFrequently: true });
    g.font = `${size}px ${font}`;
    tight(g, size);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const shift = 'letterSpacing' in g ? size * .0275 : 0;
    lines.forEach((l, i) => {
        const m = g.measureText(l);
        // 소문자가 섞인 줄은 글자 높이에 흔들리지 않게 기준선을 맞춥니다.
        const y = /[a-z]/.test(key) ? size * .36 : (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
        g.fillText(l, w / 2 - shift, pad + lh * i + lh / 2 + y);
    });
    const px = g.getImageData(0, 0, w, h).data;
    // 아주 작게 줄였다 늘려 값싸게 흐립니다.
    const s = document.createElement('canvas');
    s.width = Math.max(2, Math.round(w / 26));
    s.height = Math.max(2, Math.round(h / 26));
    const sg = s.getContext('2d');
    sg.imageSmoothingQuality = 'high';
    sg.drawImage(c, 0, 0, s.width, s.height);
    g.clearRect(0, 0, w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(s, 0, 0, w, h);
    const soft = g.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(w * h * 4);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        const edge = Math.min(x, y, w - 1 - x, h - 1 - y) / pad;
        data[i] = px[i + 3];
        data[i + 1] = soft[i + 3] * Math.min(1, edge);
        data[i + 3] = 255;
    }
    const made = { w, h, data };
    if (shapes.size > 40) shapes.clear();
    shapes.set(key, made);
    return made;
}

const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

export class Light {
    constructor(canvas) {
        this.canvas = canvas;
        const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
        if (!gl) throw new Error('WebGL 없음');
        const prog = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src); gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
            gl.attachShader(prog, s);
        }
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a');
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        this.loc = Object.fromEntries(['uRes', 'uT', 'uFill', 'uOn', 'uIn', 'uA', 'uB', 'uC', 'pA', 'pB', 'pC', 'uJ', 'uK', 'uS', 'pS', 'uBox', 'uPtr'].map(n => [n, gl.getUniformLocation(prog, n)]));
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.drink = this.prev = 'cherry';
        this.anchor = null;
        this.ptr = [0, 0];
        this.aim = [0, 0];
        this.born = performance.now();
        this.start = this.born - 5000;
        this.scale = Math.min(devicePixelRatio || 1, 1.5);
        this.slow = 0;
        this.last = 0;
        this.alive = true;
        this.tick = this.tick.bind(this);
        requestAnimationFrame(this.tick);
    }

    /** 빛을 바꾸고, anchor 요소 자리에 큰 글자를 놓습니다. */
    pour(drink, anchor, art) {
        const gl = this.gl;
        this.prev = this.drink;
        this.drink = drink;
        this.anchor = art ? anchor : null;
        this.start = this.still ? -1e9 : performance.now();
        if (art) {
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, art.w, art.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, art.data);
        }
    }

    tick(now) {
        if (!this.alive) return;
        requestAnimationFrame(this.tick);
        if (document.hidden) return;
        // 느린 기기에서는 해상도를 낮춰 부드럽게 유지합니다.
        const dt = now - this.last;
        this.last = now;
        if (dt > 34 && dt < 400) this.slow++; else this.slow = Math.max(0, this.slow - 1);
        if (this.slow > 25 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .75); this.slow = 0; }
        const box = this.canvas.getBoundingClientRect();
        const w = Math.max(1, Math.round(box.width * this.scale)), h = Math.max(1, Math.round(box.height * this.scale));
        if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
        this.draw(now, w, h, box);
    }

    draw(now, w, h, box) {
        const { gl, loc } = this;
        const [cur, shape] = DRINKS[this.drink], [old, oldShape] = DRINKS[this.prev];
        const c = cur.map(rgb), p = old.map(rgb);
        const age = (now - this.start) / 1000, fill = Math.min(1, age / 1.5);
        gl.viewport(0, 0, w, h);
        gl.uniform2f(loc.uRes, w, h);
        gl.uniform1f(loc.uT, this.still ? 3 : (now - this.born) / 1000 + 3);
        gl.uniform1f(loc.uFill, fill < .5 ? 4 * fill ** 3 : 1 - (2 - 2 * fill) ** 3 / 2);
        ['uA', 'uB', 'uC', 'uJ', 'uK'].forEach((n, i) => gl.uniform3fv(loc[n], c[i]));
        ['pA', 'pB', 'pC'].forEach((n, i) => gl.uniform3fv(loc[n], p[i]));
        gl.uniform4fv(loc.uS, shape);
        gl.uniform4fv(loc.pS, oldShape);
        const on = box && this.anchor?.isConnected;
        gl.uniform1f(loc.uOn, on ? 1 : 0);
        if (on) {
            const r = this.anchor.getBoundingClientRect(), k = w / box.width;
            gl.uniform4f(loc.uBox, (r.left - box.left) * k, h - (r.bottom - box.top) * k, r.width * k, r.height * k);
            gl.uniform1f(loc.uIn, this.still ? 1 : ease((age - .55) / 1.5));
        }
        this.ptr = this.ptr.map((v, i) => v + (this.aim[i] - v) * .05);
        gl.uniform2f(loc.uPtr, ...this.ptr);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /** 저장용 배경을 원하는 크기로 한 장 그려 ctx에 옮깁니다. */
    snapshot(ctx, w, h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.draw(performance.now() + 1e5, w, h, null);
        ctx.drawImage(this.canvas, 0, 0);
    }

    destroy() {
        this.alive = false;
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
