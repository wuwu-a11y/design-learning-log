"use strict";

const questionLabels = { meaning: "單字辨識", fill: "片語填空", grammar: "基礎文法" };
const levelLabels = { 1: "基礎", 2: "日常應用", 3: "進階應用" };

const grammarQuestions = [
  [1, "She ___ the bus to work every day.", "takes", ["take", "taking"], "主詞 She 是第三人稱單數，現在簡單式用 takes。"],
  [1, "There ___ two cups on the table.", "are", ["is", "be"], "two cups 是複數，所以用 are。"],
  [1, "We don't have ___ milk left.", "any", ["many", "a"], "否定句中的不可數名詞 milk 可搭配 any。"],
  [1, "I met her ___ Monday.", "on", ["in", "at"], "星期幾前面用 on。"],
  [1, "Yesterday, I ___ my keys at home.", "left", ["leave", "leaving"], "Yesterday 表示過去時間，leave 的過去式是 left。"],
  [1, "___ you need a receipt?", "Do", ["Does", "Are"], "一般動詞 need 搭配主詞 you，問句用 Do 開頭。"],
  [1, "Is that ___ umbrella by the door?", "your", ["you", "yours"], "名詞 umbrella 前用所有格形容詞 your。"],
  [2, "I ___ here since 2020.", "have lived", ["live", "am living"], "since 2020 指從過去延續到現在，可用現在完成式。"],
  [2, "This bag is ___ than mine.", "heavier", ["heavy", "heaviest"], "than 前面用比較級，heavy 的比較級是 heavier。"],
  [2, "If it rains tomorrow, we ___ at home.", "will stay", ["would have stayed", "stayed"], "描述未來可能發生的情況，主句可用 will stay。"],
  [2, "My sister enjoys ___ for friends.", "cooking", ["to cook", "cook"], "enjoy 後面接動名詞 cooking。"],
  [2, "The bakery ___ by two sisters in 1998.", "was opened", ["has opened", "opens"], "主詞是被開設的店，1998 年是過去時間，使用過去式被動語態。"],
  [2, "You ___ bring a laptop. We have computers here.", "don't have to", ["must", "should"], "don't have to 表示沒有必要，後句說明現場有電腦。"],
  [2, "The woman ___ called earlier left a message.", "who", ["which", "whose"], "關係子句修飾人，且缺少主詞，因此用 who。"],
  [3, "By the time we arrived, the show ___.", "had started", ["will start", "starts"], "節目在另一個過去動作（抵達）之前就開始了，可用過去完成式。"],
  [3, "I wish I ___ more time to practice.", "had", ["have", "will have"], "wish 搭配過去式，表示與現在情況不同的願望。"],
  [3, "You ___ called me. I could have picked you up.", "could have", ["can", "could"], "could have 加過去分詞，可描述過去有機會做卻沒做的事。"],
  [3, "If I ___ the answer, I would tell you.", "knew", ["had known", "will know"], "對現在的假設，if 子句用過去式，主句用 would。"],
  [3, "The report needs ___ before Friday.", "to be finished", ["to finish", "finish"], "報告是被完成的對象，用 needs to be finished。"],
  [3, "I didn't know where she ___.", "lived", ["did live", "does she live"], "間接問句採主詞加動詞的語序，這裡使用 lived。"],
  [3, "Despite ___ tired, he finished the report.", "feeling", ["feel", "to feel"], "despite 是介系詞，後面可接動名詞 feeling。"],
].map(([level, prompt, answer, distractors, explanation], index) => ({
  id: `grammar-${index + 1}`, type: "grammar", level, prompt, answer,
  options: orderOptions([answer, ...distractors], index), explanation,
}));

function orderOptions(options, seed) {
  const offset = seed % options.length;
  return [...options.slice(offset), ...options.slice(0, offset)];
}

function across(items, count) {
  if (count <= 0) return [];
  if (items.length <= count) return items;
  if (count === 1) return [items[0]];
  return Array.from({ length: count }, (_, index) => (
    items[Math.round(index * (items.length - 1) / (count - 1))]
  ));
}

function vocabularyQuestion(card, type, format = "choices") {
  const isMeaning = type === "meaning";
  const question = {
    id: `${type}:${card.id}`, cardId: card.id, type, format, level: card.level,
    answer: isMeaning ? card.meaning : card.term,
    label: isMeaning ? questionLabels.meaning : `${card.kind === "phrase" ? "片語" : "單字"}填空`,
    prompt: isMeaning ? card.term : card.example.replace(new RegExp(card.term, "i"), "____"),
    hint: isMeaning ? "選出最符合這個單字的意思。" : card.translation,
    explanation: `${card.term}（${card.meaning}） · ${card.example}`,
  };
  if (format === "text") return question;
  const alternatives = vocabulary.filter((item) => (
    item.kind === card.kind && item.level === card.level && item.id !== card.id
  ));
  const index = vocabulary.indexOf(card);
  const distractors = orderOptions(alternatives, index + 3)
    .map((item) => isMeaning ? item.meaning : item.term)
    .filter((item) => item !== question.answer);
  question.options = orderOptions([question.answer, ...[...new Set(distractors)].slice(0, 3)], index + 1);
  return question;
}

function translationQuestion(card) {
  return {
    id: `translation:${card.id}`, cardId: card.id, level: card.level,
    type: "translation", format: "text", language: "zh-Hant", label: "中翻英",
    prompt: card.translation, answer: card.example,
    hint: "用下方字詞組成例句。可點選字詞，也可直接輸入。",
    wordBank: normalizedAnswer(card.example).replace(/[,:;]/g, "").split(" ").sort(),
    explanation: `本題練習用 ${card.term}（${card.meaning}）表達這個意思。`,
  };
}

function normalizedAnswer(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'")
    .trim().replace(/[.!?]+$/, "").trim().replace(/\s+/g, " ");
}

function assessmentQuestions() {
  return [
    ...across(vocabulary.filter((card) => card.kind === "word"), 10).map((card) => vocabularyQuestion(card, "meaning")),
    ...across(vocabulary.filter((card) => card.kind === "phrase"), 10).map((card) => vocabularyQuestion(card, "fill")),
    ...across(grammarQuestions, 10),
  ];
}

function summarize(answers) {
  const byType = {};
  let correct = 0;
  for (const { type, isCorrect } of answers) {
    byType[type] ??= { correct: 0, total: 0 };
    byType[type].total += 1;
    if (isCorrect) {
      byType[type].correct += 1;
      correct += 1;
    }
  }
  return { correct, total: answers.length, byType };
}
