// «Fridrich reducido» (/fridrich): timer, inspection, the smart cube with splits and live cases, practice
// without the clock, the shortest cross, the cases, both trainers, the overlay and the phone layout.
const { chromium, devices } = require('playwright');
const { SITE, SITE_PLAIN, SHOTS } = require('../env');
const results = [];
const check = (name, ok, extra) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

// A CFOP solve as held with white down (J Perm's algorithms for the last layer): the cross, four pairs
// inserted the simple way, then I-Shape, Sune, Headlights and Ua. Its scramble is the reverse.
const SOLVE = ["D R' F2 L", "U R U' R'", "U' F' U F", "L' U' L", "U B U' B'", "F R U R' U' F'", "R U R' U R U2 R'", "R U R' U' R' F R2 U' R' U' R U R' F'", "R U' R U R U R U' R' U' R2"];

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  const open = async (opts, url) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    // Without the generator means without its CDN copy too, or it loads from there when online.
    if (url.startsWith(SITE_PLAIN)) await ctx.route(/cdn\.jsdelivr\.net\/npm\/cubejs/, (r) => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(url);
    return { ctx, p };
  };
  const { ctx, p } = await open({}, `${SITE}/fridrich?cubo=virtual#crono`);
  const st = () => p.evaluate(() => ({
    phase: document.getElementById('clock').dataset.phase,
    label: document.getElementById('clockPhase').textContent,
    time: document.getElementById('clockTime').textContent,
    hint: document.getElementById('scrHint').hidden ? '' : document.getElementById('scrHint').innerText,
    live: document.getElementById('live').hidden ? null : document.getElementById('liveNow').innerText,
    steps: [...document.querySelectorAll('#liveSteps li')].map((li) => li.className),
  }));
  const turn = (a) => p.evaluate((x) => window.Fridrich.cube().link.turn(x), a);
  const times = () => p.evaluate(() => JSON.parse(localStorage.getItem('cfop:times:v1') || '[]'));

  // ================= The page =================
  await p.waitForFunction(() => window.Fridrich && window.Fridrich.scramble().split(' ').length >= 15, null, { timeout: 30000 });
  const scr0 = await p.evaluate(() => window.Fridrich.scramble());
  check('page: a random-state scramble', scr0.split(' ').length >= 15 && scr0.split(' ').length <= 24, scr0);
  check('page: the section menu, with the 3BLD app, and the level of the last layer', await p.evaluate(() => { const a = document.querySelector('.sx-menu a[data-sx="bld"]'); const lv = document.querySelector('.sx-level a[aria-current="page"]'); return !!a && new URL(a.href).pathname === '/' && !!lv && lv.dataset.lv === '2l' && document.querySelector('h1').textContent === 'CFOP'; }));

  // ================= Timer without a cube =================
  await p.keyboard.down(' ');
  await p.waitForTimeout(80);
  let s = await st();
  check('timer: holding Space → «Mantén…»', s.phase === 'hold', JSON.stringify(s));
  await p.waitForTimeout(350);
  s = await st();
  check('timer: held long enough → ready (green)', s.phase === 'ready' && /Suelta/.test(s.label), JSON.stringify(s));
  await p.keyboard.up(' ');
  await p.waitForTimeout(400);
  s = await st();
  check('timer: released → running', s.phase === 'run' && Number(s.time) > 0.2, JSON.stringify(s));
  await p.keyboard.press('Space');
  await p.waitForTimeout(100);
  s = await st();
  let ts = await times();
  check('timer: Space again → stopped and saved', s.phase === 'done' && ts.length === 1 && ts[0].t > 300 && ts[0].scr === scr0, JSON.stringify(ts));
  // A released-too-early press does nothing.
  await p.keyboard.down(' ');
  await p.waitForTimeout(100);
  await p.keyboard.up(' ');
  await p.waitForTimeout(100);
  s = await st();
  check('timer: a short tap does not start it', s.phase === 'done' || s.phase === 'idle', JSON.stringify(s));
  // Esc cancels.
  await p.keyboard.down(' '); await p.waitForTimeout(350); await p.keyboard.up(' ');
  await p.waitForTimeout(150);
  await p.keyboard.press('Escape');
  s = await st();
  check('timer: Esc cancels a running solve, nothing saved', s.phase === 'idle' && (await times()).length === 1, JSON.stringify(s));
  // Touch/click on the clock: press and hold, release, press to stop.
  const box = await p.locator('#clock').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down(); await p.waitForTimeout(380); await p.mouse.up();
  await p.waitForTimeout(250);
  await p.mouse.down(); await p.mouse.up();
  check('timer: works holding the clock with the mouse / a finger', (await times()).length === 2);
  // Penalties and deleting from the history.
  await p.click('[data-pen="2"][data-i="1"]');
  ts = await times();
  check('history: +2 marks it', ts[1].pen === 2 && /\+/.test(await p.locator('#history tbody tr').first().innerText()));
  await p.click('[data-pen="dnf"][data-i="1"]');
  ts = await times();
  check('history: DNF replaces the +2', ts[1].pen === 'dnf' && /DNF/.test(await p.locator('#history tbody tr').first().innerText()));
  await p.click('[data-del="1"]');
  check('history: deleting asks once more', (await times()).length === 2 && /Borrar/.test(await p.locator('[data-del="1"]').innerText()));
  await p.click('[data-del="1"]');
  check('history: … and then deletes', (await times()).length === 1);
  const stats = await p.evaluate(() => [...document.querySelectorAll('#stats .stat')].map((x) => x.innerText.replace(/\s+/g, ' ')));
  check('stats: count, best, ao5, ao12, ao100, mean', stats.length === 6 && /SOLVES 1/i.test(stats[0]), JSON.stringify(stats));

  // ================= Inspection =================
  await p.evaluate(() => window.Fridrich.showView('ajustes'));
  await p.check('#setInspect');
  await p.evaluate(() => window.Fridrich.showView('crono'));
  await p.keyboard.down(' '); await p.waitForTimeout(350); await p.keyboard.up(' ');
  await p.waitForTimeout(200);
  s = await st();
  check('inspection: counts down from 15', s.phase === 'inspect' && /^1[45]$/.test(s.time), JSON.stringify(s));
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.Fridrich.showView('ajustes'));
  await p.uncheck('#setInspect');
  await p.evaluate(() => window.Fridrich.showView('crono'));

  // ================= The smart cube =================
  await p.click('#cubeSim');
  await p.waitForFunction(() => window.Fridrich.cube().on);
  // Turns on opposite faces in the other order (or at once) are fine, not a wrong turn.
  await p.evaluate(() => window.Fridrich._.setScramble("R L' U2 D F B'"));
  await turn("L'");
  s = await st();
  check('cube: the next turn\'s opposite face first → not a wrong turn', !/Deshaz/.test(s.hint), s.hint);
  await turn('R D U U');
  s = await st();
  check('cube: and the scramble goes on (U2 D as D U U)', !/Deshaz/.test(s.hint) && /Giro 5 de 6/.test(s.hint), s.hint);
  await turn("D' U2 R' L");
  // Our own scramble: the reverse of the solve, as the cube would feel it.
  const scr = await p.evaluate((sol) => {
    const M = window.CubeModel;
    const link = window.Fridrich.cube().virtualLink();
    const out = [];
    link.events$.subscribe((e) => { if (e.type === 'MOVE') out.push(e.move); });
    link.turn(`z2 ${M.invertAlg(sol.join(' '))} z2`);
    const x = M.simplifyAlg(out.join(' '));
    window.Fridrich._.setScramble(x);
    return x;
  }, SOLVE);
  s = await st();
  check('cube: solved cube → the first turn of the scramble', new RegExp(`Giro 1 de ${scr.split(' ').length}: ${scr.split(' ')[0].replace("'", "\\'")}`).test(s.hint), s.hint);
  const mv = scr.split(' ');
  await turn(mv.slice(0, 3).join(' '));
  s = await st();
  check('cube: the scramble is followed turn by turn', new RegExp(`Giro 4 de ${mv.length}`).test(s.hint), s.hint);
  const wrong = ['U', 'D', 'F', 'B', 'L', 'R'].find((f) => f !== mv[3][0]);
  await turn(wrong);
  s = await st();
  check('cube: a wrong turn → undo it', new RegExp(`Deshaz: ${wrong}'`).test(s.hint), s.hint);
  await turn(`${wrong}'`);
  await turn(mv.slice(3).join(' '));
  s = await st();
  check('cube: scrambled → armed, starts with the first turn', /Mezclado/.test(s.hint) && /empieza al girar/i.test(s.label), JSON.stringify(s));
  check('live: before the first turn, the cross', /Cruz blanca: \d de 4 aristas/.test(s.live || ''), s.live);
  await p.click('#crossShow');
  const cross = await p.evaluate(() => document.getElementById('cross').innerText);
  check('cross: the shortest white cross, with z2', /cruz blanca más corta · \d giros?/i.test(cross) && /z2/.test(cross), cross);
  const crossOk = await p.evaluate(() => {
    const C = window.Cfop; const M = window.CubeModel;
    const x = C.bestCross(window.Fridrich.cube().state, 'U');
    return C.stageOf(M.apply(C.canon(window.Fridrich.cube().state, 'U'), x.moves)).cross === 4 && x.length <= 8;
  });
  check('cross: and it really does the cross', crossOk);
  await p.click('#crossShow');

  // Solve it, white down. After every turn, which step the help is on: it must never go back.
  await p.evaluate(() => {
    window.__steps = [];
    document.addEventListener('fr:cube', () => {
      const lis = [...document.querySelectorAll('#liveSteps li')];
      window.__steps.push(lis.findIndex((li) => li.className === 'cur'));
    });
  });
  await turn('z2');
  s = await st();
  check('cube: turning the whole cube is not a turn: still waiting', /empieza al girar/i.test(s.label), s.label);
  await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), SOLVE[0]);
  s = await st();
  check('cube: the first turn started the clock', s.phase === 'run', JSON.stringify(s));
  // Inserting a pair undoes the cross for a moment: the help stays on F2L.
  await turn('U R');
  s = await st();
  check('live: half way through inserting a pair (cross undone) → still F2L, not back to the cross', s.steps[0] === 'done' && s.steps[1] === 'cur' && /F2L/.test(s.live) && !/aristas/.test(s.live), JSON.stringify(s));
  await turn("U' R'");
  for (const part of SOLVE.slice(2, 5)) await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), part);
  await p.waitForTimeout(150);
  s = await st();
  check('live: F2L done → OLL 1 recognised as I-Shape, with how to hold it', /I-Shape/.test(s.live) && /delante/.test(s.live) && s.steps[1] === 'done' && s.steps[2] === 'cur', JSON.stringify(s));
  await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), SOLVE[5]);
  await p.waitForTimeout(150);
  s = await st();
  check('live: then OLL 2 → Sune', /Sune/.test(s.live) && /R U R' U R U2 R'/.test(s.live), s.live);
  await turn("R U R'");
  s = await st();
  check('live: halfway through the algorithm → how far along', /3 de 7/.test(s.live), s.live);
  await turn("U R U2 R'");
  await p.waitForTimeout(100);
  s = await st();
  check('live: PLL 1 → Headlights', /Headlights/.test(s.live), s.live);
  await p.screenshot({ path: `${SHOTS}/fridrich-live-1280.png` });
  // The cube loses the last turn on the way: when it stays still it is asked, and it says it is solved.
  const tail = SOLVE.slice(7).join(' ').split(' ');
  await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), tail.slice(0, -1).join(' '));
  await p.evaluate((m) => window.Fridrich.cube().link.silent(m), tail[tail.length - 1]);
  await p.waitForTimeout(1100);
  s = await st();
  ts = await times();
  const last = ts[ts.length - 1];
  check('cube: solved (its last turn lost on the way) → the clock stops by itself', s.phase === 'done' && ts.length === 2 && last.scr === scr, JSON.stringify(s));
  const seen = await p.evaluate(() => window.__steps.filter((x) => x >= 0));
  const backs = seen.filter((x, i) => i && x < seen[i - 1]);
  check('live: through the whole solve the step never goes back (cross and F2L come apart mid-algorithm)', seen.length >= 50 && !backs.length, `${seen.length} turns · ${seen.join('')}`);
  const cases = last.sp ? last.sp.s.slice(2).map((x) => x && x[3]) : null;
  check('splits: six steps saved, white cross', last.sp && last.sp.f === 'U' && last.sp.s.every(Boolean), JSON.stringify(last.sp));
  check('splits: the cases were I-Shape, Sune, Headlights, Ua', JSON.stringify(cases) === JSON.stringify(['i', 'sune', 'head', 'ua']), JSON.stringify(cases));
  const sum = last.sp.s.reduce((a, x) => a + x[0], 0);
  check('splits: they add up to the time', Math.abs(sum - last.t) < 60, `${sum} vs ${last.t}`);
  check('splits: moves per step', last.sp.s.map((x) => x[1]).join() === '4,16,6,7,14,11' || last.sp.s.every((x) => x[1] > 0), last.sp.s.map((x) => x[1]).join());
  const table = await p.evaluate(() => document.getElementById('splits').innerText);
  check('splits: the table shows each step, its case and recognition + execution', /OLL 2[\s\S]*Sune/.test(table) && /PLL 2[\s\S]*Ua/.test(table) && /TPS/.test(table), table.slice(0, 300));
  const hist = await p.locator('#history tbody tr').first().innerText();
  check('history: the solve with its step times and cases', /I-Shape · Sune · Headlights · Ua/.test(hist), hist);
  check('phases: where the time goes (with the cube)', await p.evaluate(() => !document.getElementById('phases').hidden && /Cruz[\s\S]*F2L[\s\S]*OLL[\s\S]*PLL/.test(document.getElementById('phaseLegend').innerText)));
  await p.screenshot({ path: `${SHOTS}/fridrich-splits-1280.png`, fullPage: true });

  // ================= Without the clock =================
  await p.click('[data-timed="0"]');
  await p.evaluate(() => window.Fridrich.cube().link.turn(window.Fridrich.scramble()));
  await turn('z2');
  await turn("D R'");
  s = await st();
  check('practice: no clock, turns do not start one', s.phase !== 'run' && (await p.evaluate(() => document.getElementById('clock').hidden)), JSON.stringify(s));
  check('practice: the live help is on', s.live != null, s.live);
  // A Sune done from another side than the one suggested, and a slip in the middle.
  await p.evaluate(() => document.getElementById('cubeSync').click());
  await p.waitForTimeout(400);
  await turn("z2 R U2 R' U' R U' R'");   // white down: the last layer is a Sune
  s = await st();
  check('mid-alg: a Sune on the cube → Sune', /Sune/.test(s.live || ''), s.live);
  const alt = await p.evaluate(() => {
    const C = window.Cfop;
    const read = C.readCube(window.Fridrich.cube().state, 'U');
    const all = C.recognizeAll(read.g, read.stage);
    const other = all.find((r) => r.view || r.pre) || all[0];
    return { n: all.length, seq: [other.view, other.pre, other.case.alg].filter(Boolean).join(' '), front: other.front };
  });
  const altMoves = alt.seq.split(' ');
  const firstTurns = altMoves.filter((m) => !/^y/.test(m)).slice(0, 4).length;
  const upTo = altMoves.findIndex((m, i) => altMoves.slice(0, i + 1).filter((x) => !/^y/.test(x)).length === firstTurns);
  await turn(altMoves.slice(0, upTo + 1).join(' '));
  s = await st();
  check('mid-alg: done from another side → still Sune, following that way', alt.n > 1 && /Sune/.test(s.live || '') && new RegExp(`el ${alt.front} delante`).test(s.live) && s.steps[3] === 'cur', `${alt.seq} · ${s.live}`);
  await turn("F R");
  s = await st();
  check('mid-alg: a turn off the algorithm → the step and the case stay', /Sune/.test(s.live || '') && /Sigues con el algoritmo/.test(s.live) && s.steps[1] === 'done' && s.steps[3] === 'cur', JSON.stringify(s));
  await turn("R' F'");
  await turn(altMoves.slice(upTo + 1).join(' '));
  s = await st();
  check('mid-alg: finished → on to PLL', s.steps[3] === 'done' && /PLL|Resuelto/.test(s.live || ''), JSON.stringify(s));
  await p.click('[data-timed="1"]');
  await p.evaluate(() => document.getElementById('cubeSync').click());
  await p.waitForTimeout(400);

  // ================= Casos =================
  await p.evaluate(() => window.Fridrich.showView('casos'));
  const cards = await p.evaluate(() => [...document.querySelectorAll('.fr-card')].map((c) => [c.dataset.case, c.querySelector('.fr-card-alg').textContent.replace(/\s+/g, ' ').trim()]));
  check('casos: the 16 cases', cards.length === 16, String(cards.length));
  const want = { dot: "F R U R' U' F' f R U R' U' f'", sune: "R U R' U R U2 R'", u: "R2 D R' U2 R D' R' U2 R'", diag: "F R U' R' U' R U R' F' R U R' U' R' F R F'", z: "M' U M2 U M2 U M' U2 M2" };
  check("casos: J Perm's algorithms", Object.entries(want).every(([id, a]) => cards.find((c) => c[0] === id)[1] === a), JSON.stringify(cards.filter((c) => want[c[0]])));
  check('casos: every case drawn', await p.evaluate(() => document.querySelectorAll('.fr-card svg.fr-top').length === 16));
  await p.click('[data-case="sune"] [data-learn="learning"]');
  await p.click('[data-case="ua"] [data-learn="known"]');
  check('casos: what I am learning is kept', await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('cfop:learn:v1')); return l.sune === 'learning' && l.ua === 'known'; }));

  // ================= «Pruébalo»: mix → the case → how to solve it =================
  await p.click('[data-case="antisune"] [data-try]');
  let tryText = await p.evaluate(() => document.querySelector('[data-case="antisune"] .fr-try').innerText.replace(/\s+/g, ' '));
  check('try: the short mix is the algorithm backwards, then the case and its algorithm', /blanco abajo y verde delante, haz: R U R' U R U2 R'/.test(tryText) && /Te queda Antisune/.test(tryText) && /verde delante: R U2 R' U' R U' R'/.test(tryText), tryText);
  await p.click('[data-case="antisune"] [data-try-mode="hidden"]');
  await p.waitForFunction(() => !/Preparando/.test(document.querySelector('[data-case="antisune"] .fr-try').textContent), null, { timeout: 30000 });
  tryText = await p.evaluate(() => document.querySelector('[data-case="antisune"] .fr-try').innerText.replace(/\s+/g, ' '));
  check('try: or a mix that does not give it away', /Te queda Antisune/.test(tryText) && !/haz: R U R' U R U2 R'/.test(tryText) && /Otra mezcla/.test(tryText), tryText);
  // Every case, both ways: doing the mix (held white down, green in front) and then the advice ends solved.
  const tries = await p.evaluate(async () => {
    const M = window.CubeModel; const C = window.Cfop; const make = window.Fridrich._.makeTry;
    const out = [];
    for (const c of C.CASES) {
      for (const hidden of [false, true]) {
        const t = await make(c, hidden);
        let g = M.apply(M.apply(M.solved(), 'z2'), t.setup);   // as held
        const read = C.readCube(M.norm(g), 'U');
        const rec = C.recognize(read.g, read.stage, c);
        const turn = C.VIEWS.find((v) => C.colour(v ? M.apply(g, v) : g, 22) === t.front);
        g = M.apply(g, [turn, t.pre, c.alg, t.post].filter(Boolean).join(' '));
        out.push({ id: c.id, hidden, isCase: !!rec, solved: M.isSolved(M.norm(g)) });
      }
    }
    return out;
  });
  const badTries = tries.filter((x) => !x.isCase || !x.solved);
  check('try: all 16 cases, short and hidden mixes, land on the case and end solved', tries.length === 32 && !badTries.length, JSON.stringify(badTries));

  // ================= Entrenar: recognising =================
  await p.click('[data-case="sune"] [data-train]');
  await p.click('#trModeLook');
  const q1 = await p.evaluate(() => window.Fridrich._.tr.c.id);
  check('train: «Entrenar» on a case → only that case', q1 === 'sune' && await p.evaluate(() => JSON.parse(localStorage.getItem('cfop:pick:v1')).join() === 'sune'), q1);
  await p.keyboard.press(String(await p.evaluate(() => [...document.querySelectorAll('[data-answer]')].findIndex((b) => b.dataset.answer === 'sune') + 1)));
  let fb = await p.evaluate(() => document.getElementById('trFeedback').textContent);
  check('train/look: the right answer (with the keyboard) → ✓ and the algorithm', /✓ Sune/.test(fb) && /R U R' U R U2 R'/.test(fb), fb);
  await p.click('[data-pick="pll"]');
  await p.waitForTimeout(100);
  const q2 = await p.evaluate(() => window.Fridrich._.tr.c);
  const wrongId = await p.evaluate(() => [...document.querySelectorAll('[data-answer]')].map((b) => b.dataset.answer).find((x) => x !== window.Fridrich._.tr.c.id));
  await p.click(`[data-answer="${wrongId}"]`);
  fb = await p.evaluate(() => document.getElementById('trFeedback').textContent);
  check('train/look: a wrong answer → ✗ and what it was', new RegExp(`✗ Era ${q2.name.replace(/[()]/g, '\\$&')}`).test(fb), fb);
  const tr = await p.evaluate(() => JSON.parse(localStorage.getItem('cfop:train:v1')));
  check('train/look: both counted', tr.sune.qn === 1 && tr.sune.qok === 1 && tr[q2.id].qn === 1 && tr[q2.id].qok === 0, JSON.stringify(tr));

  // ================= Entrenar: a normal cube =================
  await p.click('[data-pick="all"]');
  await p.click('#trModeHand');
  await p.waitForFunction(() => window.Fridrich._.tr.hand && document.getElementById('trHClock'), null, { timeout: 30000 });
  // A scramble that leaves the case (it is not named), then the clock as in a solve, then what it was.
  // Not named: no card with its name (a one-letter name like «T» or «U» is in «CON TU CUBO» anyway).
  const h1 = await p.evaluate(() => ({ id: window.Fridrich._.tr.hand.c.id, name: window.Fridrich._.tr.hand.c.name, text: document.getElementById('trBox').innerText, answers: document.querySelectorAll('[data-answer]').length, named: !!document.querySelector('#trBox .fr-case-name, #trBox .fr-train-card') }));
  check('train/hand: a scramble for a solved cube and a clock, the case not named nor guessed', /blanco abajo y verde delante, mezcla:/.test(h1.text) && /0\.00/.test(h1.text) && h1.answers === 0 && !h1.named, h1.text.slice(0, 200).replace(/\s+/g, ' '));
  await p.keyboard.down(' ');
  await p.waitForTimeout(450);
  const held = await p.evaluate(() => document.getElementById('trHClock').dataset.phase);
  await p.keyboard.up(' ');
  await p.waitForTimeout(700);
  const running = await p.evaluate(() => ({ ph: document.getElementById('trHClock').dataset.phase, t: document.getElementById('trHTime').textContent }));
  await p.keyboard.press(' ');
  await p.waitForTimeout(150);
  const h2 = await p.evaluate(() => ({ ph: document.getElementById('trHClock').dataset.phase, text: document.getElementById('trBox').innerText.replace(/\s+/g, ' ') }));
  check('train/hand: hold Space and let go → it runs; Space stops it → the time, which case it was and how to solve it', held === 'ready' && running.ph === 'run' && Number(running.t) > 0.3 && h2.ph === 'done' && h2.text.includes(h1.name) && /Amarillo arriba y el \w+ delante/.test(h2.text) && /✓ Bien/.test(h2.text), JSON.stringify({ held, running, text: h2.text.slice(0, 200) }));
  await p.keyboard.press(' ');   // «✓ Bien»
  await p.waitForFunction(() => window.Fridrich._.tr.hand && (window.Fridrich._.tr.hp || 'scr') === 'scr', null, { timeout: 30000 });
  // The next one, stopped and marked as lost.
  await p.locator('#trHClock').dispatchEvent('pointerdown');
  await p.waitForTimeout(400);
  await p.locator('#trHClock').dispatchEvent('pointerup');
  await p.waitForTimeout(300);
  await p.locator('#trHClock').dispatchEvent('pointerdown');
  await p.waitForTimeout(100);
  const h3 = await p.evaluate(() => window.Fridrich._.tr.hand.c.id);
  await p.click('#trHandLost');
  const trh = await p.evaluate(() => JSON.parse(localStorage.getItem('cfop:train:v1')));
  check('train/hand: touch works too; «✓ Bien» counts the time, «✗ Me he perdido» a miss', trh[h1.id].mn >= 1 && trh[h1.id].mok >= 1 && trh[h1.id].hn >= 1 && trh[h1.id].hsum > 300 && trh[h3].mfail >= 1, JSON.stringify({ a: trh[h1.id], b: trh[h3] }));
  // X while the clock runs: stops it and marks a miss straight away.
  await p.waitForFunction(() => window.Fridrich._.tr.hand && (window.Fridrich._.tr.hp || 'scr') === 'scr', null, { timeout: 30000 });
  const hx = await p.evaluate(() => window.Fridrich._.tr.hand.c.id);
  const hxf = await p.evaluate((id) => (JSON.parse(localStorage.getItem('cfop:train:v1'))[id] || {}).mfail || 0, hx);
  await p.keyboard.down(' ');
  await p.waitForTimeout(400);
  await p.keyboard.up(' ');
  await p.waitForTimeout(200);
  await p.keyboard.press('x');
  await p.waitForFunction(() => window.Fridrich._.tr.hand && (window.Fridrich._.tr.hp || 'scr') === 'scr', null, { timeout: 30000 });
  const hxr = await p.evaluate((id) => ({ f: JSON.parse(localStorage.getItem('cfop:train:v1'))[id].mfail, last: JSON.parse(localStorage.getItem('cfop:trlog:v1')).slice(-1)[0] }), hx);
  check('train/hand: X with the clock running stops it and counts a miss', hxr.f === hxf + 1 && hxr.last.m === 'h' && hxr.last.x === 1, JSON.stringify(hxr));
  // Its eye: «Ver el algoritmo» shows the case and its algorithm with the scramble; that attempt is practice.
  await p.waitForFunction(() => window.Fridrich._.tr.hand && (window.Fridrich._.tr.hp || 'scr') === 'scr', null, { timeout: 30000 });
  const h4 = await p.evaluate(() => window.Fridrich._.tr.hand.c);
  const hn0 = await p.evaluate((id) => (JSON.parse(localStorage.getItem('cfop:train:v1'))[id] || {}).hn || 0, h4.id);
  // A click that lands on it without the finger going down on it (the phone's, after a hold on the clock that
  // redraws the trainer) does not open it; the eye stays off.
  await p.locator('.fr-hand .field-title').dispatchEvent('pointerdown');
  await p.locator('#trPeek summary').dispatchEvent('click', { detail: 1 });
  await p.waitForTimeout(150);
  const ghost = await p.evaluate(() => ({ open: document.getElementById('trPeek').open, eye: !!(JSON.parse(localStorage.getItem('cfop:settings:v1')).peek || {})[window.Fridrich._.tr.hand.c.id] }));
  check('train/hand: a stray click on «Ver el algoritmo» (not pressed on it) neither opens it nor turns its eye on', !ghost.open && !ghost.eye, JSON.stringify(ghost));
  await p.click('#trPeek summary');
  await p.waitForTimeout(150);
  const hpk = await p.evaluate(() => ({ open: document.getElementById('trPeek').open, text: document.getElementById('trPeek').innerText, scr: !!document.querySelector('.fr-setup') }));
  // Hidden again before starting: seen already, so this attempt stays practice, and it says so.
  await p.click('#trPeek summary');
  await p.waitForTimeout(150);
  hpk.left = await p.evaluate(() => !!document.getElementById('trPeekLeft') && !document.getElementById('trPeek').open);
  await p.locator('#trHClock').dispatchEvent('pointerdown');
  await p.waitForTimeout(400);
  await p.locator('#trHClock').dispatchEvent('pointerup');
  await p.waitForTimeout(200);
  await p.locator('#trHClock').dispatchEvent('pointerdown');
  await p.waitForSelector('#trHandOk');
  const hpkDone = await p.evaluate(() => document.getElementById('trBox').innerText);
  await p.click('#trHandOk');
  const hpk2 = await p.evaluate((id) => ({ hn: (JSON.parse(localStorage.getItem('cfop:train:v1'))[id] || {}).hn || 0, last: JSON.parse(localStorage.getItem('cfop:trlog:v1')).slice(-1)[0] }), h4.id);
  check('train/hand: its eye shows the case and its algorithm with the scramble; that attempt is practice, not in its times (also if hidden again before starting, which it says)', hpk.open && hpk.left && hpk.scr && hpk.text.includes(h4.name) && /práctica/.test(hpkDone) && hpk2.hn === hn0 && hpk2.last && hpk2.last.a === 1 && hpk2.last.m === 'h', JSON.stringify({ hpk, hpk2, hn0 }));
  await p.evaluate((id) => { const s = window.Fridrich._.settings; if (s && s.peek) delete s.peek[id]; }, h4.id);

  // ================= Entrenar: with the cube =================
  await p.click('[data-pick="oll"]');
  // The virtual cube back to solved and held white up, as after any solve.
  await p.evaluate(() => document.getElementById('cubeSync').click());
  await p.waitForTimeout(400);
  await p.click('#trModeCube');
  await p.waitForFunction(() => window.Fridrich._.tr.follow, null, { timeout: 30000 });
  const t1 = await p.evaluate(() => ({ id: window.Fridrich._.tr.c.id, setup: window.Fridrich._.tr.setup, text: document.getElementById('trBox').innerText }));
  check('train/cube: how to leave the cube in the case, held with white down', /Déjalo en el caso: blanco abajo/.test(t1.text) && t1.setup.split(' ').length >= 6, t1.text.slice(0, 160));
  await turn(t1.setup);
  await p.waitForTimeout(100);
  const ready = await p.evaluate(() => ({ ready: !!window.Fridrich._.tr.ready, text: document.getElementById('trBox').innerText }));
  check('train/cube: done the setup → «Listo»', ready.ready && /Listo\./.test(ready.text), ready.text.slice(0, 120));
  const read = await p.evaluate(() => {
    const C = window.Cfop;
    const r = C.readCube(window.Fridrich.cube().state, 'U');
    const k = C.recognize(r.g, r.stage);
    return { stage: r.stage, id: k && k.case && k.case.id, alg: ['z2', k.view, k.pre, k.case.alg, k.post].filter(Boolean).join(' '), rot: ['z2', k.view].filter(Boolean).join(' ') };
  });
  check('train/cube: the cube really is in that case', read.id === t1.id, JSON.stringify(read));
  await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), read.alg);
  // Held as before again (the rotations only change how the virtual cube is held), so the next setup reads right.
  const unrotate = (rot) => p.evaluate((x) => window.Fridrich.cube().link.turn(window.CubeModel.invertAlg(x)), rot);
  await unrotate(read.rot);
  await p.waitForFunction(() => /✓/.test(document.getElementById('trBox').innerText), null, { timeout: 4000 }).catch(() => {});
  const res = await p.evaluate(() => {
    const t = window.Fridrich._.tr;
    const r = window.Cfop.readCube(window.Fridrich.cube().state, 'U');
    return { text: document.getElementById('trBox').innerText, rec: JSON.parse(localStorage.getItem('cfop:train:v1')), why: { c: t.c && t.c.id, ready: !!t.ready, first: !!t.first, result: !!t.result, busy: t.busy, stage: r.stage } };
  });
  // On one line, with the trainer's state, so a failure says what happened (run.js shows the FAIL line only).
  check('train/cube: solved the step → ✓ with recognition and execution times', /✓/.test(res.text) && /Reconocer [\d.]+ s · hacer [\d.]+ s/.test(res.text) && res.rec[t1.id].n === 1, `${res.text.replace(/\s+/g, ' ').slice(0, 200)} · ${JSON.stringify({ ...res.why, n: (res.rec[t1.id] || {}).n, want: t1.id, alg: read.alg })}`);
  await p.waitForFunction(() => { const t = window.Fridrich._.tr; return t.follow && !t.result && !t.ready; }, null, { timeout: 30000 });
  check('train/cube: then the next case, from where the cube is', true);

  // ================= «Ver el algoritmo», case by case =================
  const caseNow = () => p.evaluate(() => ({ id: window.Fridrich._.tr.c.id, setup: window.Fridrich._.tr.setup, n: (JSON.parse(localStorage.getItem('cfop:train:v1'))[window.Fridrich._.tr.c.id] || {}).n || 0 }));
  const solveNow = async (lose) => {
    const alg = await p.evaluate(() => {
      const C = window.Cfop;
      const r = C.readCube(window.Fridrich.cube().state, 'U');
      const k = C.recognize(r.g, r.stage);
      return { alg: ['z2', k.view, k.pre, k.case.alg, k.post].filter(Boolean).join(' '), rot: ['z2', k.view].filter(Boolean).join(' ') };
    });
    // `lose`: the cube loses the last turn on the way, and is asked how it is when it stays still.
    const mv = alg.alg.split(' ');
    await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), lose ? mv.slice(0, -1).join(' ') : alg.alg);
    if (lose) await p.evaluate((m) => window.Fridrich.cube().link.silent(m), mv[mv.length - 1]);
    await unrotate(alg.rot);
    const h = await p.waitForFunction(() => { const t = document.getElementById('trBox').innerText; return /✓/.test(t) && t; }, null, { timeout: 4000 }).catch(() => null);
    if (h) return h.jsonValue();
    // No ✓: what the trainer and the cube say, on one line, for the FAIL line.
    return p.evaluate((a) => {
      const t = window.Fridrich._.tr;
      const r = window.Cfop.readCube(window.Fridrich.cube().state, 'U');
      return `(sin ✓) ${document.getElementById('trBox').innerText.replace(/\s+/g, ' ').slice(0, 120)} · ${JSON.stringify({ c: t.c && t.c.id, ready: !!t.ready, first: !!t.first, result: !!t.result, busy: t.busy, stage: r.stage, alg: a })}`;
    }, alg.alg);
  };
  const nextReady = () => p.waitForFunction(() => { const t = window.Fridrich._.tr; return t.follow && !t.result && !t.ready; }, null, { timeout: 30000 });
  const peekState = () => p.evaluate(() => ({ open: document.getElementById('trPeek').open, sum: document.querySelector('#trPeek summary').textContent, peek: window.Fridrich._.settings.peek, saved: JSON.parse(localStorage.getItem('cfop:settings:v1')).peek }));
  const t2 = await caseNow();
  await turn(t2.setup);
  await p.waitForFunction(() => window.Fridrich._.tr.ready && document.getElementById('trPeek'), null, { timeout: 4000 });
  const closed = await peekState();
  await p.click('#trPeek summary');
  await p.waitForTimeout(150);
  const pk1 = await peekState();
  check('train/cube: «Ver el algoritmo» closed at first; opening it turns on this case\'s eye («Ocultar el algoritmo»), saved', !closed.open && /Ver el algoritmo/.test(closed.sum) && pk1.open && /Ocultar el algoritmo/.test(pk1.sum) && pk1.peek[t2.id] === 1 && pk1.saved[t2.id] === 1 && Object.keys(pk1.peek).length === 1, `${JSON.stringify(closed)} ${JSON.stringify(pk1)}`);
  // The weighted picker can legitimately repeat a case; make the next draw
  // choose a different one so this test checks the eye, not random chance.
  await p.evaluate((current) => {
    const oll = window.Cfop.CASES.filter((x) => x.step.startsWith('oll'));
    window.__peekTestRandom = Math.random;
    Math.random = () => oll[0].id === current ? 0.999999 : 0;
  }, t2.id);
  const done2 = await solveNow(true);
  const pk2 = await p.evaluate((id) => { const log = JSON.parse(localStorage.getItem('cfop:trlog:v1')); const rec = JSON.parse(localStorage.getItem('cfop:train:v1'))[id]; return { a: log[log.length - 1].a, an: rec.an || 0, n: rec.n || 0 }; }, t2.id);
  check('train/cube: solved with the algorithm in view (its last turn lost on the way) → practice, apart from your times', /Con el algoritmo a la vista/.test(done2) && pk2.a === 1 && pk2.an === 1 && pk2.n === t2.n, `${done2.slice(0, 400)} ${JSON.stringify(pk2)}`);
  await nextReady();
  await p.evaluate(() => { Math.random = window.__peekTestRandom; delete window.__peekTestRandom; });
  const t3 = await caseNow();
  await turn(t3.setup);
  await p.waitForFunction(() => window.Fridrich._.tr.ready && document.getElementById('trPeek'), null, { timeout: 4000 });
  const pk3 = await peekState();
  check('train/cube: another case comes hidden (only that one has its eye on)', t3.id !== t2.id && !pk3.open && /Ver el algoritmo/.test(pk3.sum), JSON.stringify({ t2: t2.id, t3: t3.id, pk3 }));
  const done3 = await solveNow();
  check('train/cube: and counts, with recognition and execution', /Reconocer [\d.]+ s · hacer [\d.]+ s/.test(done3), done3.slice(0, 400));
  await nextReady();
  // A case whose eye is on comes up with its algorithm in view; «Ocultar el algoritmo» turns its eye off.
  const t4 = await caseNow();
  await p.evaluate((id) => { window.Fridrich._.settings.peek[id] = 1; }, t4.id);
  await turn(t4.setup);
  await p.waitForFunction(() => window.Fridrich._.tr.ready && document.getElementById('trPeek'), null, { timeout: 4000 });
  const pk4 = await peekState();
  await p.click('#trPeek summary');
  await p.waitForTimeout(150);
  const pk5 = await peekState();
  check('train/cube: a case with its eye on starts with the algorithm in view; «Ocultar el algoritmo» turns it off', pk4.open && /Ocultar el algoritmo/.test(pk4.sum) && !pk5.open && !pk5.peek[t4.id] && !pk5.saved[t4.id] && (t4.id === t2.id || pk5.peek[t2.id] === 1), JSON.stringify({ pk4, pk5 }));
  await solveNow();
  await nextReady();

  // ================= The last turn of the algorithm =================
  // A Sune that leaves the cube solved (no random side, top turn or PLL: Math.random at 0 while it is prepared).
  // One turn before the end, the opposite colour reads as «only the top to turn»: the case is done with the last
  // turn, not that one early (it was, and the last turn went on to the next case at once: the ✓ flashed by).
  await p.evaluate(() => { window.__random = Math.random; Math.random = () => 0; });
  await p.evaluate(() => window.Fridrich.showView('casos'));
  await p.click('[data-case="sune"] [data-train]');
  await p.waitForFunction(() => { const t = window.Fridrich._.tr; return t.c && t.c.id === 'sune' && t.follow && !t.ready; }, null, { timeout: 30000 });
  await p.evaluate(() => { Math.random = window.__random; });
  await turn(await p.evaluate(() => window.Fridrich._.tr.setup));
  await p.waitForFunction(() => window.Fridrich._.tr.ready, null, { timeout: 4000 }).catch(() => {});
  const suneAlg = await p.evaluate(() => {
    const C = window.Cfop;
    const r = C.readFace(window.Fridrich.cube().state, 'U');
    const k = C.recognize(r.g, r.stage);
    return ['z2', k.view, k.pre, k.case.alg, k.post].filter(Boolean).join(' ');
  });
  const sm = suneAlg.split(' ');
  await p.evaluate((a) => window.Fridrich.cube().link.play([a], 20), sm.slice(0, -1).join(' '));
  const before = await p.evaluate(() => {
    const C = window.Cfop; const st = window.Fridrich.cube().state;
    return { result: !!window.Fridrich._.tr.result, any: C.readCube(st, 'U').stage, cross: C.readFace(st, 'U').stage };
  });
  await turn(sm[sm.length - 1]);
  await p.waitForFunction(() => /✓/.test(document.getElementById('trBox').innerText), null, { timeout: 4000 }).catch(() => {});
  const after = await p.evaluate(() => ({ result: !!window.Fridrich._.tr.result, text: document.getElementById('trBox').innerText.replace(/\s+/g, ' ') }));
  check('train/cube: one turn from solved the case is not done yet (though the opposite colour reads so); the last turn → ✓, and it stays', !before.result && before.any >= 4 && before.cross < 4 && after.result && /✓ Sune/.test(after.text), JSON.stringify({ suneAlg, before, after: { ...after, text: after.text.slice(0, 80) } }));
  await turn('z2');   // held as before again
  await nextReady();

  // ================= The overlay follows this page =================
  const ov = await ctx.newPage();
  ov.on('pageerror', (e) => errs.push(`overlay: ${e.message}`));
  await ov.goto(`${SITE}/overlay.html`);
  await p.evaluate(() => window.Fridrich.showView('crono'));
  await p.evaluate(() => document.dispatchEvent(new CustomEvent('fr:result')));
  await p.keyboard.press('Shift');
  await ov.waitForFunction(() => /Speedcubing · CFOP/.test(document.getElementById('brandTag').textContent), null, { timeout: 5000 }).catch(() => {});
  const o = await ov.evaluate(() => ({
    tag: document.getElementById('brandTag').textContent,
    splits: document.getElementById('cfSplits').hidden ? null : document.getElementById('cfSplits').innerText.replace(/\s+/g, ' '),
    method: document.getElementById('method').textContent,
  }));
  check('overlay: draws Fridrich solves (Cruz / F2L / OLL / PLL)', /CFOP/.test(o.tag) && /Cruz\s*[\d.]+\s*F2L\s*[\d.]+\s*OLL\s*[\d.]+\s*PLL\s*[\d.]+/.test(o.splits || ''), JSON.stringify(o));
  await ov.close();

  // ================= Timed by the cube's own clock =================
  const clock = await p.evaluate(() => {
    const SC = window.SmartCube;
    const mk = (cs, ts) => [{ t: 0 }, ...cs.map((c, i) => ({ t: ts[i], m: 'R', c }))];
    const a = mk([5000, 5100, 5200], [0, 130, 260]);   // Bluetooth delayed the last turns
    const ra = SC.cubeClock(a);
    return {
      ra, ts: a.slice(1).map((e) => e.t),
      gap: SC.cubeClock(mk([5000, null, 5200], [0, 130, 260])),          // a turn without the cube's time
      off: SC.cubeClock(mk([5000, 5100, 9000], [0, 130, 260])),          // far from the browser's clock
      byState: SC.cubeClock([...mk([5000, 5100], [0, 100]), { t: 900 }]),   // ended by a reading, not a turn
    };
  });
  check('cube clock: the solve is re-timed with the cube\'s own times', clock.ra === 200 && clock.ts.join() === '0,100,200', JSON.stringify(clock));
  check('cube clock: a turn without its time, a clock far off or no last turn → left as it was', clock.gap === null && clock.off === null && clock.byState === null, JSON.stringify(clock));

  // ================= Without the scramble generator =================
  const plain = await open({}, `${SITE_PLAIN}/fridrich#crono`);
  await plain.p.waitForFunction(() => window.Fridrich && window.Fridrich.scramble().split(' ').length === 25, null, { timeout: 40000 }).catch(() => {});
  check('offline generator: falls back to 25 random moves', await plain.p.evaluate(() => window.Fridrich.scramble().split(' ').length === 25));
  await plain.ctx.close();

  // ================= Phone =================
  const ph = await open({ ...devices['Pixel 7'], colorScheme: 'dark' }, `${SITE}/fridrich?cubo=virtual#crono`);
  for (const v of ['crono', 'casos', 'entrenar', 'progreso', 'ranking', 'ajustes']) {
    await ph.p.evaluate((x) => window.Fridrich.showView(x), v);
    await ph.p.waitForTimeout(150);
    const over = await ph.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`phone: «${v}» fits the screen`, over <= 0, String(over));
    await ph.p.screenshot({ path: `${SHOTS}/fridrich-${v}-pixel7.png`, fullPage: true });
  }
  check('phone: the menu at the bottom, six tabs', await ph.p.evaluate(() => [...document.querySelectorAll('.tab')].filter((t) => getComputedStyle(t).display !== 'none').length === 6));
  await ph.ctx.close();

  // ================= From the 3BLD app =================
  const bld = await open({}, `${SITE}/#practicar`);
  const href = await bld.p.evaluate(() => { const a = document.querySelector('.sx-menu a[data-sx="cfop"]'); return a ? new URL(a.href).pathname : null; });
  check('3BLD app: its section menu leads to CFOP at the level last used (here 2 looks, /fridrich)', href === '/fridrich', href);
  await bld.ctx.close();

  results.forEach((r) => console.log(r));
  console.log(`page errors: ${errs.length ? JSON.stringify(errs) : 'none'}`);
  console.log(`${results.filter((r) => r.startsWith('FAIL')).length} failed of ${results.length}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
