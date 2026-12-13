/* محرك البلوت (قواعد البلوت السعودي) — لعبة «بلوت فزعة».
   المقاعد: 0 أنت (تحت)، 1 يمينك، 2 شريكك (فوق)، 3 يسارك. اللعب يمشي لليمين: 0 ← 1 ← 2 ← 3.
   الفريق 0 = المقاعد 0 و2 («لنا»)، الفريق 1 = المقاعد 1 و3 («لهم»). */
(function (root) {
  "use strict";
  const SUITS = ["S", "H", "D", "C"];
  const SEQ = ["7", "8", "9", "10", "J", "Q", "K", "A"];                     // ترتيب المشاريع (سرا، خمسين، مية)
  const ORD_SUN = { A: 7, "10": 6, K: 5, Q: 4, J: 3, "9": 2, "8": 1, "7": 0 };
  const ORD_TR = { J: 7, "9": 6, A: 5, "10": 4, K: 3, Q: 2, "8": 1, "7": 0 };
  const PTS_SUN = { A: 11, "10": 10, K: 4, Q: 3, J: 2, "9": 0, "8": 0, "7": 0 };
  const PTS_TR = { J: 20, "9": 14, A: 11, "10": 10, K: 4, Q: 3, "8": 0, "7": 0 };
  // قيمة المشاريع بالنقاط: صن / حكم
  const PROJ = { sira: [4, 2], fifty: [10, 5], hundred: [20, 10], four: [40, 0] };
  const PROJ_RANK = { sira: 1, fifty: 2, hundred: 3, four: 4 };
  const team = s => s % 2;
  const next = s => (s + 1) % 4;
  const C = (s, r) => ({ s, r, id: r + s });

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function deck() { const d = []; for (const s of SUITS) for (const r of SEQ) d.push(C(s, r)); return shuffle(d); }
  const isTrump = (c, R) => R.mode === "hokm" && c.s === R.trump;
  const ord = (c, R) => (isTrump(c, R) ? ORD_TR : ORD_SUN)[c.r];
  const pts = (c, R) => (isTrump(c, R) ? PTS_TR : PTS_SUN)[c.r];

  function newGame() { return { scores: [0, 0], target: 152, dealer: Math.floor(Math.random() * 4), R: null, over: null, rounds: [] }; }

  function newRound(g) {
    g.dealer = next(g.dealer);
    const d = deck(), hands = [[], [], [], []];
    for (let k = 0; k < 5; k++) for (let i = 1; i <= 4; i++) hands[(g.dealer + i) % 4].push(d.pop());
    const face = d.pop();
    g.R = { phase: "bid", hands, face, rest: d, bidRound: 1, turn: next(g.dealer), first: next(g.dealer), asked: 0,
            bids: [], hokmBy: null, mode: null, trump: null, buyer: null, declarer: null, doubled: false,
            trick: [], tricks: [], won: [[], []], lastWin: null, leader: next(g.dealer),
            proj: [[], [], [], []], declared: [false, false, false, false], baloot: null, played: [] };
    return g.R;
  }

  // ---------- الشراء ----------
  function bidOptions(g, s) {
    const R = g.R; if (R.phase !== "bid" || R.turn !== s) return [];
    if (R.phase === "bid" && R.bidRound === 1) {
      const pos = (s - g.dealer + 4) % 4;                // 1 أول واحد … 0 الموزع (الرابع)
      if (R.hokmBy != null) return ["sun", "pass"];       // بعد الحكم: الصن يقلب عليه
      const o = ["hokm", "sun"]; if (pos === 3 || pos === 0) o.push("ashkal"); o.push("pass"); return o;
    }
    if (R.bidRound === 2) { if (R.hokmBy != null) return ["sun", "pass"]; return ["hokm2", "sun", "pass"]; }
    return [];
  }

  function bid(g, s, b, suit) {
    const R = g.R; const ok = bidOptions(g, s); if (!ok.includes(b)) throw new Error("bad bid");
    R.bids.push({ s, b, suit: b === "hokm2" ? suit : b === "hokm" ? R.face.s : null, round: R.bidRound });
    if (b === "sun" || b === "ashkal") { R.mode = "sun"; R.trump = null; R.declarer = s; R.buyer = b === "ashkal" ? (s + 2) % 4 : s; return finishBid(g); }
    if (b === "hokm" || b === "hokm2") {
      if (b === "hokm2" && (!SUITS.includes(suit) || suit === R.face.s)) throw new Error("bad suit");
      R.mode = "hokm"; R.trump = b === "hokm" ? R.face.s : suit; R.hokmBy = s; R.declarer = s; R.buyer = s;
    }
    R.asked++;
    // انتهت اللفة؟
    const firstOfRound = R.first;
    R.turn = next(s);
    if (R.hokmBy != null) {
      // بعد الحكم يكمّل الباقين للصن، ويوقف لما يرجع الدور للي حكم
      if (R.turn === R.hokmBy) return finishBid(g);
      return null;
    }
    if (R.turn === firstOfRound) {          // كلهم قالوا بس
      if (R.bidRound === 1) { R.bidRound = 2; return null; }
      R.phase = "redeal"; return "redeal";
    }
    return null;
  }

  // توزيع الباقي: المشتري ياخذ الورقة المكشوفة + 2، والباقين 3 3
  function dealRest(g) {
    const R = g.R;
    R.hands[R.buyer].push(R.face);
    for (let i = 1; i <= 4; i++) { const s = (g.dealer + i) % 4; const n = s === R.buyer ? 2 : 3; for (let k = 0; k < n; k++) R.hands[s].push(R.rest.pop()); }
    for (let s = 0; s < 4; s++) R.proj[s] = findProjects(R.hands[s], R);
    R.phase = "play"; R.turn = R.leader; R.dealt = true;
  }
  // الدبل (قوانين كملنا): في الحكم من البداية، وفي الصن بس لو المشتري وصل 100 والخصم تحت 100.
  // يكون قبل توزيع الورق الباقي (حامد 13 ديسمبر). دبل ×2 ← ثري ×3 (المشتري) ← فور ×4 (المدبّل) ← قهوة (اللي يربح ياخذ اللعبة كلها).
  const DBL = ["double", "three", "four", "gahwa"];
  function canDouble(g) { const R = g.R, bt = team(R.buyer); return R.mode === "hokm" || (g.scores[bt] > 100 && g.scores[1 - bt] <= 100); }   // الصن: المشتري فوق 100 والمدبّل 100 أو أقل
  function finishBid(g) {
    const R = g.R; R.dbl = 0; R.doubled = false;
    if (canDouble(g)) { R.phase = "double"; R.turn = next(R.buyer); R.dblAsked = 0; return "double"; }
    dealRest(g); return "play";
  }
  function doubleOptions(g, s) { const R = g.R; return R.phase === "double" && R.turn === s ? [DBL[R.dbl], "pass"] : []; }
  // مقفل (حامد): ما أحد يبدأ بالحكم، يدق فيه بس (إلا لو كل ورقه حكم). المدبّل يختار في الدبل والفور، والثري والقهوة مفتوحة.
  function double(g, s, yes, closed) {
    const R = g.R; if (!doubleOptions(g, s).length) throw new Error("bad double");
    if (R.dbl === 0) {                                   // الخصمين: واحد بعد الثاني
      if (yes) { R.dbl = 1; R.doubled = true; R.doubler = s; R.closed = R.mode === "hokm" && !!closed; R.turn = R.buyer; return null; }
      R.dblAsked++; if (R.dblAsked >= 2) { dealRest(g); return "play"; }
      R.turn = (s + 2) % 4; return null;
    }
    if (!yes) { dealRest(g); return "play"; }
    R.dbl++; R.closed = R.dbl === 3 && R.mode === "hokm" && !!closed;
    if (R.dbl >= 4) { dealRest(g); return "play"; }
    R.turn = R.dbl % 2 === 0 ? R.doubler : R.buyer; return null;   // ثري للمشتري، فور للمدبّل، قهوة للمشتري
  }

  // ---------- المشاريع ----------
  function findProjects(hand, R) {
    const out = [], used = new Set();
    // أربع من نفس الرقم
    for (const r of ["A", "10", "K", "Q", "J"]) {
      const cs = hand.filter(c => c.r === r);
      if (cs.length === 4) {
        if (r === "A") { if (R.mode === "sun") out.push({ t: "four", top: 9, cards: cs.map(c => c.id) }); else out.push({ t: "hundred", top: 8, cards: cs.map(c => c.id) }); }
        else out.push({ t: "hundred", top: SEQ.indexOf(r), cards: cs.map(c => c.id) });
        cs.forEach(c => used.add(c.id));
      }
    }
    // متتاليات
    for (const s of SUITS) {
      const idx = hand.filter(c => c.s === s && !used.has(c.id)).map(c => SEQ.indexOf(c.r)).sort((a, b) => a - b);
      let i = 0;
      while (i < idx.length) {
        let j = i; while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
        const n = j - i + 1;
        if (n >= 3) out.push({ t: n >= 5 ? "hundred" : n === 4 ? "fifty" : "sira", top: idx[j], suit: s, cards: idx.slice(i, j + 1).map(k => SEQ[k] + s) });
        i = j + 1;
      }
    }
    if (R.mode === "hokm") return out.filter(p => p.t !== "four");
    return out;
  }
  const projVal = (p, R) => PROJ[p.t][R.mode === "sun" ? 0 : 1];
  function declare(g, s) { const R = g.R; if (R.phase === "play" && R.tricks.length === 0 && R.proj[s].length) R.declared[s] = true; }

  // أي فريق ياخذ مشاريعه: صاحب أعلى مشروع، ولو تعادلوا الأقرب لأول لاعب
  function projectWinner(R) {
    let best = null;
    for (let k = 0; k < 4; k++) {
      const s = (R.leader + k) % 4;
      if (!R.declared[s]) continue;
      for (const p of R.proj[s]) {
        const key = [PROJ_RANK[p.t], p.t === "hundred" && R.mode === "sun" && p.suit ? 20 + p.top : p.top];
        if (!best || key[0] > best.key[0] || (key[0] === best.key[0] && key[1] > best.key[1])) best = { s, key };
      }
    }
    return best ? team(best.s) : null;
  }

  // ---------- اللعب ----------
  function winnerOf(trick, R) {
    const led = trick[0].c.s; let w = trick[0];
    for (const x of trick.slice(1)) {
      const a = x.c, b = w.c;
      if (isTrump(a, R) && !isTrump(b, R)) w = x;
      else if (a.s === b.s && ord(a, R) > ord(b, R)) w = x;
      else if (!isTrump(a, R) && !isTrump(b, R) && a.s === led && b.s !== led) w = x;
    }
    return w;
  }

  function legal(g, s) {
    const R = g.R; if (R.phase !== "play" || R.turn !== s) return [];
    const h = R.hands[s];
    if (!R.trick.length) { if (R.closed && R.mode === "hokm") { const nt = h.filter(c => c.s !== R.trump); if (nt.length) return nt; } return h.slice(); }
    const led = R.trick[0].c.s, follow = h.filter(c => c.s === led);
    const w = winnerOf(R.trick, R);
    if (follow.length) {
      if (R.mode === "hokm" && led === R.trump) {           // الحكم: لازم تكبّر لو تقدر
        const hi = follow.filter(c => ord(c, R) > ord(w.c, R));
        return hi.length ? hi : follow;
      }
      return follow;
    }
    if (R.mode !== "hokm") return h.slice();
    if (team(w.s) === team(s)) return h.slice();              // خويك ماكل: ما يلزمك تدق
    const tr = h.filter(c => c.s === R.trump);
    if (!tr.length) return h.slice();
    if (isTrump(w.c, R)) { const hi = tr.filter(c => ord(c, R) > ord(w.c, R)); return hi.length ? hi : h.slice(); }
    return tr;
  }

  function play(g, s, id) {
    const R = g.R; const L = legal(g, s); const c = L.find(x => x.id === id); if (!c) throw new Error("illegal");
    if (R.tricks.length === 0 && s !== 0 && !R.declared[s] && R.proj[s].length) R.declared[s] = true;   // الكمبيوتر يعلن لحاله
    R.hands[s] = R.hands[s].filter(x => x.id !== id);
    R.trick.push({ s, c }); R.played.push(c.id);
    // البلوت: الشايب والبنت من الحكم عند نفس اللاعب
    if (R.mode === "hokm" && c.s === R.trump && (c.r === "K" || c.r === "Q") && R.baloot == null) {
      const other = c.r === "K" ? "Q" : "K";
      if (R.played.includes(other + c.s) && R.balootHalf === s) R.baloot = s;
      else if (R.hands[s].some(x => x.id === other + c.s)) R.balootHalf = s;
    }
    if (R.trick.length < 4) { R.turn = next(s); return { done: false }; }
    const w = winnerOf(R.trick, R);
    R.tricks.push({ cards: R.trick.slice(), w: w.s });
    R.won[team(w.s)].push(...R.trick.map(x => x.c));
    R.trick = []; R.leader = w.s; R.turn = w.s; R.lastWin = w.s;
    if (R.tricks.length === 8) { const res = score(g); return { done: true, trick: w.s, round: res }; }
    return { done: true, trick: w.s };
  }

  // «أكة» (حامد): في الحكم تبدأ بأكبر ورقة باقية في نوع غير الحكم وهي مو الإكة نفسها (يعني الإكة طلعت)، وتعلن إنها تاكل
  function canAkka(g, s, id) {
    const R = g.R; if (R.mode !== "hokm" || R.phase !== "play" || R.turn !== s || R.trick.length) return false;
    const c = R.hands[s].find(x => x.id === id); if (!c || c.s === R.trump || c.r === "A") return false;
    const seen = new Set(R.played.concat(R.hands[s].map(x => x.id)));
    return !SEQ.some(r => !seen.has(r + c.s) && ORD_SUN[r] > ORD_SUN[c.r]);
  }
  // «سوا»: كل ورقة عندك أعلى ورقة باقية من نوعها، وفي الحكم الخصوم ما عندهم حكم (أو كل أوراقك حكم)
  function canClaim(g, s) {
    const R = g.R; if (R.phase !== "play" || R.turn !== s || R.trick.length || !R.hands[s].length) return false;
    const mine = R.hands[s];
    const others = [0, 1, 2, 3].filter(x => x !== s).flatMap(x => R.hands[x]);
    const opp = [0, 1, 2, 3].filter(x => team(x) !== team(s)).flatMap(x => R.hands[x]);
    for (const c of mine) if (others.some(o => o.s === c.s && ord(o, R) > ord(c, R))) return false;
    if (R.mode === "hokm" && !mine.every(c => c.s === R.trump) && opp.some(c => c.s === R.trump)) return false;
    return true;
  }
  function claim(g, s) {
    const R = g.R; if (!canClaim(g, s)) return null;
    const rest = [0, 1, 2, 3].flatMap(x => R.hands[x]);
    while (R.tricks.length < 8) R.tricks.push({ cards: [], w: s });
    R.won[team(s)].push(...rest); R.hands = [[], [], [], []]; R.lastWin = s; R.claimed = s;
    return score(g);
  }

  // تحويل الأبناط (كملنا): الصن نقرّب لأقرب عشرة ونضرب في 2 ونقسم على 10 (إلا لو آخره 5 نضاعف ونقسم بدون تقريب).
  // الحكم نقسم على 10 ونقرّب، والنص ينزل (3.5 = 3).
  const sunPts = r => (r % 10 === 5 ? r * 2 / 10 : Math.round(r / 10) * 2);
  function calc(R) {
    const bt = team(R.buyer), dt = 1 - bt, sun = R.mode === "sun";
    const eat = [0, 1].map(t => R.won[t].reduce((a, c) => a + pts(c, R), 0));
    const ground = [0, 0]; ground[team(R.lastWin)] = 10;
    const raw = [eat[0] + ground[0], eat[1] + ground[1]];
    const total = sun ? 26 : 16;
    let p;
    const kaboot = R.tricks.every(t => team(t.w) === team(R.tricks[0].w)) ? team(R.tricks[0].w) : null;
    if (kaboot != null) { p = [0, 0]; p[kaboot] = sun ? 44 : 25; }
    else if (sun) { const a = sunPts(raw[0]); p = [a, total - a]; }
    else { const a = Math.floor((raw[0] + 4) / 10); p = [a, total - a]; }
    const pw = projectWinner(R), projPts = [0, 0], projRaw = [0, 0];
    if (pw != null) for (let s = 0; s < 4; s++) if (team(s) === pw && R.declared[s]) for (const x of R.proj[s]) { projPts[pw] += projVal(x, R); projRaw[pw] += projVal(x, R) * (sun ? 5 : 10); }
    const bal = [0, 0]; if (R.baloot != null) bal[team(R.baloot)] = 2;
    const tot = [p[0] + projPts[0], p[1] + projPts[1]];
    let fin, result, gahwa = null;
    // المشتري ياخذ نقاطه لو جاب النص أو أكثر (13 في الصن، 8 في الحكم)، والتعادل في الدبل خسارة للمدبّل
    const buyerOk = tot[bt] >= tot[dt];
    if (R.dbl >= 1) {
      const winT = buyerOk ? bt : dt; fin = [0, 0]; result = winT === bt ? "win" : "lose";
      if (R.dbl >= 4) gahwa = winT; else fin[winT] = (total + projPts[0] + projPts[1]) * (R.dbl + 1);
    } else if (buyerOk) { fin = tot.slice(); result = "win"; }
    else { fin = [0, 0]; fin[dt] = total + projPts[0] + projPts[1]; result = "lose"; if (kaboot === dt) fin[dt] = (sun ? 44 : 25) + projPts[0] + projPts[1]; }
    fin[0] += bal[0]; fin[1] += bal[1];
    return { mode: R.mode, trump: R.trump, buyer: R.buyer, doubled: R.dbl >= 1, dbl: R.dbl || 0, gahwa, result, eat, ground, proj: projRaw, raw: [raw[0] + projRaw[0], raw[1] + projRaw[1]], pts: fin, kaboot, baloot: R.baloot };
  }
  function score(g) {
    const R = g.R, res = calc(R), fin = res.pts;
    g.scores[0] += fin[0]; g.scores[1] += fin[1];
    if (res.gahwa != null) { g.scores[res.gahwa] = Math.max(g.scores[res.gahwa], g.target); g.over = res.gahwa; }
    g.rounds.push(res); R.phase = "done"; R.res = res;
    if (g.over == null && (g.scores[0] >= g.target || g.scores[1] >= g.target)) g.over = g.scores[0] === g.scores[1] ? team(R.buyer) : (g.scores[0] > g.scores[1] ? 0 : 1);
    return res;
  }

  // ---------- الكمبيوتر ----------
  function trumpStrength(cards, suit) {
    let v = 0, n = 0;
    for (const c of cards) {
      if (c.s === suit) { n++; v += { J: 3, "9": 2.5, A: 1.6, "10": 1.2, K: .7, Q: .6, "8": .4, "7": .4 }[c.r]; }
      else if (c.r === "A") v += 1.1; else if (c.r === "10") v += .3;
    }
    return n >= 3 ? v : v - 2;
  }
  function sunStrength(cards) {
    let v = 0;
    for (const c of cards) { if (c.r === "A") v += 2; else if (c.r === "10") v += cards.some(x => x.s === c.s && x.r === "A") ? 1.3 : .5; else if (c.r === "K") v += .4; }
    return v;
  }
  function aiBid(g, s) {
    const R = g.R, h = R.hands[s], opts = bidOptions(g, s);
    const withFace = h.concat([R.face]);
    const sunV = sunStrength(withFace);
    if (opts.includes("sun") && sunV >= 5.4) return { b: "sun" };
    if (opts.includes("hokm") && trumpStrength(withFace, R.face.s) >= 4.8) return { b: "hokm" };
    if (opts.includes("hokm2")) {
      let best = null;
      for (const su of SUITS) if (su !== R.face.s) { const v = trumpStrength(h, su); if (v >= 4.6 && (!best || v > best.v)) best = { su, v }; }
      if (best) return { b: "hokm2", suit: best.su };
    }
    return { b: "pass" };
  }
  function aiDouble(g, s) { const R = g.R; return trumpStrength(R.hands[s], R.trump) >= 5.2; }

  function remainingHigher(c, R, s) {   // هل فيه ورقة أعلى منها باقية عند غيره؟
    const seen = new Set(R.played.concat(R.hands[s].map(x => x.id)));
    for (const r of SEQ) { const id = r + c.s; if (!seen.has(id) && (ord(C(c.s, r), R) > ord(c, R))) return true; }
    return false;
  }
  function aiPlay(g, s) {
    const R = g.R, L = legal(g, s), byOrd = (a, b) => ord(a, R) - ord(b, R);
    const low = arr => arr.slice().sort((a, b) => (pts(a, R) - pts(b, R)) || byOrd(a, b))[0];
    if (L.length === 1) return L[0];
    if (!R.trick.length) {
      const buyerSide = team(s) === team(R.buyer);
      if (R.mode === "hokm" && buyerSide) {
        const tr = L.filter(c => c.s === R.trump).sort(byOrd).reverse();
        const oppHaveTrump = [0, 1, 2, 3].some(x => team(x) !== team(s) && R.hands[x].some(c => c.s === R.trump));
        if (tr.length && oppHaveTrump && !remainingHigher(tr[0], R, s)) return tr[0];
      }
      const boss = L.filter(c => !isTrump(c, R) && !remainingHigher(c, R, s)).sort((a, b) => pts(b, R) - pts(a, R));
      if (boss.length) return boss[0];
      const side = L.filter(c => !isTrump(c, R));
      return low(side.length ? side : L);
    }
    const w = winnerOf(R.trick, R), partnerWins = team(w.s) === team(s), last = R.trick.length === 3;
    const wins = L.filter(c => winnerOf(R.trick.concat([{ s, c }]), R).s === s).sort(byOrd);
    const trickPts = R.trick.reduce((a, x) => a + pts(x.c, R), 0);
    if (partnerWins) {
      const safe = last || !remainingHigher(w.c, R, s) || isTrump(w.c, R);
      const nonTr = L.filter(c => !isTrump(c, R));
      if (safe && nonTr.length) return nonTr.sort((a, b) => pts(b, R) - pts(a, R))[0];
      return low(L);
    }
    if (wins.length) {
      if (last) return wins[0];
      const bossWin = wins.filter(c => !remainingHigher(c, R, s));
      if (bossWin.length) return bossWin[0];
      if (trickPts >= 10) return wins[0];
    }
    return low(L);
  }

  // ---------- الكمبيوتر (نسخة 2): يلعب بالمعلومات المكشوفة بس، بدون ما يشوف أوراق غيره ----------
  function info(R, s) {
    const seen = new Set(R.played.concat(R.hands[s].map(x => x.id)));
    const unseen = []; for (const su of SUITS) for (const r of SEQ) if (!seen.has(r + su)) unseen.push(C(su, r));
    const voids = [{}, {}, {}, {}];
    const all = R.tricks.filter(t => t.cards.length).map(t => t.cards).concat(R.trick.length ? [R.trick] : []);
    for (const t of all) { const led = t[0].c.s; for (const x of t.slice(1)) if (x.c.s !== led) { voids[x.s][led] = 1; if (R.mode === "hokm" && x.c.s !== R.trump) { const pw = winnerOf(t.slice(0, t.indexOf(x)), R); if (team(pw.s) !== team(x.s) && !isTrump(pw.c, R)) voids[x.s][R.trump] = 1; } } }
    return { unseen, voids };
  }
  const higherLeft = (c, R, I) => I.unseen.some(u => u.s === c.s && ord(u, R) > ord(c, R));
  function aiPlay2(g, s) {
    const R = g.R, L = legal(g, s); if (L.length === 1) return L[0];
    const I = info(R, s), byOrd = (a, b) => ord(a, R) - ord(b, R), hokm = R.mode === "hokm";
    const opps = [0, 1, 2, 3].filter(x => team(x) !== team(s)), mate = (s + 2) % 4;
    const trLeft = hokm ? I.unseen.filter(u => u.s === R.trump).length : 0;
    const oppMayTrump = hokm && trLeft > 0 && opps.some(o => !I.voids[o][R.trump]);
    const boss = c => !higherLeft(c, R, I);
    const suitLen = su => R.hands[s].filter(c => c.s === su).length;
    // قيمة الورقة لو رميتها (الأقل أحسن للتصريف)
    const keep = c => pts(c, R) + (boss(c) ? 12 : 0) + (isTrump(c, R) ? 9 + ord(c, R) : 0) + (hokm && !isTrump(c, R) ? suitLen(c.s) * .6 : 0) + ord(c, R) * .1;
    const dump = arr => arr.slice().sort((a, b) => keep(a) - keep(b))[0];
    if (!R.trick.length) {
      const buyerSide = team(s) === team(R.buyer);
      const tr = L.filter(c => isTrump(c, R)).sort(byOrd).reverse();
      if (hokm && buyerSide && tr.length && oppMayTrump && boss(tr[0])) return tr[0];
      if (hokm && buyerSide && tr.length >= 3 && oppMayTrump && trLeft <= tr.length + 1) return tr[tr.length - 1];
      const side = L.filter(c => !isTrump(c, R));
      const ruffable = su => hokm && trLeft > 0 && opps.some(o => I.voids[o][su] && !I.voids[o][R.trump]);
      const bosses = side.filter(c => boss(c) && !ruffable(c.s)).sort((a, b) => pts(b, R) - pts(a, R));
      if (bosses.length) return bosses[0];
      // خويك فاضي من نوع وعنده حكم: اعطه يدق
      if (hokm && !I.voids[mate][R.trump] && trLeft > 0) { const f = side.filter(c => I.voids[mate][c.s] && !ruffable(c.s)); if (f.length) return dump(f); }
      // لا تبدأ بعشرة أو شايب لحاله
      const risky = c => (c.r === "10" || c.r === "K") && higherLeft(c, R, I);
      let pool = side.filter(c => !ruffable(c.s) && !risky(c)); if (!pool.length) pool = side.filter(c => !risky(c)); if (!pool.length) pool = side.length ? side : L;
      pool.sort((a, b) => (suitLen(b.s) - suitLen(a.s)) || (pts(a, R) - pts(b, R)) || byOrd(a, b));
      return pool[0];
    }
    const w = winnerOf(R.trick, R), partnerWins = team(w.s) === team(s), pos = R.trick.length, last = pos === 3;
    const cheap = (a, b) => (isTrump(a, R) - isTrump(b, R)) || (pts(a, R) - pts(b, R)) || byOrd(a, b);
    const wins = L.filter(c => winnerOf(R.trick.concat([{ s, c }]), R).s === s).sort(cheap);
    const trickPts = R.trick.reduce((a, x) => a + pts(x.c, R), 0);
    const led = R.trick[0].c.s;
    // الباقين بعدي من الخصوم: هل يقدرون يغلبون الورقة الفايزة؟
    const after = [1, 2, 3].slice(0, 3 - pos).map(k => (s + k) % 4).filter(x => team(x) !== team(s));
    const canBeat = c => after.some(o => {
      if (isTrump(c, R)) return !I.voids[o][R.trump] && I.unseen.some(u => isTrump(u, R) && ord(u, R) > ord(c, R));
      if (!I.voids[o][led]) return I.unseen.some(u => u.s === c.s && ord(u, R) > ord(c, R));
      return hokm && !I.voids[o][R.trump] && trLeft > 0;
    });
    if (partnerWins) {
      const safe = last || !canBeat(w.c);
      const feed = L.filter(c => !isTrump(c, R) && !(boss(c) && c.r !== "10" && suitLen(c.s) > 1)).sort((a, b) => pts(b, R) - pts(a, R));
      if (safe && feed.length) return feed[0];
      if (!safe && wins.length) { const sure = wins.filter(c => !canBeat(c)); if (sure.length && trickPts >= 10) return sure[0]; }
      return dump(L);
    }
    if (wins.length) {
      if (last) return wins[0];
      const sure = wins.filter(c => !canBeat(c));
      if (sure.length) return sure[0];
      if (pos === 2 || trickPts >= 10) return wins[wins.length - 1];
    }
    return dump(L);
  }
  const P = { sun: 5.4, ashkal: 4.4, hokm: 4.2, hokm2: 4.6, dbl: 6 };   // مجرّبة على 3000 لعبة ضد الكمبيوتر القديم: يفوز 55%
  function aiBid2(g, s) {
    const R = g.R, h = R.hands[s], opts = bidOptions(g, s), withFace = h.concat([R.face]);
    if (opts.includes("sun") && sunStrength(withFace) >= P.sun) return { b: "sun" };
    if (opts.includes("ashkal") && (R.face.r === "A" || R.face.r === "10") && sunStrength(h) >= P.ashkal) return { b: "ashkal" };
    if (opts.includes("hokm") && trumpStrength(withFace, R.face.s) >= P.hokm) return { b: "hokm" };
    if (opts.includes("hokm2")) {
      let best = null;
      for (const su of SUITS) if (su !== R.face.s) { const v = trumpStrength(h, su); if (v >= P.hokm2 && (!best || v > best.v)) best = { su, v }; }
      if (best) return { b: "hokm2", suit: best.su };
    }
    return { b: "pass" };
  }
  function aiDouble2(g, s) { const R = g.R; if (R.mode === "sun") return (R.dbl || 0) === 0 && sunStrength(R.hands[s]) >= 6; return trumpStrength(R.hands[s], R.trump) >= P.dbl + (R.dbl || 0) * 1.5; }

  // ---------- الكمبيوتر (نسخة 3): يجرّب في راسه ----------
  // لكل ورقة يقدر يلعبها: يتخيّل توزيعات ممكنة لأوراق الباقين (تطابق اللي انكشف: مين خلص من أي نوع، وورقة الشراء عند المشتري)،
  // ويكمّل الجولة في كل توزيع، ويختار الورقة اللي تجيب أحسن نتيجة بالمتوسط. نفس الفكرة للشراء والدبل.
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  function cloneG(g) {
    const R = g.R;
    const R2 = Object.assign({}, R, { hands: R.hands.map(h => h.slice()), trick: R.trick.slice(), tricks: R.tricks.slice(), won: R.won.map(w => w.slice()),
      played: R.played.slice(), proj: R.proj.slice(), declared: R.declared.slice(), rest: R.rest ? R.rest.slice() : [], bids: R.bids.slice() });
    return { scores: g.scores.slice(), target: g.target, dealer: g.dealer, R: R2, over: null, rounds: [] };
  }
  function sampleHands(g, s, I) {
    const R = g.R, others = [0, 1, 2, 3].filter(p => p !== s), need = {}, out = { [s]: R.hands[s].slice() };
    for (const p of others) { need[p] = R.hands[p].length; out[p] = []; }
    let pool = I.unseen.slice();
    // ورقة الشراء مكشوفة: لو ما انلعبت فهي عند المشتري
    if (R.face && R.buyer != null && R.buyer !== s && R.dealt) { const k = pool.findIndex(c => c.id === R.face.id); if (k >= 0 && need[R.buyer] > 0) { out[R.buyer].push(pool[k]); need[R.buyer]--; pool.splice(k, 1); } }
    for (let attempt = 0; attempt < 30; attempt++) {
      const nd = Object.assign({}, need), hs = {}; for (const p of others) hs[p] = out[p].slice();
      const strict = attempt < 25, cards = shuffle(pool.slice());
      const ok = c => others.filter(p => nd[p] > 0 && (!strict || (!I.voids[p][c.s] && !(isTrump(c, R) && I.voids[p][R.trump]))));
      cards.sort((a, b) => ok(a).length - ok(b).length);
      let fail = false;
      for (const c of cards) {
        const cand = ok(c); if (!cand.length) { fail = true; break; }
        let tot = 0; for (const p of cand) tot += nd[p]; let r = Math.random() * tot, pick = cand[0];
        for (const p of cand) { r -= nd[p]; if (r <= 0) { pick = p; break; } }
        hs[pick].push(c); nd[pick]--;
      }
      if (!fail) { for (const p of others) out[p] = hs[p]; return out; }
    }
    return null;
  }
  function playout(gc) {
    const R = gc.R; let res = null, guard = 0;
    for (let p = 0; p < 4; p++) if (R.proj[p] && R.proj[p].length) R.declared[p] = true;
    while (R.phase === "play" && guard++ < 40) { const p = R.turn, c = aiPlay2(gc, p); const r = play(gc, p, c.id); if (r && r.round) res = r.round; }
    return res;
  }
  const value = (res, T) => !res ? 0 : (res.gahwa != null ? (res.gahwa === T ? 60 : -60) : res.pts[T] - res.pts[1 - T]) + (res.raw[T] - res.raw[1 - T]) * .01;
  function aiPlay3(g, s, opt) {
    const R = g.R, L = legal(g, s); if (L.length === 1) return L[0];
    const N = (opt && opt.samples) || 40, budget = (opt && opt.ms) || 350, t0 = now(), I = info(R, s), T = team(s);
    const sum = new Map(L.map(c => [c.id, 0])); let n = 0;
    for (let k = 0; k < N; k++) {
      const hs = sampleHands(g, s, I); if (!hs) break;
      for (const c of L) {
        const gc = cloneG(g); gc.R.hands = [0, 1, 2, 3].map(p => hs[p].slice());
        play(gc, s, c.id); const res = gc.R.phase === "done" ? gc.R.res : playout(gc);
        sum.set(c.id, sum.get(c.id) + value(res, T));
      }
      n++; if (n >= 8 && now() - t0 > budget) break;
    }
    if (!n) return aiPlay2(g, s);
    let best = null, bv = -1e9; for (const c of L) { const v = sum.get(c.id) + (c.id === aiPlay2(g, s).id ? .3 * n : 0); if (v > bv) { bv = v; best = c; } }
    return best;
  }
  // يتخيّل أوراق الباقين قبل التوزيع الثاني (يعرف أوراقه وورقة الشراء بس)
  function dealSample(g, s) {
    const R = g.R, gc = cloneG(g), mine = new Set(R.hands[s].map(c => c.id).concat([R.face.id]));
    const unk = []; for (const su of SUITS) for (const r of SEQ) if (!mine.has(r + su)) unk.push(C(su, r));
    shuffle(unk); let k = 0;
    for (let p = 0; p < 4; p++) if (p !== s) gc.R.hands[p] = unk.slice(k, k += R.hands[p].length);
    gc.R.rest = unk.slice(k); return gc;
  }
  function evalBid(g, s, b, suit, N, dbl) {
    let sum = 0, wins = 0;
    for (let i = 0; i < N; i++) {
      const gc = dealSample(g, s), R = gc.R;
      if (b) { R.phase = "bid"; R.turn = s; bid(gc, s, b, suit); if (R.phase !== "play") { R.dbl = dbl || 0; R.doubled = R.dbl > 0; dealRest(gc); } }
      else { R.dbl = dbl || 0; R.doubled = R.dbl > 0; dealRest(gc); }
      const res = playout(gc), v = value(res, team(R.buyer)); sum += v; if (res && res.result === "win") wins++;
    }
    return { e: sum / N, p: wins / N };
  }
  function aiBid3(g, s, opt) {
    const R = g.R, opts = bidOptions(g, s), N = (opt && opt.samples) || 24, M = (opt && opt.margin) != null ? opt.margin : 3;
    let best = { b: "pass", e: M };
    for (const b of opts) {
      if (b === "pass") continue;
      const suits = b === "hokm2" ? SUITS.filter(x => x !== R.face.s) : [null];
      for (const su of suits) { const r = evalBid(g, s, b, su, N); const e = b === "ashkal" ? r.e : r.e; if (e > best.e) best = { b, suit: su, e }; }
    }
    return best.b === "hokm2" ? { b: "hokm2", suit: best.suit } : { b: best.b };
  }
  // الدبل: يقارن نتيجته لو دبّل ولو ما دبّل (من جهة اللي عليه الدور)
  function aiDouble3(g, s, opt) {
    const R = g.R, N = (opt && opt.samples) || 24, lvl = R.dbl || 0, me = team(s), buyerT = team(R.buyer);
    let sumYes = 0, sumNo = 0, winsMine = 0;
    for (let i = 0; i < N; i++) {
      const gc = dealSample(g, s); gc.R.dbl = lvl; gc.R.doubled = lvl > 0; dealRest(gc);
      const snap = cloneG(gc); const resNo = playout(gc);
      snap.R.dbl = lvl + 1; snap.R.doubled = true; const resYes = playout(snap);
      sumNo += value(resNo, me); sumYes += value(resYes, me);
      if (resYes && ((resYes.result === "win") === (me === buyerT))) winsMine++;
    }
    const pw = winsMine / N;
    if (lvl + 1 >= 4) return pw >= .85;            // القهوة: بس لو متأكد
    return sumYes > sumNo + N * 1.5 && pw >= .6;
  }

  const API = { SUITS, SEQ, team, next, newGame, newRound, bidOptions, bid, doubleOptions, double, legal, play, declare,
    canClaim, claim, aiBid, aiDouble, aiPlay, aiPlay2, aiBid2, aiDouble2, aiPlay3, aiBid3, aiDouble3, calc, DBL, canDouble, canAkka, P, findProjects, projVal, winnerOf, pts, ord, isTrump };
  if (typeof module !== "undefined") module.exports = API; else root.Baloot = API;
})(this);
