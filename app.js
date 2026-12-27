"use strict";

const activity = document.querySelector("#activity");
const navigation = document.querySelector("#navigation");
const pageTitle = document.querySelector("#page-title");
const views = {
  today: ["DAILY PRACTICE", "今日練習", "用一點睡前時間，練習在句子裡用對英文。"],
  review: ["SPACED REVIEW", "到期複習", "重做答錯的題目，隔天回想新學的單字與片語。"],
  assessment: ["PLACEMENT CHECK", "程度測驗", "用 30 題了解你目前的答題表現。"],
  progress: ["LEARNING LOG", "學習進度", "追蹤每週完成的練習，朝五週目標前進。"],
};
const labels = { word: "單字", phrase: "片語" };
const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
let cardRevealed = false;
let quiz;

function renderCards(plan, focus = false) {
  const cards = plan.ids.map((id) => cardsById.get(id));
  const { cardIndex } = plan;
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
      <button class="button" type="button" id="complete-cards"${plan.viewed.length === cards.length ? "" : " disabled"}>完成單字卡</button>
    </div>`;

  activity.querySelector("#reveal").addEventListener("click", (event) => {
    cardRevealed = !cardRevealed;
    activity.querySelector(".card-hint").hidden = cardRevealed;
    activity.querySelector("#card-answer").hidden = !cardRevealed;
    event.currentTarget.setAttribute("aria-expanded", cardRevealed);
    event.currentTarget.textContent = cardRevealed ? "收起解答" : "翻開單字卡";
    if (cardRevealed && !plan.viewed.includes(card.id)) {
      plan.viewed.push(card.id);
      saveDaily(plan);
      activity.querySelector("#complete-cards").disabled = plan.viewed.length < cards.length;
    }
  });
  activity.querySelector("#previous").addEventListener("click", () => moveCard(-1));
  activity.querySelector("#next").addEventListener("click", () => moveCard(1));
  activity.querySelector("#speak-term").addEventListener("click", () => speak(card.term));
  activity.querySelector("#speak-example").addEventListener("click", () => speak(card.example));
  activity.querySelector("#complete-cards").addEventListener("click", () => {
    if (canSpeak) window.speechSynthesis.cancel();
    completeDailyStep(plan);
    renderToday();
    focusActivity();
  });
  if (focus) activity.querySelector(".term").focus();

  function moveCard(change) {
    if (canSpeak) window.speechSynthesis.cancel();
    plan.cardIndex += change;
    cardRevealed = false;
    saveDaily(plan);
    renderCards(plan, true);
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

function showView(view, focus = true) {
  if (canSpeak) window.speechSynthesis.cancel();
  quiz = undefined;
  const [kicker, title, description] = views[view];
  document.querySelector("#page-kicker").textContent = kicker;
  pageTitle.textContent = title;
  document.querySelector("#page-description").textContent = description;
  for (const button of navigation.querySelectorAll("[data-view]")) {
    if (button.dataset.view === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  document.querySelector("#today-route").hidden = view !== "today";
  document.querySelector("#weekly-check").hidden = view !== "progress";
  renderGoals();
  if (view === "today") renderToday();
  if (view === "assessment") renderAssessment();
  if (view === "review") renderReview();
  if (view === "progress") renderProgress();
  if (focus) pageTitle.focus();
}

function renderToday() {
  cardRevealed = false;
  const plan = todayPlan();
  const route = document.querySelector("#today-route");
  const currentStep = dailySteps.findIndex(({ id }) => id === plan.phase);
  route.innerHTML = `
    <p class="eyebrow">TODAY'S PLAN</p>
    <h2>練習順序</h2>
    <ol class="route-list">
      ${dailySteps.map(({ title }, index) => {
        const done = plan.phase === "done" || index < currentStep;
        const current = index === currentStep;
        return `<li${current ? ' aria-current="step"' : ""}><span>${title}</span><span class="route-status">${done ? "已完成" : current ? "進行中" : "待開始"}</span></li>`;
      }).join("")}
    </ol>
    <div id="review-link"></div>`;
  updateReviewLink();

  if (plan.phase === "cards") {
    renderCards(plan);
    return;
  }
  if (plan.phase !== "ready" && plan.phase !== "done") {
    const attempt = (plan.attempts ??= {})[plan.phase] ??= { answers: [], waiting: false };
    startQuiz(dailySteps[currentStep].title, dailyQuestions(plan), () => {
      completeDailyStep(plan);
      renderToday();
      focusActivity();
    }, { attempt, instant: true, onAnswer: (answer) => {
      schedulePracticeReview(answer);
      recordRecall(answer);
      renderGoals();
      updateReviewLink();
    }, onUpdate: () => saveDaily(plan) });
    return;
  }
  if (plan.phase === "done") {
    const result = state.days?.[plan.date]?.result;
    activity.innerHTML = `
      <div class="session-banner">
        <p class="eyebrow">SESSION COMPLETE</p>
        <h2>今天的練習完成了</h2>
        <p>已練習 ${plan.ids.length} 張單字卡。</p>
      </div>
      ${result?.total ? resultMarkup(result, practiceLabels) : ""}`;
    return;
  }
  const words = plan.ids.filter((id) => cardsById.get(id).kind === "word").length;
  activity.innerHTML = `
    <div class="session-banner">
      <p class="eyebrow">練習難度 · ${levelLabels[plan.level]}</p>
      <h2>今晚的學習清單</h2>
      <p>${words} 個單字、${plan.ids.length - words} 個片語，從讀例句開始。</p>
      <button class="button" type="button" id="start-daily">開始今日練習</button>
    </div>
    ${state.assessment ? "" : `<p class="muted assessment-note">第一次來？<button class="text-button" type="button" id="try-assessment">先做程度測驗</button>，讓每日內容從適合的難度開始。</p>`}`;
  activity.querySelector("#start-daily").addEventListener("click", startDailyPractice);
  activity.querySelector("#try-assessment")?.addEventListener("click", () => showView("assessment"));
}

function startDailyPractice() {
  const plan = todayPlan();
  if (plan.phase === "ready") {
    plan.phase = "cards";
    saveDaily(plan);
  }
  showView("today", false);
  focusActivity();
}

function updateReviewLink() {
  const container = document.querySelector("#review-link");
  const due = dueItems().length;
  container.innerHTML = due ? `<button class="button" type="button">複習 ${due} 個到期項目</button>` : "";
  container.querySelector("button")?.addEventListener("click", () => showView("review"));
}

function renderReview(result) {
  const round = state.reviewSession;
  if (round) {
    startQuiz("到期題目", round.questions, (answers) => {
      delete state.reviewSession;
      saveState();
      renderReview(summarize(answers));
      focusActivity();
    }, {
      attempt: round.attempt, instant: true,
      onAnswer: (answer) => {
        scheduleReview(round, answer);
        recordRecall(answer);
        renderGoals();
      }, onUpdate: saveState,
    });
    return;
  }

  const due = dueItems();
  const next = Object.values(state.review ?? {}).map((item) => item.due).sort()[0];
  activity.innerHTML = `
    <h2>${result ? "這輪複習完成了" : due.length ? "今天到期的題目" : "今天沒有到期題目"}</h2>
    ${result ? resultMarkup(result, practiceLabels) : ""}
    <p class="muted review-note">${due.length
      ? `有 ${due.length} 個項目可複習，每輪最多 10 題。`
      : next ? `下一次複習日期為 ${next}。` : "完成今日練習後，這裡會顯示下一次的複習安排。"}</p>
    <div class="actions">
      ${due.length ? `<button class="button primary" type="button" id="start-review">開始複習</button>` : ""}
      <button class="button" type="button" id="review-home">回到今日練習</button>
    </div>`;
  activity.querySelector("#start-review")?.addEventListener("click", () => {
    const batch = due.slice(0, 10);
    state.reviewSession = { keys: batch.map((item) => item.key),
      questions: batch.map(reviewQuestion), attempt: { answers: [], waiting: false } };
    saveState();
    renderReview();
  });
  activity.querySelector("#review-home").addEventListener("click", () => showView("today"));
}

function renderGoals() {
  const { word, phrase } = masteredTotals();
  document.querySelector("#words-mastered").textContent = word;
  document.querySelector("#phrases-mastered").textContent = phrase;
  document.querySelector("#words-goal").value = word;
  document.querySelector("#phrases-goal").value = phrase;
}

function renderProgress() {
  const today = localDate();
  const firstDay = weekStart(today);
  const week = Array.from({ length: 7 }, (_, index) => addDays(firstDay, index));
  const days = state.days ?? {};
  const weeklyCount = week.filter((day) => days[day]).length;
  const recent = Object.keys(days).sort().reverse().slice(0, 5);
  const tests = Object.entries(state.weekly ?? {}).sort(([left], [right]) => right.localeCompare(left)).slice(0, 5);
  const round = state.weeklySession;
  renderWeeklyCheck(firstDay, round);
  if (round) {
    startQuiz("每週測驗", round.questions, (answers) => {
      const result = summarize(answers);
      for (const answer of answers) {
        if (!answer.isCorrect) schedulePracticeReview(answer);
        if (answer.type === "fill") recordRecall(answer);
      }
      state.weekly ??= {};
      state.weekly[round.week] = result;
      delete state.weeklySession;
      saveState();
      renderGoals();
      renderProgress();
      activity.querySelector("#weekly-result").focus();
    }, { attempt: round.attempt, onUpdate: saveState });
    return;
  }
  activity.innerHTML = `
    <h2>本週練習</h2>
    <p class="score">${weeklyCount} / 5 <small>天完成</small></p>
    <ul class="week-list" aria-label="本週每日紀錄">
      ${week.map((date) => {
        const done = Boolean(days[date]);
        return `<li${date === today ? ' aria-current="date"' : ""}${done ? ' class="day-done"' : ""}>
          <span>${dateFromKey(date).toLocaleDateString("zh-TW", { weekday: "short" })}</span>
          <time datetime="${date}">${date.slice(5).replace("-", "/")}</time>
          <small>${done ? "已完成" : "尚未練習"}</small>
        </li>`;
      }).join("")}
    </ul>
    <h3 class="section-title">近期練習</h3>
    ${recent.length ? `<dl class="result-list">
      ${recent.map((date) => {
        const { result } = days[date];
        return `<div><dt><time datetime="${date}">${date}</time></dt><dd>${result?.total ? `${result.correct} / ${result.total} 題答對` : "已完成單字卡"}</dd></div>`;
      }).join("")}</dl>` : '<p class="muted">做完一輪今日練習後，這裡會顯示答題結果。</p>'}
    <h3 id="weekly-result" class="section-title" tabindex="-1">每週測驗紀錄</h3>
    ${tests.length ? `
      ${resultMarkup(tests[0][1])}
      <p class="muted progress-note">最近一次測驗週　${tests[0][0]}</p>
      ${tests.length > 1 ? `<dl class="result-list">
        ${tests.slice(1).map(([week, result]) => `<div><dt><time datetime="${week}">${week}</time> 當週</dt><dd>${result.correct} / ${result.total}（${Math.round(100 * result.correct / result.total)}%）</dd></div>`).join("")}
      </dl>` : ""}`
      : '<p class="muted">每週測驗的成績會列在這裡。</p>'}
    <p class="muted progress-note">最近一次答錯後，在兩個不同日期答對同一詞彙，就會計入熟記。紀錄儲存在此瀏覽器。</p>`;
}

function renderWeeklyCheck(week, round) {
  const panel = document.querySelector("#weekly-check");
  const result = state.weekly?.[week];
  const questions = result || round ? [] : weeklyQuestions(week);
  panel.innerHTML = `
    <p class="eyebrow">WEEKLY CHECK</p>
    <h2>每週測驗</h2>
    <p class="muted weekly-note">${round ? "測驗進行中，答完會顯示正確率。"
      : result ? `本週已完成，答對 ${result.correct} / ${result.total} 題。`
      : questions.length ? "從本週學過的詞彙出題，搭配基礎文法。"
      : "完成本週第一輪每日練習後，即可開始測驗。"}</p>
    ${questions.length ? '<button class="button primary" id="start-weekly" type="button">開始每週測驗</button>' : ""}`;
  panel.querySelector("#start-weekly")?.addEventListener("click", () => {
    state.weeklySession = { week, questions, attempt: { answers: [], waiting: false } };
    saveState();
    renderProgress();
  });
}

function renderAssessment() {
  const result = state.assessment;
  activity.innerHTML = result ? `
    <h2>起始程度：${levelLabels[result.level]}</h2>
    ${resultMarkup(result)}
    <div class="actions">
      <button class="button primary" id="assessment-daily" type="button">開始今日練習</button>
      <button class="button" id="assessment-start" type="button">重新測驗</button>
    </div>` : `
    <h2>開始前，看看你已經會什麼</h2>
    <p class="muted">單字辨識、片語填空、基礎文法各 10 題。答完即可查看各類題型的正確率。</p>
    <button class="button primary" id="assessment-start" type="button">開始 30 題測驗</button>`;
  activity.querySelector("#assessment-daily")?.addEventListener("click", startDailyPractice);
  activity.querySelector("#assessment-start").addEventListener("click", () => {
    startQuiz("起始程度測驗", assessmentQuestions(), (answers) => {
      const result = summarize(answers);
      result.level = result.correct >= 24 ? 3 : result.correct >= 16 ? 2 : 1;
      result.completedAt = Date.now();
      state.assessment = result;
      saveState();
      renderAssessment();
      focusActivity();
    });
  });
}

function focusActivity() {
  const heading = activity.querySelector("h2");
  heading.tabIndex = -1;
  heading.focus();
}

function resultMarkup({ correct, total, byType }, names = questionLabels) {
  return `
    <p class="score">${correct} / ${total} <small>${Math.round(100 * correct / total)}% 正確</small></p>
    <dl class="result-list">
      ${Object.entries(byType).map(([type, score]) => `
        <div><dt>${names[type]}</dt><dd>${score.correct} / ${score.total}（${Math.round(100 * score.correct / score.total)}%）</dd></div>`).join("")}
    </dl>`;
}

function startQuiz(title, questions, onComplete, {
  attempt = { answers: [], waiting: false },
  instant = false,
  onAnswer = () => {},
  onUpdate = () => {},
} = {}) {
  quiz = { title, questions, onComplete, attempt, instant, onAnswer, onUpdate };
  renderQuestion();
}

function answerControls(question, waiting) {
  const disabled = waiting ? " disabled" : "";
  if (question.format === "text") {
    return `
      ${question.wordBank && !waiting ? `<div class="word-bank" aria-label="提示字詞">
        ${[...new Set(question.wordBank)].map((word) => `<button class="button" type="button" lang="en" data-word>${word}</button>`).join("")}
      </div>` : ""}
      <label class="answer-label" for="typed-answer">${question.wordBank ? "輸入英文句子" : "輸入缺少的英文"}</label>
      <input class="answer-input" id="typed-answer" name="answer" type="text" lang="en"
        required pattern=".*\\S.*" autocomplete="off" spellcheck="false" maxlength="240"${disabled}>`;
  }
  return `<div class="choices">${question.options.map((option, index) => `
    <label class="choice">
      <input name="answer" type="radio" value="${index}" required${disabled}>
      <span lang="${question.type === "meaning" ? "zh-Hant" : "en"}">${option}</span>
    </label>`).join("")}</div>`;
}

function renderQuestion() {
  const { title, questions, attempt, instant, onAnswer, onUpdate, onComplete } = quiz;
  const { answers, waiting } = attempt;
  const index = answers.length - Number(waiting);
  const question = questions[index];
  const feedback = waiting ? answers[index] : undefined;
  const finalQuestion = index + 1 === questions.length;
  activity.innerHTML = `
    <div class="row activity-header">
      <h2>${title}</h2>
      <span class="counter">${index + 1} / ${questions.length}</span>
    </div>
    <form id="question-form">
      <fieldset>
        <legend tabindex="-1">
          <span class="eyebrow">${question.label || questionLabels[question.type]}</span>
          <span class="prompt" lang="${question.language || "en"}">${question.prompt}</span>
        </legend>
        ${question.hint ? `<p class="muted question-hint">${question.hint}</p>` : ""}
        ${answerControls(question, waiting)}
      </fieldset>
      ${feedback ? `
        <div class="feedback ${feedback.isCorrect ? "correct" : "incorrect"}" tabindex="-1">
          <p><strong>${feedback.isCorrect ? "答對了" : "再記一次"}</strong>　正確答案　<span lang="${question.type === "meaning" ? "zh-Hant" : "en"}">${question.answer}</span></p>
          <p>${question.explanation}</p>
        </div>` : ""}
      <div class="actions">
        <button class="button primary" type="submit">${waiting || !instant ? (finalQuestion ? "交卷" : "下一題") : "確認答案"}</button>
      </div>
    </form>`;
  if (feedback) {
    const field = activity.querySelector("#typed-answer");
    if (field) field.value = feedback.entry;
    else {
      const selection = question.options.indexOf(feedback.entry);
      activity.querySelector(`[name="answer"][value="${selection}"]`).checked = true;
    }
    activity.querySelector(".feedback").focus();
  } else activity.querySelector("legend").focus();

  activity.querySelector(".word-bank")?.addEventListener("click", (event) => {
    const word = event.target.closest("[data-word]");
    if (!word) return;
    const field = activity.querySelector("#typed-answer");
    const value = [field.value.trim(), word.textContent].filter(Boolean).join(" ");
    if (value.length <= field.maxLength) field.value = value;
  });
  activity.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!attempt.waiting) {
      const selection = new FormData(event.currentTarget).get("answer");
      if (selection === null) return;
      const entry = question.format === "text" ? selection.trim() : question.options[Number(selection)];
      if (!entry) return;
      const isCorrect = question.format === "text"
        ? normalizedAnswer(entry) === normalizedAnswer(question.answer)
        : entry === question.answer;
      const answer = { id: question.id, cardId: question.cardId, level: question.level, type: question.type, entry, isCorrect };
      answers.push(answer);
      onAnswer(answer);
      if (instant) {
        attempt.waiting = true;
        onUpdate();
        renderQuestion();
        return;
      }
    }
    attempt.waiting = false;
    if (finalQuestion) onComplete(answers);
    else {
      onUpdate();
      renderQuestion();
    }
  });
}

navigation.addEventListener("click", (event) => {
  const view = event.target.closest("[data-view]")?.dataset.view;
  if (view) showView(view);
});

showView("today", false);
