"use strict";

const activity = document.querySelector("#activity");
const labels = { word: "單字", phrase: "片語" };
const sampleCards = [vocabulary[0], vocabulary[75], vocabulary[1], vocabulary[76], vocabulary[2]];
const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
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
      <button class="listen" type="button" id="speak-term"${canSpeak ? "" : " disabled"}>播放發音</button>
      <p class="speech-status" role="status">${canSpeak ? "" : "此瀏覽器無法播放發音。"}</p>
      <p class="card-hint"${cardRevealed ? " hidden" : ""}>先想想它的意思，再翻開看例句。</p>
      <div class="card-answer" id="card-answer"${cardRevealed ? "" : " hidden"}>
        <p class="meaning">${card.meaning}</p>
        <div class="row example-row">
          <p class="example" lang="en">${card.example}</p>
          <button class="listen" type="button" id="speak-example"${canSpeak ? "" : " disabled"}>播放例句</button>
        </div>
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
  activity.querySelector("#speak-term").addEventListener("click", () => speak(card.term));
  activity.querySelector("#speak-example").addEventListener("click", () => speak(card.example));
  if (focus) activity.querySelector(".term").focus();

  function moveCard(change) {
    if (canSpeak) window.speechSynthesis.cancel();
    cardIndex += change;
    cardRevealed = false;
    renderCards(cards, true);
  }
}

function speak(text) {
  const status = activity.querySelector(".speech-status");
  status.textContent = "";
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.88;
  utterance.onerror = ({ error }) => {
    if (error !== "canceled" && error !== "interrupted") {
      status.textContent = "無法播放。請確認裝置已安裝英文語音。";
    }
  };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

renderCards(sampleCards);
