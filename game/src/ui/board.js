// The contract board: a card per contract with its kind, brief and the stars already earned.

/** Fill and open the board; `onPick(contractId)` starts a contract. */
export function openBoard(contracts, stars, onPick) {
  const board = document.getElementById('board');
  const cards = document.getElementById('board-cards');
  cards.textContent = '';
  for (const contract of contracts) {
    const card = document.createElement('button');
    card.className = 'card';
    card.type = 'button';
    const earned = stars[contract.id] ?? 0;
    const starRow = contract.stars.length ? [0, 1, 2].map((i) => `<span class="${i < earned ? 'got' : ''}">&#9733;</span>`).join('') : '<span>free play</span>';
    card.innerHTML = `<span class="card-kind">${contract.kind}</span><strong>${contract.title}</strong><span class="card-brief">${contract.brief}</span><span class="card-stars">${starRow}</span>`;
    card.addEventListener('click', () => {
      board.hidden = true;
      onPick(contract.id);
    });
    cards.append(card);
  }
  board.hidden = false;
}

/** Close the board. */
export function closeBoard() {
  document.getElementById('board').hidden = true;
}
