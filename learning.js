"use strict";

const cardsById = new Map(vocabulary.map((card) => [card.id, card]));
const dailySteps = [
  { id: "cards", title: "單字卡" },
  { id: "fill", title: "句子填空" },
  { id: "translation", title: "中翻英" },
  { id: "grammar", title: "文法練習" },
];
const practiceLabels = { ...questionLabels, fill: "句子填空", translation: "中翻英", grammar: "文法練習" };

function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function practiceLevel() {
  return state.assessment?.level ?? 1;
}

function selectDailyCards(level) {
  const days = Object.values(state.days ?? {});
  const studied = new Set(days.flatMap((day) => day.ids));
  const orderedByKind = (kind) => vocabulary.filter((card) => card.kind === kind)
    .sort((left, right) => (
      Number(studied.has(left.id)) - Number(studied.has(right.id)) ||
      Math.abs(left.level - level) - Math.abs(right.level - level)
    ));
  const words = orderedByKind("word").slice(0, 3);
  // Ten of the first 25 sessions include two phrases, for 35 phrases in total.
  const phrases = orderedByKind("phrase").slice(0, days.length % 5 < 2 ? 2 : 1);
  return words.flatMap((word, index) => phrases[index] ? [word, phrases[index]] : [word]);
}

function todayPlan() {
  const date = localDate();
  if (state.daily?.date === date) return state.daily;
  const level = practiceLevel();
  const completedDays = Object.keys(state.days ?? {}).length;
  return {
    date, level, ids: selectDailyCards(level).map((card) => card.id),
    phase: "ready", cardIndex: 0, viewed: [], attempts: {}, grammarSeed: completedDays * 3,
  };
}

function saveDaily(plan) {
  state.daily = plan;
  saveState();
}

function completeDailyStep(plan) {
  const position = dailySteps.findIndex(({ id }) => id === plan.phase);
  plan.phase = dailySteps[position + 1]?.id ?? "done";
  if (plan.phase === "done") {
    state.days ??= {};
    const answers = Object.values(plan.attempts ?? {}).flatMap((attempt) => attempt.answers);
    state.days[plan.date] = { ids: plan.ids, result: summarize(answers) };
  }
  saveDaily(plan);
}

function dailyQuestions(plan) {
  if (plan.phase === "grammar") {
    const bank = grammarQuestions.filter((question) => question.level === plan.level);
    return orderOptions(bank, plan.grammarSeed ?? 0).slice(0, 3);
  }
  const cards = plan.ids.map((id) => cardsById.get(id));
  if (plan.phase === "translation") {
    return ["word", "phrase"].map((kind) => translationQuestion(cards.find((card) => card.kind === kind)));
  }
  return cards.map((card) => vocabularyQuestion(card, "fill", "text"));
}
