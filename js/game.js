/* ================= STATE ================= */
const WORDSET = new Set(WORDS);
const ROWS = 6, COLS = 5;
let answer = "";
let row = 0, col = 0;
let grid = [];
let finished = false;
let revealing = false;

let stats = { played: 0, won: 0, streak: 0, best: 0 };
// in-memory only; resets on reload

const boardEl = document.getElementById("board");
const kbEl = document.getElementById("keyboard");
const toastEl = document.getElementById("toast");
const overlay = document.getElementById("overlay");

/* ================= BUILD UI ================= */
function buildBoard() {
  boardEl.innerHTML = "";
  for (let r = 0; r < ROWS; r++) {
    const rowEl = document.createElement("div");
    rowEl.className = "row";
    for (let c = 0; c < COLS; c++) {
      const t = document.createElement("div");
      t.className = "tile";
      rowEl.appendChild(t);
    }
    boardEl.appendChild(rowEl);
  }
}

/* backspace icon: outlined keycap arrow with an × inside */
const DELETE_ICON = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7z"/>
    <line x1="12.5" y1="9.5" x2="17.5" y2="14.5"/>
    <line x1="17.5" y1="9.5" x2="12.5" y2="14.5"/>
  </svg>`;

const KB_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
function buildKeyboard() {
  kbEl.innerHTML = "";
  KB_ROWS.forEach((letters, i) => {
    const r = document.createElement("div");
    r.className = "krow";
    if (i === 2) r.appendChild(makeKey("ENTER", "enter", true));
    for (const ch of letters) r.appendChild(makeKey(ch.toUpperCase(), ch));
    if (i === 2) r.appendChild(makeKey(DELETE_ICON, "back", true, true));
    kbEl.appendChild(r);
  });
}
function makeKey(label, val, wide, isHTML) {
  const b = document.createElement("button");
  b.className = "key" + (wide ? " wide" : "");
  if (isHTML) b.innerHTML = label;
  else b.textContent = label;
  b.dataset.key = val;
  b.setAttribute("aria-label", val === "back" ? "Delete" : label);
  b.addEventListener("click", () => handleKey(val));
  return b;
}

/* ================= GAME FLOW ================= */
function newGame() {
  answer = WORDS[Math.floor(Math.random() * WORDS.length)];
  row = 0; col = 0;
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(""));
  finished = false; revealing = false;
  buildBoard();
  document.querySelectorAll(".key").forEach(k => k.classList.remove("correct", "present", "absent"));
  document.getElementById("btnNew").classList.remove("visible");
  overlay.classList.remove("show");
}

function tileAt(r, c) { return boardEl.children[r].children[c]; }

function handleKey(k) {
  if (finished || revealing) {
    if (finished && k === "enter") startNext();
    return;
  }
  if (k === "back") {
    if (col > 0) {
      col--;
      grid[row][col] = "";
      const t = tileAt(row, col);
      t.textContent = "";
      t.classList.remove("filled");
    }
  } else if (k === "enter") {
    submitGuess();
  } else if (/^[a-z]$/.test(k)) {
    if (col < COLS) {
      grid[row][col] = k;
      const t = tileAt(row, col);
      t.textContent = k;
      t.classList.add("filled");
      col++;
    }
  }
}

function submitGuess() {
  const guess = grid[row].join("");
  const rowEl = boardEl.children[row];
  if (guess.length < COLS) { shake(rowEl, "Not enough letters"); return; }
  if (!WORDSET.has(guess)) { shake(rowEl, "Not in word list"); return; }

  const result = scoreGuess(guess, answer);
  revealing = true;

  result.forEach((res, i) => {
    const t = tileAt(row, i);
    setTimeout(() => {
      t.classList.add("reveal");
      setTimeout(() => t.classList.add(res), 275); // mid-flip color swap
    }, i * 260);
  });

  setTimeout(() => {
    result.forEach((res, i) => paintKey(guess[i], res));
    revealing = false;

    if (guess === answer) {
      finished = true;
      winAnimation();
      endGame(true);
    } else if (row === ROWS - 1) {
      finished = true;
      endGame(false);
    } else {
      row++; col = 0;
    }
  }, COLS * 260 + 320);
}

function scoreGuess(guess, ans) {
  const res = Array(COLS).fill("absent");
  const remaining = {};
  for (let i = 0; i < COLS; i++) {
    if (guess[i] === ans[i]) res[i] = "correct";
    else remaining[ans[i]] = (remaining[ans[i]] || 0) + 1;
  }
  for (let i = 0; i < COLS; i++) {
    if (res[i] === "correct") continue;
    if (remaining[guess[i]] > 0) { res[i] = "present"; remaining[guess[i]]--; }
  }
  return res;
}

const KEY_RANK = { absent: 0, present: 1, correct: 2 };
function paintKey(letter, res) {
  const k = kbEl.querySelector(`[data-key="${letter}"]`);
  if (!k) return;
  const cur = ["correct", "present", "absent"].find(c => k.classList.contains(c));
  if (!cur || KEY_RANK[res] > KEY_RANK[cur]) {
    k.classList.remove("correct", "present", "absent");
    k.classList.add(res);
  }
}

function shake(rowEl, msg) {
  rowEl.classList.add("shake");
  setTimeout(() => rowEl.classList.remove("shake"), 600);
  toast(msg);
}

let toastTimer;
function toast(msg, ms = 1400) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
}

function winAnimation() {
  for (let i = 0; i < COLS; i++) {
    const t = tileAt(row, i);
    setTimeout(() => t.classList.add("dance"), i * 90);
  }
  confetti();
}

function confetti() {
  const colors = ["#588157", "#d8a13a", "#a63a2b", "#1c1a17", "#76716a"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("div");
    p.className = "confetti";
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = 1.6 + Math.random() * 1.6 + "s";
    p.style.animationDelay = Math.random() * .4 + "s";
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 3600);
  }
}

const PRAISE = ["Genius!", "Magnificent!", "Impressive!", "Splendid!", "Great!", "Phew!"];
function endGame(won) {
  stats.played++;
  if (won) {
    stats.won++;
    stats.streak++;
    stats.best = Math.max(stats.best, stats.streak);
  } else {
    stats.streak = 0;
  }
  updateScoreline();

  document.getElementById("cardKicker").textContent = won ? "Final Edition" : "Correction";
  document.getElementById("cardTitle").textContent = won ? PRAISE[row] : "So close.";
  document.getElementById("cardAnswer").innerHTML = won
    ? `Solved in ${row + 1} ${row === 0 ? "guess" : "guesses"} — the word was <strong>${answer}</strong>.`
    : `The word was <strong>${answer}</strong>. There's always the next one.`;
  document.getElementById("cPlayed").textContent = stats.played;
  document.getElementById("cWinPct").textContent = winPct() + "%";
  document.getElementById("cStreak").textContent = stats.streak;
  document.getElementById("cBest").textContent = stats.best;

  document.getElementById("btnNew").classList.add("visible");
  setTimeout(() => overlay.classList.add("show"), won ? 1100 : 700);
}

function winPct() {
  return stats.played ? Math.round((stats.won / stats.played) * 100) : 0;
}
function updateScoreline() {
  document.getElementById("statPlayed").textContent = stats.played;
  document.getElementById("statWinPct").textContent = winPct() + "%";
  document.getElementById("statStreak").textContent = stats.streak;
  document.getElementById("statBest").textContent = stats.best;
}

function startNext() {
  newGame();
}

/* ================= EVENTS ================= */
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Enter") handleKey("enter");
  else if (e.key === "Backspace") handleKey("back");
  else if (/^[a-zA-Z]$/.test(e.key)) handleKey(e.key.toLowerCase());
});
document.getElementById("btnNew").addEventListener("click", startNext);
document.getElementById("btnNext").addEventListener("click", startNext);
document.getElementById("btnClose").addEventListener("click", () => overlay.classList.remove("show"));
overlay.addEventListener("click", e => { if (e.target === overlay) overlay.classList.remove("show"); });

/* ================= INIT ================= */
document.getElementById("dateline-date").textContent =
  new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
buildKeyboard();
newGame();
