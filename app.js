"use strict";

const activity = document.querySelector("#activity");
const labels = { word: "單字", phrase: "片語" };
const sampleCards = [vocabulary[0], vocabulary[75], vocabulary[1], vocabulary[76], vocabulary[2]];
let cardIndex = 0;
let cardRevealed = false;

function renderCards(cards, focus = false) {
  const card = cards[cardIndex];
  activity.innerHTML = `
    <div class="row activity-header">
      <h2 tabindex="-1">單字卡</h2>
      <span class="counter" aria-label="第 ${cardIndex + 1} 張，共 ${cards.length} 張">${cardIndex + 1} / ${cards.length}</span>
    </div>
    <article class="flashcard">
      <p class="eyebrow">${labels[card.kind]}</p>
      <h3 class="term" lang="en" tabindex="-1">${card.term}</h3>
      <p class="card-hint"${cardRevealed ? " hidden" : ""}>先想想它的意思，再翻開看例句。</p>
      <div class="card-answer" id="card-answer"${cardRevealed ? "" : " hidden"}>
        <p class="meaning">${card.meaning}</p>
        <p class="example" lang="en">${card.example}</p>
        <p class="translation">${card.translation}</p>
      </div>
    </article>
    <div class="actions">
      <button class="button primary" type="button" id="reveal" aria-controls="card-answer" aria-expanded="${cardRevealed}">${cardRevealed ? "收起解答" : "翻開單字卡"}</button>
      <button class="button" type="button" id="previous"${cardIndex === 0 ? " disabled" : ""}>上一張</button>
      <button class="button" type="button" id="next"${cardIndex === cards.length - 1 ? " disabled" : ""}>下一張</button>
    </div>`;

  activity.querySelector("#reveal").addEventListener("click", (event) => {
    cardRevealed = !cardRevealed;
    activity.querySelector(".card-hint").hidden = cardRevealed;
    activity.querySelector("#card-answer").hidden = !cardRevealed;
    event.currentTarget.setAttribute("aria-expanded", cardRevealed);
    event.currentTarget.textContent = cardRevealed ? "收起解答" : "翻開單字卡";
  });
  activity.querySelector("#previous").addEventListener("click", () => moveCard(-1));
  activity.querySelector("#next").addEventListener("click", () => moveCard(1));
  if (focus) activity.querySelector(".term").focus();

  function moveCard(change) {
    cardIndex += change;
    cardRevealed = false;
    renderCards(cards, true);
  }
}

renderCards(sampleCards);
