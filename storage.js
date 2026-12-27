"use strict";

const storageKey = "bedtime-english-v1";
const storageNote = document.querySelector("#storage-note");
const state = loadState();

function storageUnavailable() {
  storageNote.textContent = "目前無法使用瀏覽器儲存空間，重新開啟頁面後會遺失這次的紀錄。";
  storageNote.hidden = false;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    storageUnavailable();
    return {};
  }
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    storageUnavailable();
  }
}
