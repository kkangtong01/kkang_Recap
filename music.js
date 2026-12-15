// 배경음(music.mp3)과 술 따르는 소리

// 파일 앞뒤에 이어지는 구간이 조금씩 더 들어 있어, 이 길이만큼만 돌면 이음매가 들리지 않습니다.
const LOOP_FROM = .25, LOOP_LENGTH = 64;

function noise(ctx, seconds) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}

let ready = null;

export class Music {
    constructor() {
        // 첫 화면을 보는 동안 미리 받아 두고, 다시 열면 그대로 씁니다.
        ready ??= fetch(new URL('./music.mp3', import.meta.url))
            .then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))
            .catch(e => {
                console.warn('[Kkang Recap] 배경음을 불러오지 못했습니다', e);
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
            ready?.then(async data => {
                if (this.dead || !data) return;
                const buffer = await this.ctx.decodeAudioData(data.slice(0));
                if (this.dead) return;
                const s = this.ctx.createBufferSource();
                s.buffer = buffer;
                s.loop = true;
                s.loopStart = LOOP_FROM;
                s.loopEnd = LOOP_FROM + LOOP_LENGTH;
                s.connect(this.band);
                s.start(0, LOOP_FROM);
            }).catch(e => console.warn('[Kkang Recap] 배경음을 틀지 못했습니다', e));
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
