let SONGS = [];
const decades = ["1960s","1970s","1980s","1990s","2000s","2010s","2020s"];

// UI refs
const ui = {
  // Views
  setupView: document.getElementById('setupView'),
  gameView: document.getElementById('gameView'),
  resultsView: document.getElementById('resultsView'),
  header: document.getElementById('appHeader'),
  // Setup controls
  chips: document.getElementById('decade-chips'),
  p1Name: document.getElementById('p1Name'),
  p2Name: document.getElementById('p2Name'),
  twoPlayer: document.getElementById('twoPlayer'),
  unique: document.getElementById('uniqueMode'),
  showClue: document.getElementById('showClue'),
  timed: document.getElementById('timedMode'),
  timerChoices: document.getElementById('timerChoices'),
  start: document.getElementById('startBtn'),
  // Game controls
  reveal: document.getElementById('revealBtn'),
  correct: document.getElementById('correctBtn'),
  skip: document.getElementById('skipBtn'),
  next: document.getElementById('nextBtn'),
  reset: document.getElementById('resetBtn'),
  // Content
  trigger: document.getElementById('trigger'),
  clue: document.getElementById('clue'),
  title: document.getElementById('title'),
  meta: document.getElementById('meta'),
  revealBox: document.getElementById('revealBox'),
  timer: document.getElementById('timer'),
  round: document.getElementById('round'),
  roundLimit: document.getElementById('roundLimit'),
  remaining: document.getElementById('remaining'),
  ytLink: document.getElementById('ytLink'),
  p1Wrap: document.getElementById('p1Wrap'),
  p2Wrap: document.getElementById('p2Wrap'),
  p1Score: document.getElementById('p1Score'),
  p2Score: document.getElementById('p2Score'),
  p1Label: document.getElementById('p1Label'),
  p2Label: document.getElementById('p2Label'),
  // Results
  finalSummary: document.getElementById('finalSummary'),
  historyList: document.getElementById('historyList'),
  playAgain: document.getElementById('playAgainBtn'),
  // Footer tip
  footerTip: document.getElementById('footerTip'),
  // Misc
  body: document.body,
  gameOver: document.getElementById('gameOver')
};

// State
let state = {
  pool: [],
  usedIds: new Set(),
  current: null,
  round: 0,
  roundLimit: 10,
  p1: 0,
  p2: 0,
  timeLen: 30,
  timeLeft: 30,
  timerHandle: null,
  twoPlayer: false,
  currentPlayer: 1,
  ended: false,
  history: [],
  names: {p1: 'Player 1', p2: 'Player 2'},
  audioCtx: null,
  showClueSetting: false, // snapshot
  timedSetting: false,    // snapshot
  uniqueSetting: true,    // snapshot
  decadeFilter: [],       // snapshot
  timedOut: false
};

function renderChips(){
  ui.chips.innerHTML = '';
  decades.forEach(d => {
    const chip = document.createElement('button');
    chip.className = 'chip active';
    chip.textContent = d;
    chip.dataset.decade = d;
    chip.onclick = () => chip.classList.toggle('active');
    ui.chips.appendChild(chip);
  });
}

function setPlayerTheme(){
  if (!state.twoPlayer){ 
    ui.body.className = 'theme-neutral';
    ui.p1Wrap.classList.add('active');
    ui.p2Wrap.classList.remove('active');
    return; 
  }
  if (state.currentPlayer === 1){
    ui.body.className = 'theme-p1';
    ui.p1Wrap.classList.add('active');
    ui.p2Wrap.classList.remove('active');
  } else {
    ui.body.className = 'theme-p2';
    ui.p1Wrap.classList.remove('active');
    ui.p2Wrap.classList.add('active');
  }
}

function getActiveDecadesFromSetup(){
  return Array.from(ui.chips.querySelectorAll('.chip.active')).map(c => c.dataset.decade);
}

function updatePool(){
  const actives = state.decadeFilter.length ? state.decadeFilter : decades;
  let base = SONGS.filter(s => actives.includes(s.decade));
  let pool = base;
  if (state.uniqueSetting){
    pool = base.filter(s => !state.usedIds.has(idOf(s)));
    if (pool.length === 0 && base.length > 0){
      // We exhausted the unique set; start a fresh cycle
      state.usedIds = new Set();
      pool = base.slice();
    }
  }
  state.pool = shuffle(pool);
  ui.remaining.textContent = state.pool.length;
}

function idOf(s){return `${s.song}__${s.artist}__${s.year}`;}

function shuffle(a){
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickNext(){
  // Clear any previous reveal/fields before selecting
  ui.title.textContent = '';
  ui.meta.textContent = '';
  ui.ytLink.href = '#';
  ui.ytLink.style.display = 'none';
  ui.revealBox.hidden = true;
  if (state.ended) return;
  if (state.round >= state.roundLimit){
    endGame();
    return;
  }
  if (state.pool.length === 0){
    updatePool();
    if (state.pool.length === 0){
      ui.trigger.textContent = 'No songs available with current filters.';
      hardHideTimer();
      return;
    }
  }
  state.current = state.pool.pop();
  if (state.uniqueSetting) state.usedIds.add(idOf(state.current));
  ui.remaining.textContent = state.pool.length;
  state.round += 1;
  ui.round.textContent = state.round;
  state.timedOut = false;
  ui.correct.disabled = false;
  ui.trigger.textContent = '“' + state.current.trigger + '”';
  ui.clue.textContent = state.showClueSetting ? state.current.clue : '';
  ui.title.textContent = '';
  ui.meta.textContent = '';
  ui.ytLink.href = '#';
  ui.ytLink.style.display = 'none';
  ui.revealBox.hidden = true;
  if (state.timedSetting){ startTimer(); } else { hardHideTimer(); }
}

function reveal(){
  if (!state.current) return;
  ui.title.textContent = `${state.current.song} — ${state.current.artist}`;
  ui.meta.textContent = `${state.current.year} • ${state.current.decade}`;
  const query = encodeURIComponent(`${state.current.song} ${state.current.artist}`);
  ui.ytLink.href = `https://www.youtube.com/results?search_query=${query}`;
  ui.ytLink.style.display = 'inline-block';
  ui.revealBox.hidden = false;
}

function addScore(){
  if (state.timedOut) return;
  const scorer = state.twoPlayer ? (state.currentPlayer === 1 ? 'p1' : 'p2') : 'p1';
  state[scorer] += 1;
  if (scorer === 'p1') ui.p1Score.textContent = state.p1; else ui.p2Score.textContent = state.p2;
  pushHistory('correct');
  advanceTurn();
  pickNext();
}

function skip(){
  pushHistory('skip');
  advanceTurn();
  pickNext();
}

function pushHistory(result){
  const who = state.twoPlayer ? (state.currentPlayer === 1 ? state.names.p1 : state.names.p2) : 'Solo';
  if (state.current){
    state.history.push({
      round: state.round,
      player: who,
      song: state.current.song,
      artist: state.current.artist,
      year: state.current.year,
      result
    });
  }
}

function advanceTurn(){
  if (!state.twoPlayer) return;
  state.currentPlayer = state.currentPlayer === 1 ? 2 : 1;
  setPlayerTheme();
}

function startGame(){
  // Snapshot settings
  state.names.p1 = ui.p1Name.value.trim() || 'Player 1';
  state.names.p2 = ui.p2Name.value.trim() || 'Player 2';
  state.twoPlayer = ui.twoPlayer.checked;
  state.showClueSetting = ui.showClue.checked;
  state.timedSetting = ui.timed.checked;
  state.uniqueSetting = ui.unique.checked;
  state.decadeFilter = getActiveDecadesFromSetup();
  state.currentPlayer = 1;
  state.p1 = 0; state.p2 = 0;
  ui.p1Score.textContent = '0';
  ui.p2Score.textContent = '0';
  ui.p1Label.textContent = (state.twoPlayer ? state.names.p1 : 'Score') + ':';
  ui.p2Label.textContent = state.names.p2 + ':';
  ui.p2Wrap.classList.toggle('hidden', !state.twoPlayer);

  const lenEl = document.querySelector('input[name="gameLen"]:checked');
  state.roundLimit = lenEl ? parseInt(lenEl.value, 10) : 10;
  ui.roundLimit.textContent = state.roundLimit.toString();
  ui.round.textContent = '0';
  ui.gameOver.classList.add('hidden');
  state.history = [];
  setPlayerTheme();

  if (state.timedSetting){
    const tEl = document.querySelector('input[name="timerLen"]:checked');
    state.timeLen = tEl ? parseInt(tEl.value, 10) : 30;
    ui.timer.hidden = false;
    ui.timer.style.display = 'inline-block';
  } else {
    hardHideTimer();
  }

  updatePool();

  // Switch views
  ui.setupView.classList.add('hidden'); ui.setupView.classList.remove('active');
  ui.resultsView.classList.add('hidden'); ui.resultsView.classList.remove('active');
  ui.gameView.classList.remove('hidden'); ui.gameView.classList.add('active');
  ui.header.classList.add('hidden');          // keep header hidden in game
  ui.footerTip.style.display = 'none';
  ui.reset.classList.remove('hidden');
  ui.body.classList.add('reset-visible');

  initAudio();
  pickNext();
}

function playAgainSameSettings(){
  state.ended = false;
  state.current = null;
  // Do not reset usedIds if unique mode is on; keep it growing
  state.round = 0;
  state.p1 = 0; state.p2 = 0;
  state.history = [];
  ui.p1Score.textContent = '0';
  ui.p2Score.textContent = '0';
  ui.round.textContent = '0';
  ui.roundLimit.textContent = state.roundLimit.toString();
  // Keep same snapshots (twoPlayer, clues, timer, decades, unique)
  setPlayerTheme();
  if (state.timedSetting){
    ui.timer.hidden = false;
    ui.timer.style.display = 'inline-block';
  } else {
    hardHideTimer();
  }
  updatePool();
  if (state.pool.length === 0){ updatePool(); }
  // Switch to game (header stays hidden)
  ui.resultsView.classList.add('hidden'); ui.resultsView.classList.remove('active');
  ui.gameView.classList.remove('hidden'); ui.gameView.classList.add('active');
  ui.header.classList.add('hidden');
  ui.reset.classList.remove('hidden');
  ui.body.classList.add('reset-visible');
  pickNext();
}

function endGame(){
  state.ended = true;
  hardHideTimer();
  const winnerText = state.twoPlayer
    ? (state.p1 > state.p2 ? `${state.names.p1} wins!` : (state.p2 > state.p1 ? `${state.names.p2} wins!` : 'It\'s a tie!'))
    : `Final score: ${state.p1}`;
  ui.finalSummary.innerHTML = `<p><strong>Game Over.</strong> ${winnerText}</p>
    <p>${state.names.p1}: ${state.p1} — ${state.names.p2}: ${state.p2}</p>`;
  ui.historyList.innerHTML = '';
  state.history.forEach(h => {
    const li = document.createElement('li');
    li.textContent = `Round ${h.round}: ${h.player} — ${h.song} (${h.artist}, ${h.year}) — ${h.result}`;
    ui.historyList.appendChild(li);
  });
  ui.gameView.classList.add('hidden'); ui.gameView.classList.remove('active');
  ui.resultsView.classList.remove('hidden'); ui.resultsView.classList.add('active');
  // Keep header hidden on results per request
  ui.header.classList.add('hidden');
  ui.footerTip.style.display = 'none';
  ui.reset.classList.remove('hidden');
  ui.body.classList.add('reset-visible');
}

function resetConfirm(){
  if (confirm('Reset the current game and return to setup?')){
    reset();
  }
}

function reset(){
  hardHideTimer();
  state = {
    pool:[],usedIds:new Set(),current:null,round:0,roundLimit:10,
    p1:0,p2:0,timeLen:30,timeLeft:30,timerHandle:null,
    twoPlayer:false,currentPlayer:1,ended:false,history:[],
    names:{p1:'Player 1',p2:'Player 2'},audioCtx:null,
    showClueSetting:false,timedSetting:false,uniqueSetting:true,decadeFilter:[],timedOut:false
  };
  ui.round.textContent = '0';
  ui.roundLimit.textContent = '0';
  ui.remaining.textContent = '0';
  ui.trigger.textContent = 'Trigger line will appear here';
  ui.clue.textContent = '';
  ui.title.textContent = '';
  ui.meta.textContent = '';
  ui.ytLink.href = '#';
  ui.ytLink.style.display = 'none';
  ui.revealBox.hidden = true;
  ui.gameOver.classList.add('hidden');
  ui.p1Score.textContent = '0';
  ui.p2Score.textContent = '0';
  ui.p2Wrap.classList.add('hidden');
  ui.p1Label.textContent = 'Score:';
  // Back to setup
  ui.gameView.classList.add('hidden'); ui.gameView.classList.remove('active');
  ui.resultsView.classList.add('hidden'); ui.resultsView.classList.remove('active');
  ui.setupView.classList.remove('hidden'); ui.setupView.classList.add('active');
  ui.header.classList.remove('hidden');
  ui.footerTip.style.display = 'block';
  ui.reset.classList.add('hidden');
  ui.body.classList.remove('reset-visible');
  ui.body.className = 'theme-neutral';
  renderChips();
  updatePool();
}

function startTimer(){
  hardHideTimer(false); // make visible for timed
  state.timeLeft = state.timeLen;
  ui.timer.textContent = state.timeLeft;
  if (state.timerHandle){ clearInterval(state.timerHandle); }
  state.timerHandle = setInterval(()=>{
    state.timeLeft -= 1;
    ui.timer.textContent = state.timeLeft;
    if (state.timeLeft <= 0){
      stopTimer();
      buzz();
      state.timedOut = true;
      ui.correct.disabled = true;
      reveal();
    }
  }, 1000);
}

function stopTimer(){
  if (state.timerHandle){ clearInterval(state.timerHandle); state.timerHandle = null; }
}

function hardHideTimer(forceHide=true){
  stopTimer();
  if (forceHide){
    ui.timer.hidden = true;
    ui.timer.style.display = 'none';
  } else {
    ui.timer.hidden = false;
    ui.timer.style.display = 'inline-block';
  }
}

// WebAudio buzzer
function initAudio(){
  try{
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }catch(e){ state.audioCtx = null; }
}
function buzz(){
  if (!state.audioCtx) return;
  const ctx = state.audioCtx;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = 440;
  g.gain.value = 0.2;
  o.connect(g).connect(ctx.destination);
  o.start();
  setTimeout(()=>{ o.stop(); }, 300);
}

async function loadSongs(){
  const res = await fetch('songs.json');
  SONGS = await res.json();
  renderChips();
  updatePool();
}

function bind(){
  ui.start.onclick = startGame;
  ui.next.onclick = ()=>{ advanceTurn(); pickNext(); };
  ui.reveal.onclick = reveal;
  ui.correct.onclick = addScore;
  ui.skip.onclick = skip;
  ui.reset.onclick = resetConfirm;
  ui.playAgain.onclick = playAgainSameSettings;

  ui.timed.onchange = () => {
    ui.timerChoices.classList.toggle('disabled', !ui.timed.checked);
  };

  ui.p2Name.addEventListener('input', ()=>{
    const hasName = ui.p2Name.value.trim().length > 0;
    if (hasName) ui.twoPlayer.checked = true;
  });

  ui.twoPlayer.addEventListener('change', ()=>{
    if (!ui.twoPlayer.checked){
      ui.p2Name.value = '';
    }
  });

  // Extra guards: hide timer on orientation/visibility changes if non-timed
  ['visibilitychange','orientationchange','resize'].forEach(ev => {
    window.addEventListener(ev, ()=>{
      if (!state.timedSetting) hardHideTimer();
    });
  });
}

if ('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js');
  });
}

bind();
loadSongs();
