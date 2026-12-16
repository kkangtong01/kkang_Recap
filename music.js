// 배경음. 음원 파일 없이 악보를 그 자리에서 연주해 만듭니다.

const BPM = 86, BEAT = 60 / BPM, BARS = 16, RATE = 32000;
const LENGTH = BARS * 4 * BEAT, TAIL = 3;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

// [베이스 음, 다음 강박 음, 건반 화음]
const CHORDS = [
    [41, 48, [57, 60, 64, 67]], [38, 45, [53, 57, 60, 64]], [43, 38, [53, 58, 62, 69]], [36, 43, [52, 58, 62, 69]],
    [45, 40, [55, 60, 64, 71]], [38, 45, [54, 60, 63, 69]], [43, 38, [53, 58, 62, 69]], [36, 43, [52, 58, 62, 69]],
    [41, 48, [57, 60, 64, 67]], [41, 39, [51, 57, 62, 67]], [46, 41, [57, 62, 65, 72]], [46, 41, [55, 61, 65, 72]],
    [45, 40, [55, 60, 64, 71]], [38, 45, [54, 60, 63, 69]], [43, 38, [53, 58, 62, 69]], [36, 43, [58, 62, 65, 67]],
];
// 마디마다 [박, 음, 길이]
const TUNE = [
    [[.5, 69, .5], [1, 72, 1], [2, 76, 1.5]], [[0, 74, 1], [1.5, 72, .5], [2, 69, 2]],
    [[.5, 70, .5], [1, 74, 1], [2, 77, 1.5]], [[0, 76, 1], [1.5, 74, 1], [2.5, 70, 1.5]],
    [[.5, 72, .5], [1, 76, 1], [2, 79, 1], [3, 76, 1]], [[0, 75, 1], [1.5, 72, .5], [2, 69, 1.5]],
    [[.5, 70, 1], [1.5, 69, .5], [2, 67, 1.5]], [[2.5, 67, .5], [3, 69, .5], [3.5, 70, .5]],
    [[0, 72, 1.5], [2, 69, .5], [2.5, 72, .5], [3, 76, 1]], [[0, 75, 1.5], [2, 74, 1], [3, 72, 1]],
    [[0, 74, 2], [2.5, 72, .5], [3, 74, 1]], [[0, 73, 2], [2.5, 72, .5], [3, 70, 1]],
    [[0, 72, 1], [1.5, 67, .5], [2, 64, 1.5]], [[0, 66, 1], [1.5, 69, .5], [2, 72, 1], [3, 75, 1]],
    [[0, 74, 1.5], [2, 70, 1], [3, 69, 1]], [[0, 67, 3]],
];
/** 뒤쪽 여덟잇단을 살짝 늦춰 흔들리는 느낌을 냅니다. */
const time = (bar, beat) => (bar * 4 + Math.floor(beat) + (beat % 1 ? .64 : 0)) * BEAT;

function noise(ctx, seconds) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}

/** 한 바퀴를 미리 연주해 이음매 없이 도는 버퍼로 돌려줍니다. */
export async function compose() {
    const ctx = new OfflineAudioContext(2, Math.ceil((LENGTH + TAIL) * RATE), RATE);
    const out = ctx.createGain();
    out.gain.value = .5;
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 5200;
    out.connect(warm).connect(ctx.destination);

    // 작은 술집 같은 울림
    const room = ctx.createConvolver(), ir = ctx.createBuffer(2, RATE * 1.5, RATE);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.5; }
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = .22;
    room.connect(wet).connect(out);

    const voice = (t, len, level, attack, pan, send) => {
        const g = ctx.createGain(), p = ctx.createStereoPanner();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + attack);
        g.gain.exponentialRampToValueAtTime(level * .35, t + attack + len * .6);
        g.gain.exponentialRampToValueAtTime(.0001, t + len + .25);
        p.pan.value = pan;
        g.connect(p).connect(out);
        if (send) { const s = ctx.createGain(); s.gain.value = send; p.connect(s).connect(room); }
        return g;
    };
    const osc = (type, f, t, len, to) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.connect(to);
        o.start(t);
        o.stop(t + len + .3);
        return o;
    };
    // 전기 피아노: 사인파를 다른 사인파로 흔든 소리
    const keys = (t, midi, len, level, pan) => {
        const f = hz(midi), g = voice(t, len, level, .006, pan, .5), o = osc('sine', f, t, len, g);
        const m = ctx.createGain();
        m.gain.setValueAtTime(f * 1.3, t);
        m.gain.exponentialRampToValueAtTime(f * .12, t + .5);
        osc('sine', f * 2, t, len, m);
        m.connect(o.frequency);
    };
    const vibes = (t, midi, len, level) => {
        const f = hz(midi), g = voice(t, len + .5, level, .004, .22, .9);
        osc('sine', f, t, len + .5, g);
        osc('sine', f * 3.98, t, .16, voice(t, .1, level * .22, .002, .22, .3));
    };
    const bass = (t, midi, len, level) => {
        const g = voice(t, len, level, .012, 0, 0), lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 620;
        lp.connect(g);
        osc('triangle', hz(midi), t, len, lp);
        osc('sine', hz(midi), t, len, g);
    };
    const hiss = noise(ctx, 1);
    const brush = (t, len, level, freq, pan) => {
        const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter();
        s.buffer = hiss;
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = .7;
        s.connect(bp).connect(voice(t, len, level, .01, pan, .3));
        s.start(t, (t * 7.3) % .5, len + .25);
    };

    CHORDS.forEach(([root, fifth, chord], bar) => {
        const next = CHORDS[(bar + 1) % BARS][0];
        bass(time(bar, 0), root, BEAT * 1.6, .34);
        bass(time(bar, 2), fifth, BEAT * 1.2, .27);
        bass(time(bar, 3.5), next + (bar % 2 ? 1 : -1), BEAT * .3, .2);
        const hits = bar % 2 ? [[0, 1.2], [2.5, 1.2]] : [[0, 1.8], [1.5, .5], [3, .8]];
        hits.forEach(([b, len], k) => chord.forEach((n, i) => keys(time(bar, b) + i * .011, n, BEAT * len, k ? .052 : .07, -.3 + i * .12)));
        for (let b = 0; b < 4; b++) {
            brush(time(bar, b), .1, .05, 6400, .3);
            if (b % 2) { brush(time(bar, b), .2, .13, 2300, -.1); brush(time(bar, b + .5), .05, .035, 6800, .3); }
        }
        TUNE[bar].forEach(([b, n, len]) => vibes(time(bar, b), n, BEAT * len, .15));
    });

    const full = await ctx.startRendering();
    // 끝난 뒤 남는 울림을 앞머리에 더해 이어 붙입니다.
    const size = Math.round(LENGTH * RATE), loop = new AudioBuffer({ length: size, numberOfChannels: 2, sampleRate: RATE });
    for (let c = 0; c < 2; c++) {
        const a = full.getChannelData(c), b = loop.getChannelData(c);
        b.set(a.subarray(0, size));
        for (let i = size; i < a.length; i++) b[i - size] += a[i];
    }
    return loop;
}

let ready = null;

export class Music {
    constructor() {
        // 첫 화면을 보는 동안 미리 만들어 두고, 다시 열면 그대로 씁니다.
        ready ??= compose().catch(e => {
            console.warn('[연말결산] 배경음을 만들지 못했습니다', e);
            ready = null;
        });
        this.on = true;
        this.started = false;
        this.song = null;
        this.onHide = () => this.sync();
        document.addEventListener('visibilitychange', this.onHide);
    }

    /** 브라우저 규칙 때문에 반드시 누르는 동작 안에서 불러야 소리가 납니다. */
    start() {
        this.started = true;
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.hiss = noise(this.ctx, 1);
            this.band = this.ctx.createGain();
            this.band.gain.value = 0;
            this.band.connect(this.ctx.destination);
            ready?.then(buffer => {
                if (this.dead || !buffer) return;
                const s = this.ctx.createBufferSource();
                s.buffer = buffer;
                s.loop = true;
                s.connect(this.band);
                s.start();
            });
        }
        this.sync();
    }

    toggle() {
        this.on = !this.on;
        if (this.started) this.sync();
        return this.on;
    }

    /** 기기에 있는 파일을 그대로 틉니다. 어디에도 보내거나 저장하지 않습니다. */
    useFile(file) {
        this.dropSong();
        this.song = new Audio(URL.createObjectURL(file));
        this.song.loop = true;
        this.song.volume = .6;
        this.sync();
    }

    dropSong() {
        if (!this.song) return;
        this.song.pause();
        URL.revokeObjectURL(this.song.src);
        this.song = null;
    }

    sync() {
        if (!this.started || this.dead) return;
        const play = this.on && !document.hidden;
        if (play) this.ctx.resume().catch(() => {});
        else this.ctx.suspend().catch(() => {});
        this.band.gain.setTargetAtTime(play && !this.song ? .75 : 0, this.ctx.currentTime, .25);
        if (!this.song) return;
        if (!play) return this.song.pause();
        this.song.play().catch(e => {
            if (e.name === 'AbortError' || this.dead) return;
            // 못 트는 파일이면 기본 배경음으로 돌아갑니다.
            this.dropSong();
            this.sync();
        });
    }

    /** 새 잔을 따르는 소리 */
    pour() {
        if (!this.started || !this.on || this.dead) return;
        const { ctx } = this, t = ctx.currentTime;
        const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = this.hiss;
        bp.type = 'bandpass';
        bp.Q.value = 2.2;
        bp.frequency.setValueAtTime(480, t);
        bp.frequency.exponentialRampToValueAtTime(1700, t + .8);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(.07, t + .12);
        g.gain.linearRampToValueAtTime(0, t + .85);
        s.connect(bp).connect(g).connect(ctx.destination);
        s.start(t, 0, .9);
        for (let i = 0; i < 6; i++) {
            const a = t + .12 + i * .11 + Math.random() * .05, o = ctx.createOscillator(), v = ctx.createGain(), f = 420 + i * 90 + Math.random() * 160;
            o.frequency.setValueAtTime(f, a);
            o.frequency.exponentialRampToValueAtTime(f * 1.7, a + .06);
            v.gain.setValueAtTime(.03, a);
            v.gain.exponentialRampToValueAtTime(.0001, a + .08);
            o.connect(v).connect(ctx.destination);
            o.start(a);
            o.stop(a + .1);
        }
    }

    destroy() {
        this.dead = true;
        document.removeEventListener('visibilitychange', this.onHide);
        this.dropSong();
        this.ctx?.close().catch(() => {});
    }
}
