// 배경의 술과 큰 글자를 그립니다. 외부 라이브러리나 이미지 없이 셰이더로만 만듭니다.

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uT, uFill, uOn, uPop;
uniform vec3 uA,uB,uC, pA,pB,pC, uJ,uK;
uniform sampler2D uTex; uniform vec4 uBox; uniform vec2 uPtr;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }

float field(vec2 p){
  float t=uT*.22;
  for(int i=1;i<5;i++){ float f=float(i);
    p.x+=.62/f*sin(f*1.25*p.y+t*1.3+f*1.7);
    p.y+=.55/f*cos(f*1.15*p.x-t+f*2.3); }
  return .5+.5*sin(p.x*1.15+p.y*1.6);
}
// 걸쭉한 액체 표면: 높이에서 기울기를 구해 빛을 얹습니다.
vec3 liquid(vec2 p, vec3 a, vec3 b, vec3 c){
  p*=1.25; float e=.02;
  float h=field(p), hx=field(p+vec2(e,0.)), hy=field(p+vec2(0.,e));
  vec3 n=normalize(vec3((h-hx)/e*.5,(h-hy)/e*.5,1.));
  vec3 col=mix(a,b,smoothstep(.05,.8,h));
  col=mix(col,c,smoothstep(.72,1.,h)*.55);
  vec3 l=normalize(vec3(-.45,.75,.7));
  col*=.86+.22*dot(n,l);
  float s=max(dot(reflect(vec3(0.,0.,-1.),n),l),0.);
  col+=mix(c,vec3(1.),.5)*(pow(s,26.)*.5+pow(s,5.)*.07);
  return col;
}
vec3 bubbles(vec3 col, vec2 p, vec3 c){
  for(int i=0;i<2;i++){ float f=float(i), k=5.+f*6.;
    vec2 q=p*k; q.y-=uT*(.35+.25*f); vec2 id=floor(q); float r=hash(id+f*17.);
    if(r>.80){ vec2 o=vec2(.3+.4*hash(id+3.),.3+.4*hash(id+7.)); o.x+=.08*sin(uT*1.5+r*40.);
      float R=.06+.15*hash(id+11.), d=length(fract(q)-o);
      float ring=smoothstep(R,R*.86,d)*smoothstep(R*.55,R,d);
      float dot_=smoothstep(R*.28,R*.12,length(fract(q)-o-vec2(-.35,.35)*R));
      col=mix(col,mix(c,vec3(1.),.6),ring*.5+dot_*.8); } }
  return col;
}
void main(){
  vec2 px=gl_FragCoord.xy; float m=uRes.x;
  vec2 p=px/m; float H=uRes.y/m;

  // 새 잔을 따르면 수위가 올라오면서 앞 장면을 덮습니다.
  float lv=uFill*(H+.5)-.22+.035*sin(p.x*7.+uT*3.)+.02*sin(p.x*15.-uT*4.2);
  float under=lv-p.y;
  vec3 A=uA,B=uB,C=uC; float inNew=step(0.,under);
  if(inNew<.5){A=pA;B=pB;C=pC;}

  vec2 uv=(px-uBox.xy)/uBox.zw; vec2 ctr=uv-.5; ctr/=max(uPop,.001); uv=ctr+.5; uv.y=1.-uv.y;
  bool inside=uOn>.5 && uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.;
  vec4 t=vec4(0.); if(inside) t=texture2D(uTex,uv);
  vec3 col;
  if(t.a<.99||!inside){
    col=bubbles(liquid(p,A,B,C),p,C);
    float foam=smoothstep(.085,.06,abs(under-.03)+.03*hash(floor(p*60.))*.6);
    if(uFill<.999) col=mix(col,mix(C,vec3(1.),.75),foam*.95);
  } else col=vec3(0.);
  if(inside&&t.a>.002){
    // 납작한 글자가 창이 되어, 그 안으로 다른 술이 흐릅니다.
    vec3 body=liquid(p*1.15+vec2(3.7,1.9)+uPtr*.06,uK,mix(uK,uJ,.62),uJ);
    body=min(body*1.16,vec3(1.));
    col=mix(col,body,t.a);
  }
  col+=(hash(px+fract(uT)*7.)-.5)*.035;
  gl_FragColor=vec4(col,1.);
}`;

/** 각 장면의 술 색. [어두운 쪽, 중심, 밝은 쪽, 글자 밝은 색, 글자 어두운 색] */
export const DRINKS = {
    cherry: ['#8d0f2c', '#d81e3f', '#ff7d6b', '#fffdf5', '#ffd3b8'],
    ale: ['#f08a00', '#ffb21f', '#ffe48a', '#e8322f', '#8a0c1a'],
    melon: ['#12a868', '#4fd67c', '#d4ff9a', '#1464b4', '#06304f'],
    milk: ['#ff8fab', '#ffb9c9', '#fff0ee', '#f0264f', '#95082f'],
    blue: ['#0b2a8f', '#1f55dd', '#77b6ff', '#fffbd0', '#ffd43a'],
    stout: ['#130a08', '#35190f', '#a8672c', '#fff3d9', '#f0c078'],
    lime: ['#a8cf00', '#d3ee2c', '#faffb8', '#e5206f', '#7a0a45'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const shapes = new Map();
/** 글자 모양을 텍스처로 만듭니다. */
export function letters(lines, font) {
    const key = lines.join('\n');
    if (shapes.has(key)) return shapes.get(key);
    const c = document.createElement('canvas');
    let g = c.getContext('2d', { willReadFrequently: true });
    const base = 200;
    g.font = `${base}px ${font}`;
    if ('letterSpacing' in g) g.letterSpacing = `${-base * .055}px`;
    const wide = Math.max(...lines.map(l => g.measureText(l).width));
    const size = Math.min(380, base * 820 / wide);
    const lh = size * (/[가-힣]/.test(key) ? .98 : .80), pad = Math.ceil(size * .1);
    const w = c.width = Math.ceil(wide / base * size) + pad * 2;
    const h = c.height = Math.ceil(lh * lines.length + size * .06) + pad * 2;
    g = c.getContext('2d', { willReadFrequently: true });
    g.font = `${size}px ${font}`;
    if ('letterSpacing' in g) g.letterSpacing = `${-size * .055}px`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => {
        const m = g.measureText(l);
        g.fillText(l, w / 2 - ('letterSpacing' in g ? size * .0275 : 0), pad + lh * i + lh / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
    const made = { w, h, data: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) };
    if (shapes.size > 40) shapes.clear();
    shapes.set(key, made);
    return made;
}

export class Liquid {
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
        this.u = n => gl.getUniformLocation(prog, n);
        this.loc = Object.fromEntries(['uRes', 'uT', 'uFill', 'uOn', 'uPop', 'uA', 'uB', 'uC', 'pA', 'pB', 'pC', 'uJ', 'uK', 'uBox', 'uPtr'].map(n => [n, this.u(n)]));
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

    /** 술을 바꾸고, anchor 요소 자리에 큰 글자를 놓습니다. */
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
        const c = DRINKS[this.drink].map(rgb), p = DRINKS[this.prev].map(rgb);
        const age = (now - this.start) / 1000;
        const fill = Math.min(1, age / .95);
        gl.viewport(0, 0, w, h);
        gl.uniform2f(loc.uRes, w, h);
        gl.uniform1f(loc.uT, this.still ? 3 : (now - this.born) / 1000 + 3);
        gl.uniform1f(loc.uFill, fill * fill * (3 - 2 * fill));
        ['uA', 'uB', 'uC', 'uJ', 'uK'].forEach((n, i) => gl.uniform3fv(loc[n], c[i]));
        ['pA', 'pB', 'pC'].forEach((n, i) => gl.uniform3fv(loc[n], p[i]));
        const on = box && this.anchor?.isConnected;
        gl.uniform1f(loc.uOn, on ? 1 : 0);
        if (on) {
            const r = this.anchor.getBoundingClientRect(), k = w / box.width;
            gl.uniform4f(loc.uBox, (r.left - box.left) * k, h - (r.bottom - box.top) * k, r.width * k, r.height * k);
            // 통통 튀며 나타나기
            const t = Math.max(0, age - .35);
            gl.uniform1f(loc.uPop, this.still ? 1 : t <= 0 ? .001 : 1 - Math.exp(-6.5 * t) * Math.cos(13 * t));
        }
        this.ptr = this.ptr.map((v, i) => v + (this.aim[i] - v) * .08);
        const sway = this.still ? 0 : Math.sin(now / 1400) * .5;
        gl.uniform2f(loc.uPtr, this.ptr[0] + sway, this.ptr[1]);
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
