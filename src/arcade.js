function createArcade(playAgain, scores) {
  let screen = 0;
  let delayed;
  let checking = false;
  const trophy = $('#trophy');
  const dialog = $('#arcade');
  const heading = $('#boardTitle');
  const entry = $('#entry');
  const standings = $('#standings');
  const message = $('#boardMessage');
  const replay = $('#replay');
  const save = $('#saveScore');
  const close = $('#closeBoard');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let selected = 0;
  let points;
  let returnFocus;

  function select(index) {
    selected = (index + 3) % 3;
    letters[selected].focus({ preventScroll: true });
  }

  function change(index, step) {
    select(index);
    const letter = letters[index];
    letter.textContent = alphabet[(alphabet.indexOf(letter.textContent) + (step % 26) + 26) % 26];
  }

  function makeSlot(index) {
    const slot = document.createElement('div');
    const letter = document.createElement('button');
    function arrow(step) {
      const button = document.createElement('button');
      button.setAttribute('aria-label', (step > 0 ? 'Next' : 'Previous') + ' letter ' + (index + 1));
      button.onclick = () => change(index, step);
      return button;
    }
    letter.onfocus = () => (selected = index);
    letter.onclick = () => select(index);
    // Keep a fast swipe from starting browser scrolling and swallowing the next tap.
    letter.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    let origin;
    const position = (e) => document.body.classList.contains('rotated') ? -e.clientX : e.clientY;
    letter.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      letter.setPointerCapture(e.pointerId);
      origin = position(e);
      select(index);
    };
    letter.onpointermove = (e) => {
      if (!e.isPrimary || !letter.hasPointerCapture(e.pointerId)) return;
      const delta = position(e) - origin;
      const steps = Math.trunc(delta / Math.max(14, letter.clientHeight * 0.45));
      if (steps) {
        change(index, steps);
        origin = position(e);
      }
    };
    slot.append(arrow(-1), letter, arrow(1));
    $('#letters').append(slot);
    return letter;
  }
  const letters = [0, 1, 2].map(makeSlot);

  function show(editing, notice = '') {
    message.textContent = notice;
    entry.hidden = !editing;
    replay.hidden = standings.hidden = editing;
    if (!dialog.open) {
      returnFocus = editing ? $('#start') : trophy;
      dialog.showModal();
    }
    if (editing) select(0);
    else close.focus({ preventScroll: true });
  }

  // Build the ten fixed rows once. Scores and names are always plain text.
  standings.innerHTML = '<li><span></span><span></span><span></span></li>'.repeat(10);
  function results({ rows, highlight, notice }) {
    heading.textContent = 'Top 10';
    for (const [i, row] of [...standings.children].entries()) {
      if (i === highlight) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
      const [rank, initials, score] = row.children;
      rank.textContent = i + 1;
      initials.textContent = rows[i]?.initials ?? '–––';
      score.textContent = rows[i]?.score ?? '–';
    }
    show(false, notice);
  }

  // Changing screens invalidates any outstanding read or save.
  function leave() {
    screen++;
    checking = save.disabled = false;
  }

  function notify(text) {
    if (round.state === 'over' || round.state === 'idle') statusDisplay.textContent = text;
  }

  async function openBoard(onlyDelayed = false) {
    if (onlyDelayed && (!delayed || checking || dialog.open || round.state !== 'over')) return;
    const token = ++screen;
    checking = false;
    const board = await scores.board(delayed);
    if (!board || token !== screen) return;
    delayed = null;
    if (!onlyDelayed || board.highlight >= 0) results(board);
  }

  async function offer(score) {
    if (!validScore(score)) return openBoard(true);
    const token = ++screen;
    checking = true;
    const board = await scores.board();
    if (token !== screen) return;
    checking = false;
    if (!board || !board.writable) return;
    if (!qualifies(board.rows, score)) return openBoard(true);
    points = score;
    heading.textContent = 'Your initials · ' + score;
    for (const letter of letters) letter.textContent = 'A';
    show(true);
  }

  async function submit() {
    if (entry.hidden || save.disabled) return;
    const initials = letters.map(letter => letter.textContent).join('');
    const token = screen;
    const active = () => token === screen && dialog.open;
    save.disabled = true;
    message.textContent = 'Saving…';
    const board = await scores.submit(initials, points, active);
    if (!active()) return;
    save.disabled = false;
    if (board?.rows) return results(board);
    dialog.close();
    if (!board) notify(scores.temporary ? 'Retrying · Keep this tab open' : 'Score queued · Retrying');
    else notify(board.error === 'rank' ? 'Score no longer qualifies' : 'Entry unavailable');
  }

  trophy.onclick = () => openBoard();
  scores.start?.((online) => {
    trophy.disabled = !online;
    trophy.title = online ? 'Top 10' : 'Scoreboard offline';
    trophy.setAttribute('aria-label', online ? 'Open Top 10' : trophy.title);
  }, (id, result) => {
    if (result.error === 'rank') notify('Score no longer qualifies');
    if (result.highlight >= 0) {
      delayed = id;
      openBoard(true);
    }
  });
  save.onclick = submit;
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (!dialog.open && !trophy.hidden) {
      leave();
      (returnFocus.disabled ? $('#start') : returnFocus).focus({ preventScroll: true });
      openBoard(true);
    }
  };
  replay.onclick = () => {
    dialog.close();
    playAgain();
  };
  dialog.onkeydown = (e) => {
    if (e.key === 'Enter' && e.repeat) return e.preventDefault();
    if (entry.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' && e.target !== close) {
      submit();
    } else if (e.key === 'ArrowLeft') select(selected - 1);
    else if (e.key === 'ArrowRight') select(selected + 1);
    else if (e.key === 'ArrowUp') change(selected, -1);
    else if (e.key === 'ArrowDown') change(selected, 1);
    else if (/^[a-z]$/i.test(e.key)) {
      letters[selected].textContent = e.key.toUpperCase();
      select(selected + 1);
    } else return;
    e.preventDefault();
  };
  return { trophy, dialog, offer, leave };
}
