// 채팅 메시지를 받아 한 해 통계를 내는 부분. 브라우저나 실리태번에 의존하지 않습니다.

const JOSA = ['에게서', '에서는', '에서도', '이라는', '으로는', '한테는', '에게는', '에서', '에게', '한테', '으로', '까지', '부터', '처럼', '보다', '이랑', '이나', '이야', '라는', '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도', '로', '만', '랑', '야', '아'];
const STOP = new Set((
    '그리고 하지만 그런데 그래서 그러나 그러면 그럼 그냥 너무 정말 진짜 조금 다시 지금 이제 아직 계속 바로 같이 함께 모두 모든 어떤 이런 그런 저런 이렇게 그렇게 저렇게 어떻게 ' +
    '무슨 때문 때문에 정도 하나 자신 자기 우리 내가 나는 나를 나의 너는 네가 너를 너의 그가 그는 그를 그의 그녀 그녀가 그녀는 그녀를 그녀의 그것 이것 저것 여기 거기 저기 ' +
    '있는 없는 있던 하는 하던 했던 되는 같은 있어 없어 있지 없지 않아 않고 않은 않는 하고 해서 하면 하며 하게 하지 있을 없이 위해 대한 대해 통해 듯이 마치 ' +
    '한번 아니 아니야 그래 응응 오늘 잠시 이내 살짝 천천히 가장 매우 아주 많이 먼저 다른 뭐야 뭔가 보고 보며 듯한 채로 순간 사이 동안 이상 있게 되어 되고 싶어 있고 ' +
    'the and you your for that this with was are but not have has had his her hers she him they them their its it\'s from what when where who how why which would could should will just ' +
    'like into out over then than there here been being were did does don can can\'t don\'t i\'m i\'ll you\'re that\'s about all some any more very back down off one two get got let see ' +
    'know think really well yes yeah okay too also only still even after before while again because our ours mine myself yourself himself herself'
).split(' '));
const VERBISH = /(다|요|면서|는데|지만|어서|아서|으며|하며|하고|했고|이고|네요|니까|려고|도록|듯|게|던|며|[었았였했]네)$/;
const SHORT_OBJECT = /^(?!마을|가을|노을|겨를)[가-힣][을를]$/;
// 누구나 늘 쓰는 말이라 순위에 올라도 재미없는 명사들
const PLAIN = new Set((
    '사람 생각 시간 마음 모습 얼굴 느낌 이야기 얘기 소리 자리 이름 하루 내일 어제 오늘 처음 마지막 정도 이유 문제 방법 경우 상태 부분 누구 무엇 언제 어디 우리 당신 그녀 자신 ' +
    '여자 남자 아이 사이 동안 순간 다음 이번 저번 지금 아래 위로 옆에 앞에 뒤로 안에 밖에 하나 둘이 모두 전부 조금 약간 가지 종류 사실 정말 진짜 기분 행동 대답 질문 표정 시선 고개 머리 ' +
    '목소리 손가락 몸이 눈이 손이 말을 일이 때가 거기 저기 여기 그쪽 이쪽 저쪽 본인 상황 관계 세상 인간 존재 필요 의미 설명 내용 결과 시작 무슨 이거 그거 저거 이게 그게 저게 뭔가 아무 누가 그때 이때 ' +
    '너네 너희 저희 그대 제가 내게 네게 나한테 너한테 혼자 같이 서로 계속 다시 이제 먼저 나중 잠깐 잠시 요즘 매일 항상 가끔 자꾸 ' +
    'thing things time way something anything nothing someone everyone everything people person man woman face eyes eye hand hands head voice body moment look looks looking word words make makes made take takes want going come came went say says said tell told feel feels good right little never always maybe much many other another first last again around being through where there'
).split(' '));
const HANGUL = /^[가-힣]+$/;
const DAY = 86400000;

const MAX_TEXT = 60000;

/** open…close 구간을 앞에서부터 한 번만 훑어 지웁니다. 닫는 표시가 없으면 그대로 둡니다. */
function cut(text, open, close, toEnd = false) {
    const low = text.replace(/[A-Z]/g, c => c.toLowerCase());
    let out = '', at = 0;
    for (;;) {
        const a = low.indexOf(open, at);
        if (a < 0) break;
        const b = low.indexOf(close, a + open.length);
        if (b < 0) {
            if (toEnd) return out + text.slice(at, a);
            break;
        }
        out += text.slice(at, a) + ' ';
        at = b + close.length;
    }
    return out + text.slice(at);
}

/**
 * 코드 블록, 상태창, 태그, 생각 블록 등을 걷어내고 사람이 읽는 글만 남깁니다.
 * 남이 만든 카드나 채팅에 일부러 꼬아 놓은 글이 있어도 멈추지 않도록, 모든 처리가 글 길이에 비례해 끝납니다.
 */
export function cleanText(raw) {
    let t = String(raw ?? '').slice(0, MAX_TEXT);
    t = cut(t, '```', '```', true);
    for (const tag of ['thinking', 'think', 'style', 'script', 'details']) t = cut(t, `<${tag}`, `</${tag}>`);
    t = cut(t, '<!--', '-->');
    // '호감도: 50 | 장소: 주점' 같은 상태창 줄
    if (t.includes('|')) t = t.split('\n').filter(line => !line.includes('|')).join('\n');
    return t
        .replace(/!?\[([^[\]]{0,300})\]\([^()\s]{0,2000}\)/g, '$1')
        .replace(/<\/?[a-z][^<>]{0,2000}>/gi, ' ')
        .replace(/\{\{[^{}]{0,300}\}\}/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/[*_~`#|<>]+/g, '')
        .replace(/[’‘]/g, '\'')
        .trim();
}

function hash(str) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761);
        b = Math.imul(b ^ c, 1597334677);
    }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

// 대명사, 의존명사, 수량, 보조 표현. 이런 말이 양끝에 오면 뜻이 덜 찬 토막으로 봅니다.
const FILLER_KO = /^(?:(?:그|그녀|나|너|내|네|저|제|당신|자신|자기|우리|너희|이것|그것|저것|이|그곳|이곳|누구|무엇|모든|모두|어떤|무슨|이런|그런|저런|아무|사람|생각|순간|말|때|것|수|듯|채|번|한번|뿐|만큼|정도|동안|사이|하나|둘|지금|이제|다시|마치|그저|단지|아주|너무|매우|더|덜|잘|못|안|다|또|좀|한|두|세|몇|첫|그리고|하지만|그러나|그래서|그런데|그러자|이내|잠시|조금|천천히|살짝)(?:은|는|이|가|을|를|의|에|에게|에서|와|과|도|로|으로|만|처럼|보다|부터|까지|조차)?|(?:있|없|같|않|했|하|되|됐|였|이었)[가-힣]{0,3}|위해|위한|대한|대해|향해|통해|듯이|듯한|건|게|걸|거|겁니다|것이다|것입니다)$/;
const known = new Map();
/** 같은 낱말이 수없이 나오므로 한 번 본 판정은 기억해 둡니다. */
function filler(w) {
    let v = known.get(w);
    if (v === undefined) {
        v = w.length < 2 || STOP.has(w) || PLAIN.has(w) || FILLER_KO.test(w);
        if (known.size > 100000) known.clear();
        known.set(w, v);
    }
    return v;
}
/** 따옴표 안의 대사만 뽑습니다. */
const QUOTED = /["“「『]([^"“”「」『』\n]{2,60})["”」』]/g;
const tidy = t => t.replace(/[\s.…,!~\-–—]+$/u, m => /!/.test(m) ? '!' : /…|\.\./.test(m) ? '…' : '').replace(/^[\s.…,\-–—]+/u, '').replace(/\s+/g, ' ').trim();
const inc = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);
const words = text => (text.toLowerCase().match(/[\p{L}\p{M}]+(?:'[\p{L}]+)?/gu) || []).map(w => w.replace(/^([ㅋㅎㅠㅜㄷ])\1+$/, '$1$1$1'));

/** 몇 번 나왔는지와 함께, 몇 명의 캐릭터가 썼는지도 비트로 적어 둡니다. */
function mark(map, key, who) {
    let e = map.get(key);
    // 대부분은 한 번만 나오고 끝나므로, 처음엔 캐릭터 번호만 숫자로 둡니다.
    if (e === undefined) return void map.set(key, who);
    if (typeof e === 'number') {
        const first = e;
        map.set(key, e = { n: 1, w: [0, 0, 0, 0] });
        e.w[(first >> 5) & 3] |= 1 << (first & 31);
    }
    e.n++;
    e.w[(who >> 5) & 3] |= 1 << (who & 31);
}
const spread = e => e.w.reduce((sum, v) => { let c = 0; for (v >>>= 0; v; v &= v - 1) c++; return sum + c; }, 0);
function pruneMarks(map, limit) {
    for (let floor = 1; map.size > limit; floor++) for (const [k, e] of map) if (typeof e === 'number' || e.n <= floor) map.delete(k);
}

/** 드문 항목부터 버려서, 기록이 아주 많아도 메모리가 넘치지 않게 합니다. */
function prune(map, limit) {
    for (let floor = 1; map.size > limit; floor++) {
        for (const [k, v] of map) if (v <= floor) map.delete(k);
    }
}

export class YearStats {
    /**
     * @param {number} year
     * @param {(v: any) => Date|null} parseDate
     */
    constructor(year, parseDate) {
        this.year = year;
        this.parseDate = parseDate;
        this.seen = new Set();
        this.chars = new Map();
        this.months = Array(12).fill(0);
        this.hours = Array(24).fill(0);
        this.days = new Map();
        this.models = new Map();
        this.userWords = new Map();
        this.botWords = new Map();
        this.phrases = new Map();
        this.userLines = new Map();
        this.botLines = new Map();
        this.index = new Map();
        this.names = new Set();
        this.user = 0;
        this.bot = 0;
        this.userLetters = 0;
        this.botLetters = 0;
        this.rerolls = 0;
        this.genMs = 0;
        this.chats = 0;
        this.undated = 0;
        this.topReroll = null;
        this.first = null;
    }

    addName(name) {
        for (const w of words(String(name ?? ''))) if (w.length > 1) this.names.add(w);
    }

    /**
     * 채팅 파일 하나를 더합니다.
     * @param {object[]} chat 메시지 배열(첫 줄 헤더 포함 가능)
     * @param {{id: string, name: string, avatar: string, isGroup?: boolean}} owner
     */
    addChat(chat, owner) {
        if (!Array.isArray(chat)) return;
        let present = 0;
        let userSpoke = false;

        for (const m of chat) {
            if (!m || typeof m.mes !== 'string') continue;
            const isUser = !!m.is_user;
            if (isUser) userSpoke = true;
            // /hide로 숨긴 메시지도 is_system이 되므로, 진짜 시스템 메시지는 extra.type으로 거릅니다.
            if (m.extra?.type && m.extra.type !== 'assistant_message') continue;
            if (m.is_system && m.name === 'SillyTavern System') continue;
            // 카드에 적힌 첫 인사말은 생성된 글이 아니므로 제외합니다.
            if (!isUser && !userSpoke && !m.gen_started) continue;

            const date = this.parseDate(m.send_date);
            if (!date || isNaN(date)) { this.undated++; continue; }
            if (date.getFullYear() !== this.year) continue;

            present++;
            // 분기·체크포인트는 앞부분이 복사되므로 같은 메시지는 한 번만 셉니다.
            const key = hash(`${owner.id}|${m.send_date}|${isUser}|${m.mes}`);
            if (this.seen.has(key)) continue;
            this.seen.add(key);

            this.#addMessage(m, isUser, date, owner);
        }

        if (present) this.chats++;
    }

    #addMessage(m, isUser, date, owner) {
        const text = cleanText(m.mes);
        const letters = text.replace(/\s/g, '').length;
        this.months[date.getMonth()]++;
        this.hours[date.getHours()]++;
        inc(this.days, Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);

        // 그룹에서는 실제로 말한 캐릭터에게만 메시지를 달아 줍니다.
        let who = owner;
        if (owner.isGroup) {
            who = isUser ? null : { id: m.original_avatar || m.name, name: m.name, avatar: m.original_avatar || '' };
        }
        if (who) {
            const c = this.chars.get(who.id) || { id: who.id, name: who.name, avatar: who.avatar, count: 0, rerolls: 0 };
            c.count++;
            this.chars.set(who.id, c);
        }

        if (isUser) {
            this.user++;
            this.userLetters += letters;
            this.addName(m.name);
            for (const w of words(text)) if (w.length > 1 && w.length < 16) inc(this.userWords, w);
            if (this.userWords.size > 200000) prune(this.userWords, 100000);
            this.#addLines(this.userLines, text, owner.id, true);
            if (text && (!this.first || date < this.first.date)) this.first = { date, text, name: owner.name };
            return;
        }

        this.bot++;
        this.botLetters += letters;
        const rerolls = Array.isArray(m.swipes) ? Math.max(0, m.swipes.length - 1) : 0;
        this.rerolls += rerolls;
        if (who) this.chars.get(who.id).rerolls += rerolls;
        if (rerolls && (!this.topReroll || rerolls > this.topReroll.count)) {
            this.topReroll = { count: rerolls, name: who?.name || m.name, date };
        }
        if (m.extra?.model) inc(this.models, String(m.extra.model));
        const ms = Date.parse(m.gen_finished) - Date.parse(m.gen_started);
        if (ms > 0 && ms < 3600000) this.genMs += ms;
        const id = who?.id ?? owner.id;
        for (const w of words(text)) if (w.length > 1 && w.length < 16) inc(this.botWords, w);
        if (this.botWords.size > 300000) prune(this.botWords, 150000);
        this.#addPhrases(text, id);
        this.#addLines(this.botLines, text, id, false);
    }

    #who(id) {
        if (!this.index.has(id)) this.index.set(id, this.index.size % 128);
        return this.index.get(id);
    }

    /** 대사 한 줄을 통째로 셉니다. 따옴표 없이 쓰는 사람도 있어, 내 글은 짧은 문장도 대사로 봅니다. */
    #addLines(map, text, id, loose) {
        const found = new Set();
        let quoted = false;
        for (const [, line] of text.matchAll(QUOTED)) { quoted = true; found.add(tidy(line)); }
        if (loose && !quoted) for (const line of text.split(/\n|(?<=[.!?…])\s+/)) if (line.length <= 40) found.add(tidy(line));
        for (const line of found) if ((line.match(/\p{L}/gu) || []).length >= 2) mark(map, line, this.#who(id));
        if (map.size > 150000) pruneMarks(map, 75000);
    }

    /** 양끝이 뜻 있는 말인 두세 어절~네 어절 표현만 모읍니다. */
    #addPhrases(text, id) {
        const found = new Set();
        for (const part of text.toLowerCase().split(/[.,!?…;:"“”「」『』()[\]\n—–-]+/)) {
            const w = part.split(/\s+/).filter(x => /\p{L}/u.test(x));
            const empty = w.map(filler);
            for (let i = 0; i + 1 < w.length; i++) {
                if (empty[i]) continue;
                for (let n = /[가-힣]/.test(w[i]) ? 2 : 3; n <= 4 && i + n <= w.length; n++) {
                    if (!empty[i + n - 1]) found.add(w.slice(i, i + n).join(' '));
                }
            }
        }
        const who = this.#who(id);
        for (const p of found) mark(this.phrases, p, who);
        if (this.phrases.size > 400000) pruneMarks(this.phrases, 200000);
    }

    #hasName(token) {
        for (const n of this.names) if (token === n || (n.length > 1 && token.startsWith(n))) return true;
        return false;
    }

    /**
     * 많이 쓴 순서가 아니라, 봇에 비해 내가 유독 많이 쓴 순서로 고릅니다.
     * 조사가 두 가지 이상 붙어 나온 말만 어간으로 합치므로 대부분 명사가 남습니다.
     */
    #topWords(limit) {
        const split = w => {
            if (!HANGUL.test(w)) return null;
            const j = JOSA.find(x => w.endsWith(x) && w.length - x.length >= 2);
            return j ? w.slice(0, -j.length) : null;
        };
        const forms = new Map();
        for (const w of new Set([...this.userWords.keys(), ...this.botWords.keys()])) {
            const t = split(w);
            if (t) inc(forms, t);
        }
        const base = w => { const t = split(w); return t && forms.get(t) + (this.userWords.has(t) || this.botWords.has(t) ? 1 : 0) >= 2 ? t : w; };
        const mine = new Map(), bots = new Map();
        let nm = 1, nb = 1;
        for (const [w, n] of this.userWords) { inc(mine, base(w), n); nm += n; }
        for (const [w, n] of this.botWords) { inc(bots, base(w), n); nb += n; }
        const ok = w => !STOP.has(w) && !PLAIN.has(w) && !FILLER_KO.test(w) && !this.#hasName(w) &&
            (HANGUL.test(w) ? w === '바다' || (!VERBISH.test(w) && !SHORT_OBJECT.test(w)) : w.length > 2 && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(w));
        const ranked = [...mine].filter(([w, n]) => n >= 3 && ok(w)).map(([text, count]) => {
            const times = (count / nm) / (((bots.get(text) || 0) + 1) / nb);
            const noun = !HANGUL.test(text) || (forms.get(text) || 0) >= 2;
            return { text, count, noun, score: count ** .6 * Math.log(1 + times) };
        }).sort((a, b) => b.score - a.score);
        const nouns = ranked.filter(x => x.noun);
        return (nouns.length >= 3 ? nouns : ranked).slice(0, limit).map(({ text, count }) => ({ text, count }));
    }

    /** 여러 캐릭터가 돌려쓴 표현일수록 앞에 둡니다. 한 카드에만 나오는 고정 문구는 밀려납니다. */
    #topPhrases(limit) {
        const many = this.chars.size >= 4;
        const pick = min => [...this.phrases].filter(([, e]) => e.n >= 4 && spread(e) >= min);
        let all = many ? pick(3) : [];
        if (all.length < limit) all = pick(1);
        all = all.map(([text, e]) => ({ text, count: e.n, by: spread(e), n: text.split(' ').length }))
            .map(x => ({ ...x, score: x.count ** .6 * x.by ** .8 * [1, 1, 1, 1.5, 1.8][x.n] }))
            .sort((a, b) => b.score - a.score).slice(0, 1500)
            .filter(x => !x.text.split(' ').some(w => this.#hasName(w)));
        const out = [];
        for (const x of all) {
            const parts = x.text.split(' ');
            if (out.some(o => o.text.split(' ').filter(w => parts.includes(w)).length >= 1)) continue;
            out.push({ text: x.text, count: x.count, by: x.by });
            if (out.length === limit) break;
        }
        return out;
    }

    /** 가장 자주 되풀이한 대사. 한 낱말뿐인 흔한 대꾸보다 성격이 드러나는 말을 앞세웁니다. */
    #topLine(map) {
        const dull = /^(네|응|어|음|아|그래|아니|아니요|아니야|예|왜|뭐|yes|no|ok|okay|yeah|hm+|oh)[?!…]?$/i;
        let best = null;
        for (const [text, e] of map) {
            if (!(e.n >= 3) || dull.test(text) || this.#hasName(text.toLowerCase().replace(/[^\p{L}]/gu, ''))) continue;
            const letters = text.replace(/\s/g, '').length;
            const score = e.n ** .7 * spread(e) ** .4 * Math.min(letters, 14) ** .7;
            if (!best || score > best.score) best = { text, count: e.n, by: spread(e), score };
        }
        return best && { text: best.text, count: best.count, by: best.by };
    }

    /** 1월 1일부터 12월 31일까지 하루 메시지 수(영수증 바코드용) */
    #daily() {
        const from = Date.UTC(this.year, 0, 1) / DAY, to = Date.UTC(this.year + 1, 0, 1) / DAY;
        return Array.from({ length: to - from }, (_, i) => this.days.get(from + i) || 0);
    }

    result() {
        const days = [...this.days.keys()].sort((a, b) => a - b);
        let streak = 0, streakEnd = null, run = 0;
        days.forEach((d, i) => {
            run = i && days[i - 1] === d - 1 ? run + 1 : 1;
            if (run > streak) { streak = run; streakEnd = d; }
        });
        const busiest = [...this.days].sort((a, b) => b[1] - a[1])[0];
        const toDate = d => { const u = new Date(d * DAY); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };
        const characters = [...this.chars.values()].sort((a, b) => b.count - a.count);
        return {
            year: this.year,
            total: this.user + this.bot,
            user: this.user,
            bot: this.bot,
            letters: this.userLetters + this.botLetters,
            chats: this.chats,
            characters,
            daily: this.#daily(),
            months: this.months,
            hours: this.hours,
            activeDays: days.length,
            streak: streak ? { days: streak, from: toDate(streakEnd - streak + 1), to: toDate(streakEnd) } : null,
            busiest: busiest ? { date: toDate(busiest[0]), count: busiest[1] } : null,
            rerolls: this.rerolls,
            topReroll: this.topReroll,
            genMs: this.genMs,
            models: [...this.models].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
            words: this.#topWords(8),
            userLine: this.#topLine(this.userLines),
            botLine: this.#topLine(this.botLines),
            phrases: this.#topPhrases(4),
            first: this.first,
            undated: this.undated,
        };
    }
}
