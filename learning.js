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
  const baseline = state.assessment?.level ?? 1;
  const assessedAt = state.assessment?.completedAt;
  if (state.assessment && !assessedAt) return baseline;
  const [latest, prior] = Object.entries(state.days ?? {})
    .filter(([, day]) => day.level && day.assessedAt === assessedAt && day.result?.total)
    .sort(([left], [right]) => right.localeCompare(left))
    .slice(0, 2)
    .map(([, day]) => day);
  if (!latest) return baseline;
  if (latest.level !== prior?.level) return latest.level;
  const rates = [latest, prior].map(({ result }) => result.correct / result.total);
  if (rates.every((rate) => rate >= 0.85)) return Math.min(3, latest.level + 1);
  if (rates.every((rate) => rate <= 0.6)) return Math.max(1, latest.level - 1);
  return latest.level;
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
    date, level, assessedAt: state.assessment?.completedAt, ids: selectDailyCards(level).map((card) => card.id),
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
    state.days[plan.date] = { ids: plan.ids, level: plan.level, assessedAt: plan.assessedAt, result: summarize(answers) };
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

function dateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(key, days) {
  const date = dateFromKey(key);
  date.setDate(date.getDate() + days);
  return localDate(date);
}

function schedulePracticeReview(answer) {
  const key = answer.cardId ? `card:${answer.cardId}` : answer.id;
  state.review ??= {};
  const prior = state.review[key];
  if (answer.isCorrect) {
    const previouslyStudied = answer.cardId && Object.values(state.days ?? {}).some(({ ids }) => ids?.includes(answer.cardId));
    if (!answer.cardId || prior || previouslyStudied) return;
    state.review[key] = {
      key, cardId: answer.cardId, questionId: answer.id, type: "fill",
      due: addDays(localDate(), 1), streak: 0, misses: 0,
    };
    return;
  }
  state.review[key] = {
    key, cardId: answer.cardId, questionId: answer.id, type: answer.type,
    due: localDate(), streak: 0, misses: (prior?.misses ?? 0) + 1,
  };
}

function reviewQuestion(item) {
  if (!item.cardId) return grammarQuestions.find(({ id }) => id === item.questionId);
  const card = cardsById.get(item.cardId);
  return item.type === "translation" ? translationQuestion(card) : vocabularyQuestion(card, "fill", "text");
}

function dueItems(date = localDate()) {
  return Object.values(state.review ?? {}).filter((item) => item.due <= date)
    .sort((left, right) => left.due.localeCompare(right.due) || right.misses - left.misses);
}

function scheduleReview(round, answer) {
  const item = state.review[round.keys[round.attempt.answers.length - 1]];
  const date = localDate();
  if (!item) return;
  if (!answer.isCorrect) {
    item.misses += 1;
    item.streak = 0;
    item.due = addDays(date, 1);
    return;
  }
  item.streak += 1;
  if (item.streak >= 3) delete state.review[item.key];
  else item.due = addDays(date, item.streak === 1 ? 3 : 7);
}

function weekStart(key = localDate()) {
  const weekday = dateFromKey(key).getDay();
  return addDays(key, -((weekday + 6) % 7));
}

function recordRecall(answer, date = localDate()) {
  if (!answer.cardId) return;
  state.recall ??= {};
  if (!answer.isCorrect) {
    delete state.recall[answer.cardId];
    return;
  }
  const prior = state.recall[answer.cardId];
  if (prior?.last >= date) return;
  state.recall[answer.cardId] = { days: Math.min(2, (prior?.days ?? 0) + 1), last: date };
}

function masteredTotals() {
  const totals = { word: 0, phrase: 0 };
  for (const [id, recall] of Object.entries(state.recall ?? {})) {
    const card = cardsById.get(id);
    if (card && recall.days >= 2) totals[card.kind] += 1;
  }
  return totals;
}

function weeklyQuestions(start) {
  const end = addDays(start, 7);
  const days = Object.entries(state.days ?? {}).filter(([date]) => date >= start && date < end);
  const ids = [...new Set(days.flatMap(([, day]) => day.ids))];
  if (!ids.length) return [];
  const words = ids.map((id) => cardsById.get(id)).filter((card) => card?.kind === "word");
  const phrases = ids.map((id) => cardsById.get(id)).filter((card) => card?.kind === "phrase");
  const rotation = Object.keys(state.weekly ?? {}).length;
  const grammar = grammarQuestions.filter((question) => question.level === practiceLevel());
  return [
    ...across(orderOptions(words, rotation), 3).map((card) => vocabularyQuestion(card, "meaning")),
    ...across(orderOptions(phrases, rotation), 3).map((card) => vocabularyQuestion(card, "fill", "text")),
    ...orderOptions(grammar, rotation * 4).slice(0, 4),
  ];
}
