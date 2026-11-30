// The Square-1's notation, to play with: the puzzle drawn big, buttons that turn each layer a twelfth or do the
// slash (with each layer turning on screen), and a player that takes any algorithm in WCA notation (also
// SpeedCubeDB's «/2,2/-1,2/») and goes through it move by move, from the case it solves or from solved, saying
// what each move does. Mounted by eventos.js inside «Notación» of the Square-1 page. Exposes window.Sq1View.
(function (root) {
  'use strict';
  const still = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deg = (n) => `${Math.abs(n) * 30}°`;
  function say(m) {
    if (m === '/') return '<b>/</b>: media vuelta de la mitad derecha del puzle. Lo de la derecha de arriba baja y lo de la derecha de abajo sube.';
    // Which way the front piece goes, as you hold it: the check that catches a layer turned the wrong way.
    const part = (n, w, top) => (n ? `${w} ${deg(n)} ${n > 0 ? 'en sentido horario' : 'en sentido antihorario'} mirándola de frente (lo de delante se va a la ${(n > 0) === top ? 'izquierda' : 'derecha'})` : '');
    const bits = [part(m.x, 'la de arriba', true), part(m.y, 'la de abajo', false)].filter(Boolean);
    return `<b>(${m.x},${m.y})</b>: gira ${bits.join(' y ')}.`;
  }
  function mount(el, Q) {
    if (!el || !Q || el.querySelector('.sv')) return;
    const box = document.createElement('div');
    box.className = 'sv';
    box.innerHTML = `<h3 class="sv-h">Pruébalo tú</h3>
      <div class="sv-stage" id="svStage"></div>
      <p class="hint sv-cap">Izquierda, la capa de arriba vista desde arriba. Derecha, la de abajo como la ves inclinando el puzle hacia ti: lo de delante queda arriba y la derecha sigue a la derecha. La línea es el corte del /.</p>
      <p class="sv-say" id="svSay" aria-live="polite">Toca un giro y míralo en el dibujo.</p>
      <div class="sv-btns" role="group" aria-label="Giros">
        <button class="btn" type="button" data-sv="1,0">Arriba ↻ <span class="m">(1,0)</span></button>
        <button class="btn" type="button" data-sv="-1,0">Arriba ↺ <span class="m">(-1,0)</span></button>
        <button class="btn" type="button" data-sv="0,1">Abajo ↻ <span class="m">(0,1)</span></button>
        <button class="btn" type="button" data-sv="0,-1">Abajo ↺ <span class="m">(0,-1)</span></button>
        <button class="btn primary" type="button" data-sv="/" id="svSlash">/</button>
        <button class="btn" type="button" id="svReset">Resuelto</button>
      </div>
      <label class="field sv-field"><span class="field-title">Un algoritmo (de la página, de SpeedCubeDB…)</span>
        <input type="text" id="svAlg" autocomplete="off" spellcheck="false" placeholder="/ (2,2) / (-1,2) / (2,2) / (0,-1) / (3,3) /"></label>
      <div class="sv-from" role="group" aria-label="Desde dónde">
        <label><input type="radio" name="svFrom" value="case" checked> Desde el caso que resuelve</label>
        <label><input type="radio" name="svFrom" value="solved"> Desde resuelto</label>
      </div>
      <p class="sv-err" id="svErr" role="alert"></p>
      <div class="sv-moves" id="svMoves"></div>
      <div class="sv-btns" role="group" aria-label="Recorrer el algoritmo">
        <button class="btn" type="button" id="svPrev" disabled>Anterior</button>
        <button class="btn primary" type="button" id="svNext" disabled>Siguiente</button>
        <button class="btn" type="button" id="svPlay" disabled>Verlo entero</button>
      </div>`;
    el.appendChild(box);
    const $ = (id) => box.querySelector(`#${id}`);
    const v = { st: Q.solved(), moves: [], i: 0, start: Q.solved(), busy: false, timer: 0 };
    const draw = () => {
      $('svStage').innerHTML = Q.draw(v.st, { label: 'El Square-1 ahora', width: 420 });
      $('svSlash').disabled = !Q.sliceable(v.st);
      $('svSlash').title = Q.sliceable(v.st) ? '' : 'Ahora no se puede: una esquina está en medio del corte';
      $('svMoves').querySelectorAll('[data-i]').forEach((b) => { const k = Number(b.dataset.i); b.classList.toggle('done', k < v.i); b.classList.toggle('now', k === v.i); });
      $('svPrev').disabled = v.i === 0 || !v.moves.length;
      $('svNext').disabled = v.i >= v.moves.length;
      $('svPlay').disabled = v.i >= v.moves.length;
      box.dataset.state = JSON.stringify(v.st);
    };
    // One move on screen: each layer turns round its centre, or the right half flashes for /; then the new state.
    function animate(m, back, done) {
      const svg = $('svStage').querySelector('svg');
      const after = () => { done(); draw(); v.busy = false; };
      v.busy = true;
      if (still() || !svg) { after(); return; }
      if (m === '/') {
        svg.classList.add('sv-slash');
        setTimeout(after, 260);
        return;
      }
      const sign = back ? -1 : 1;
      svg.querySelectorAll('.sq1-layer').forEach((g) => {
        const n = g.dataset.face === 'U' ? m.x : m.y;
        g.style.transition = 'transform .28s ease';
        g.style.transform = `rotate(${sign * n * 30}deg)`;
      });
      setTimeout(after, 300);
    }
    function doMove(m, back) {
      const apply = () => {
        if (m === '/') v.st = Q.slash(v.st);
        else v.st = Q.turn(v.st, back ? -m.x : m.x, back ? -m.y : m.y);
      };
      if (m === '/' && !Q.sliceable(v.st)) return false;
      animate(m, back, apply);
      return true;
    }
    box.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-sv]');
      if (!b || v.busy) return;
      const t = b.dataset.sv;
      const m = t === '/' ? '/' : { x: Number(t.split(',')[0]), y: Number(t.split(',')[1]) };
      if (doMove(m, false)) $('svSay').innerHTML = say(m);
    });
    $('svReset').addEventListener('click', () => { clearInterval(v.timer); v.st = Q.solved(); v.moves = []; v.i = 0; $('svMoves').innerHTML = ''; $('svSay').textContent = 'Resuelto.'; draw(); });
    // The player.
    function load() {
      clearInterval(v.timer);
      const txt = $('svAlg').value.trim();
      $('svErr').textContent = '';
      if (!txt) { v.moves = []; v.i = 0; $('svMoves').innerHTML = ''; draw(); return; }
      let moves;
      try { moves = Q.parse(txt); } catch (e) { $('svErr').textContent = 'No lo entiendo: escríbelo como (1,0) / (-1,2) / …'; return; }
      const fromCase = box.querySelector('input[name="svFrom"]:checked').value === 'case';
      let start;
      try { start = fromCase ? Q.apply(Q.solved(), Q.invert(txt)) : Q.solved(); Q.apply(start, txt); } catch (e) { $('svErr').textContent = 'Así no se puede hacer: en algún / una esquina queda en medio del corte.'; return; }
      v.moves = moves; v.i = 0; v.start = start; v.st = start;
      $('svMoves').innerHTML = moves.map((m, k) => `<span data-i="${k}" class="sv-mv m">${m === '/' ? '/' : `(${m.x},${m.y})`}</span>`).join(' ');
      $('svSay').innerHTML = fromCase ? 'Este es el caso que resuelve. Dale a «Siguiente».' : 'Desde resuelto. Dale a «Siguiente».';
      draw();
    }
    $('svAlg').addEventListener('change', load);
    $('svAlg').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); load(); } });
    box.querySelectorAll('input[name="svFrom"]').forEach((r) => r.addEventListener('change', load));
    const next = () => {
      if (v.busy || v.i >= v.moves.length) return false;
      const m = v.moves[v.i];
      doMove(m, false);
      $('svSay').innerHTML = say(m) + (v.i === v.moves.length - 1 ? ' Fin del algoritmo.' : '');
      v.i++;
      return true;
    };
    $('svNext').addEventListener('click', next);
    $('svPrev').addEventListener('click', () => {
      if (v.busy || !v.i) return;
      v.i--;
      const m = v.moves[v.i];
      doMove(m, true);
      $('svSay').innerHTML = `Deshecho: ${say(m)}`;
    });
    $('svPlay').addEventListener('click', () => {
      clearInterval(v.timer);
      next();
      v.timer = setInterval(() => { if (!v.busy && !next()) clearInterval(v.timer); else if (v.i >= v.moves.length) clearInterval(v.timer); }, still() ? 400 : 650);
    });
    draw();
  }
  root.Sq1View = { mount };
})(window);
