// QUOTES — loaded from quotes.json
document.addEventListener('click', function startBGM() {
    document.getElementById('bgm').play();
    document.removeEventListener('click', startBGM);
}, { once: true });
let QUOTES = {};

fetch('quotes.json')
    .then(r => r.json())
    .then(data => { QUOTES = data; });

function randomQuote(key) {
    const list = QUOTES[key];
    if (!list || !list.length) return '';
    return list[Math.floor(Math.random() * list.length)];
}

// CONSTANTS
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

function rankLabel(r) {
    if (r === 1)  return 'A';
    if (r === 11) return 'J';
    if (r === 12) return 'Q';
    if (r === 13) return 'K';
    return r;
}
function suitSymbol(s) {
    if (s === 'hearts')   return '♥';
    if (s === 'diamonds') return '♦';
    if (s === 'clubs')    return '♣';
    if (s === 'spades')   return '♠';
}
function isRed(suit) {
    return suit === 'hearts' || suit === 'diamonds';
}

// STATES
let state = {
    stock:       [],
    waste:       [],
    foundations: [[], [], [], []],
    tableau:     [[], [], [], [], [], [], []]
};

let score   = 0;
let moves   = 0;
let seconds = 0;
let timerId = null;
let history = [];  // undo stack

//DRAG STATE 
let dragCard   = null;
let dragSource = null;  // 'tableau' | 'waste' | 'foundation'
let dragCol    = null;
let dragIndex  = null;
let dragGhost  = document.getElementById('drag-ghost');

// SCREEN SWITHING
function showScreen(id) {
    document.querySelectorAll('[id^="screen-"]').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
}

// DECK SETUP
function createDeck() {
    let deck = [];
    for (let s of SUITS)
        for (let r of RANKS)
            deck.push({ suit: s, rank: r, faceUp: false });
    return deck;
}

function shuffle(deck) {
    for (let i = deck.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
}

function deal(deck) {
    for (let col = 0; col < 7; col++) {
        for (let row = 0; row <= col; row++) {
            let card = deck.pop();
            card.faceUp = (row === col);
            state.tableau[col].push(card);
        }
    }
    state.stock = deck;
}

// START GAME
function startGame() {

      state = {
        stock:       [],
        waste:       [],
        foundations: [[], [], [], []],
        tableau:     [[], [], [], [], [], [], []]
    };
    score = 0; moves = 0; seconds = 0;
    history = [];

    let deck = createDeck();
    shuffle(deck);
    deal(deck);

    showScreen('screen-game');
    updateHUD();
    document.getElementById('quote-bar').textContent = '';
    render();
    startTimer();

}

// TIMER
function startTimer() {
    clearInterval(timerId);
    timerId = setInterval(() => {
        seconds++;
        let m = Math.floor(seconds / 60);
        let s = String(seconds % 60).padStart(2, '0');
        document.getElementById('timer-display').textContent = m + ':' + s;
    }, 1000);
}

// SCORE
function addScore(n) {
    let old = score;
    score = Math.max(0, score + n);

    if (n > 0) showQuote('scoreUp');
    else if (n < 0 && score > 0) showQuote('scoreDown');

    if (score === 0 && old > 0) showQuote('scoreZero');

    updateHUD();
}

function updateHUD() {
    document.getElementById('score').textContent = score;
    document.getElementById('moves').textContent = moves;
}

// QUOTE BAR 
let quoteTimer = null;
function showQuote(key) {
    const el = document.getElementById('quote-bar');
    el.textContent = randomQuote(key);
    el.classList.add('active');
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(() => {
        el.classList.remove('active');
        el.textContent = '';
    }, 2000);
}

//  TOAST 
let toastTimer = null;
function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

// RENDER 
function render() {
    renderStock();
    renderWaste();
    renderFoundations();
    renderTableau();
}

function makeCardEl(card) {
    const div = document.createElement('div');
    div.classList.add('card');

    if (!card.faceUp) {
        div.classList.add('face-down');
        return div;
    }

    div.classList.add(isRed(card.suit) ? 'red' : 'black');
    const sym   = suitSymbol(card.suit);
    const label = rankLabel(card.rank);
    div.innerHTML = `
        <div class="card-top">${label} ${sym}</div>
        <div class="card-center">${sym}</div>
        <div class="card-bottom">${label} ${sym}</div>
    `;
    return div;
}

function renderStock() {
    const el = document.getElementById('stock');
    el.innerHTML = '';
    if (state.stock.length === 0) {
        el.innerHTML = '<span style="font-size:1.4rem;color:#1a2a3a">↺</span>';
    } else {
        const cardEl = makeCardEl({ faceUp: false });
        cardEl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:7px;cursor:pointer;';
        el.appendChild(cardEl);

        const cnt = document.createElement('span');
        cnt.style.cssText = 'position:absolute;bottom:3px;right:5px;font-size:0.55rem;color:#1e3050;';
        cnt.textContent = state.stock.length;
        el.appendChild(cnt);
    }
    el.onclick = handleStockClick;
}

function renderWaste() {
    const el = document.getElementById('waste');
    el.innerHTML = '';
    el.style.height = '';

    if (state.waste.length === 0) {
        el.innerHTML = '<span style="font-size:0.5rem;color:#1a2a3a;letter-spacing:1px">empty</span>';
        return;
    }

    const visible = state.waste.slice(-3);
    visible.forEach((card, i) => {
        const cardEl = makeCardEl({ ...card, faceUp: true });
        cardEl.style.position = 'absolute';
        cardEl.style.top = (i * 16) + 'px';
        cardEl.style.zIndex = i + 1;

        if (i === visible.length - 1) {
            cardEl.addEventListener('mousedown', (e) => {
                onMouseDown(e, card, 'waste', null, state.waste.indexOf(card));
            });
        }
        el.appendChild(cardEl);
    });
    el.style.height = (100 + (visible.length - 1) * 16) + 'px';
}

function renderFoundations() {
    const suitOrder = ['hearts', 'diamonds', 'clubs', 'spades'];
    for (let fi = 0; fi < 4; fi++) {
        const el   = document.getElementById('f' + fi);
        const pile = state.foundations[fi];
        el.innerHTML = '';
        el.style.height = '';

        if (pile.length === 0) {
            el.innerHTML = `<span style="font-size:1.4rem;opacity:0.15">${suitSymbol(suitOrder[fi])}</span>`;
        } else {
            const top    = pile[pile.length - 1];
            const cardEl = makeCardEl({ ...top, faceUp: true });
            cardEl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:7px;cursor:default;';
            el.appendChild(cardEl);
        }
    }
}

function renderTableau() {
    for (let col = 0; col < 7; col++) {
        const colEl = document.getElementById('col-' + col);
        const pile  = state.tableau[col];

        const height = pile.length === 0 ? 110 : 100 + (pile.length - 1) * 30;
        colEl.style.height = height + 'px';

        // keep or make the bg div
        let bg = colEl.querySelector('.col-bg');
        if (!bg) {
            bg = document.createElement('div');
            bg.classList.add('col-bg');
            colEl.appendChild(bg);
        }
        bg.style.height = height + 'px';
        bg.innerHTML    = pile.length === 0 ? '♔' : '';

        // remove old cards
        colEl.querySelectorAll('.card').forEach(c => c.remove());

        pile.forEach((card, index) => {
            const cardEl = makeCardEl(card);
            cardEl.style.top    = (index * 30) + 'px';
            cardEl.style.left   = '0';
            cardEl.style.zIndex = index + 1;

            if (card.faceUp) {
                cardEl.addEventListener('mousedown', (e) => {
                    onMouseDown(e, card, 'tableau', col, index);
                });
            }
            colEl.appendChild(cardEl);
        });
    }
}

// STOCK CLICK 
function handleStockClick() {
    if (state.stock.length > 0) {
        const card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
    } else {
        while (state.waste.length > 0) {
            const card = state.waste.pop();
            card.faceUp = false;
            state.stock.push(card);
        }
    }
    moves++;
    updateHUD();
    render();
}

// DRAG Mouse Down
function onMouseDown(e, card, source, col, index) {
    e.preventDefault();

    dragCard   = card;
    dragSource = source;
    dragCol    = col;
    dragIndex  = index;

    // fill ghost with card content
    const sym   = suitSymbol(card.suit);
    const label = rankLabel(card.rank);
    const color = isRed(card.suit) ? '#e8566a' : '#b8ceee';
    dragGhost.innerHTML = `
        <div class="card-top"  style="color:${color}">${label} ${sym}</div>
        <div class="card-center" style="color:${color}">${sym}</div>
        <div class="card-bottom" style="color:${color}">${label} ${sym}</div>
    `;
    dragGhost.style.display = 'block';
    dragGhost.style.left    = (e.clientX - 36) + 'px';
    dragGhost.style.top     = (e.clientY - 20) + 'px';
}

// DRAG MouseMove
document.addEventListener('mousemove', (e) => {
    if (!dragCard) return;
    dragGhost.style.left = (e.clientX - 36) + 'px';
    dragGhost.style.top  = (e.clientY - 20) + 'px';
});

// DRAG Mouse Up
document.addEventListener('mouseup', (e) => {
    if (!dragCard) return;

    dragGhost.style.display = 'none';

    // hide ghost so elementFromPoint finds what is underneath
    const target = document.elementFromPoint(e.clientX, e.clientY);

    if (!target) { cancelDrag(); return; }

    // dropped on a tableau column
    const colEl = target.closest('.col');
    if (colEl) {
        const colIndex = parseInt(colEl.id.split('-')[1]);
        tryDropTableau(colIndex);
        return;
    }

    // dropped on a foundation
    const foundEl = target.closest('.found');
    if (foundEl) {
        const fi = parseInt(foundEl.dataset.fi);
        tryDropFoundation(fi);
        return;
    }

    showQuote('badMove');
    cancelDrag();
});

function cancelDrag() {
    dragCard = dragSource = dragCol = dragIndex = null;
    render();
}

// DROP ON TABLEAU
function tryDropTableau(targetCol) {
    if (canPlaceOnTableau(dragCard, targetCol)) {
        saveHistory();
        doMoveToTableau(dragCard, dragSource, dragCol, dragIndex, targetCol);
    } else {
        showToast(randomQuote('badMove'));
        cancelDrag();
    }
}

// DROP ON FOUNDATION 
function tryDropFoundation(fi) {
    if (canPlaceOnFoundation(dragCard, fi)) {
        saveHistory();
        doMoveToFoundation(dragCard, dragSource, dragCol, dragIndex, fi);
    } else {
        showToast(randomQuote('badMove'));
        cancelDrag();
    }
}

//  MOVE: TO TABLEAU 
function doMoveToTableau(card, source, sourceCol, sourceIndex, targetCol) {
    if (source === 'tableau') {
        const moving = state.tableau[sourceCol].splice(sourceIndex);
        // flip newly exposed card
        const col = state.tableau[sourceCol];
        if (col.length > 0 && !col[col.length - 1].faceUp) {
            col[col.length - 1].faceUp = true;
            addScore(5);
        }
        state.tableau[targetCol].push(...moving);
        addScore(3);

    } else if (source === 'waste') {
        state.waste.splice(sourceIndex, 1);
        state.tableau[targetCol].push(card);
        addScore(3);

    } else if (source === 'foundation') {
        state.foundations[sourceCol].pop();
        state.tableau[targetCol].push(card);
        addScore(-5);
    }

    moves++;
    dragCard = dragSource = dragCol = dragIndex = null;
    updateHUD();
    render();
}

//  MOVE: TO FOUNDATION
function doMoveToFoundation(card, source, sourceCol, sourceIndex, fi) {
    if (source === 'tableau') {
        state.tableau[sourceCol].pop();
        const col = state.tableau[sourceCol];
        if (col.length > 0 && !col[col.length - 1].faceUp) {
            col[col.length - 1].faceUp = true;
            addScore(5);
        }
        addScore(10);

    } else if (source === 'waste') {
        state.waste.splice(sourceIndex, 1);
        addScore(10);
    }

    state.foundations[fi].push(card);
    moves++;
    dragCard = dragSource = dragCol = dragIndex = null;
    updateHUD();
    render();
    checkWin();
}

// VALIDATION 
function canPlaceOnTableau(card, col) {
    const pile = state.tableau[col];
    if (pile.length === 0) return card.rank === 13;  // only King on empty
    const top = pile[pile.length - 1];
    if (!top.faceUp) return false;
    return isRed(card.suit) !== isRed(top.suit) && card.rank === top.rank - 1;
}

function canPlaceOnFoundation(card, fi) {
    const suitOrder = ['hearts', 'diamonds', 'clubs', 'spades'];
    if (card.suit !== suitOrder[fi]) return false;
    const pile = state.foundations[fi];
    if (pile.length === 0) return card.rank === 1;
    return card.rank === pile[pile.length - 1].rank + 1;
}

// UNDO 
function saveHistory() {
    history.push(JSON.parse(JSON.stringify({ state, score, moves })));
    if (history.length > 30) history.shift();
}

// WIN CHECK
function checkWin() {
    const won = state.foundations.every(p => p.length === 13);
    if (!won) return;

    clearInterval(timerId);
    const m = Math.floor(seconds / 60);
    const s = String(seconds % 60).padStart(2, '0');

    document.getElementById('win-quote').textContent = randomQuote('win');
    document.getElementById('win-stats').textContent =
        'score: ' + score + '  •  moves: ' + moves + '  •  time: ' + m + ':' + s;

    showScreen('screen-win');
}
function undoMove() {
    if (history.length === 0) { showToast('nothing to undo'); return; }
    const prev = history.pop();
    state = prev.state;
    score = prev.score;
    moves = prev.moves;
    updateHUD();
    render();
}


// SPACE GLITTER TRAIL
document.addEventListener('mousemove', (e) => {
    if (!dragCard) return;

    const dot = document.createElement('div');
    dot.style.cssText = `
        position: fixed;
        width: ${Math.random() * 4 + 2}px;
        height: ${Math.random() * 4 + 2}px;
        border-radius: 50%;
        background: ${['#f4c842','#5eb4ff','#e8566a','#fff'][Math.floor(Math.random()*4)]};
        left: ${e.clientX}px;
        top: ${e.clientY}px;
        pointer-events: none;
        z-index: 999;
        opacity: 1;
        transition: transform 0.6s ease, opacity 0.6s ease;
    `;
    document.body.appendChild(dot);
    setTimeout(() => {
        dot.style.transform = `translate(${Math.random()*20-10}px, ${Math.random()*20-10}px)`;
        dot.style.opacity = '0';
    }, 30);
    setTimeout(() => dot.remove(), 700);
});
// RESTART BUTTON 
document.getElementById('btn-restart') && document.getElementById('btn-restart').addEventListener('click', startGame);
