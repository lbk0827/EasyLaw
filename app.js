const sourceText = document.querySelector("#sourceText");
const analyzeButton = document.querySelector("#analyzeButton");
const sampleButton = document.querySelector("#sampleButton");
const copyButton = document.querySelector("#copyButton");
const downloadButton = document.querySelector("#downloadButton");
const clearHistoryButton = document.querySelector("#clearHistoryButton");
const charCount = document.querySelector("#charCount");
const riskHint = document.querySelector("#riskHint");
const resultTitle = document.querySelector("#resultTitle");
const emptyState = document.querySelector("#emptyState");
const resultContent = document.querySelector("#resultContent");
const historyList = document.querySelector("#historyList");
const toast = document.querySelector("#toast");

const sampleCase = `임대차계약이 종료되었음에도 임대인이 보증금을 반환하지 아니한 사안에서, 임차인이 임차목적물을 인도하고 임대차관계에서 발생한 채무를 모두 이행하였다면, 특별한 사정이 없는 한 임대인은 임차인에게 보증금을 반환할 의무가 있다.

다만 임대인은 임차목적물의 훼손 등으로 인한 손해배상채권이 존재한다고 주장할 수 있으나, 그 손해의 발생 및 범위에 관하여는 임대인이 이를 증명하여야 한다. 임대인이 구체적인 증거 없이 통상적인 사용으로 인한 마모를 이유로 보증금 반환을 거절하는 것은 허용되기 어렵다.`;

const termDictionary = {
  귀책사유: "어떤 결과에 대해 책임을 물을 수 있는 사정입니다.",
  상당인과관계: "행위와 손해 사이에 법적으로 의미 있는 연결이 있다는 뜻입니다.",
  부당이득: "법률상 이유 없이 얻은 이익을 돌려줘야 하는 관계입니다.",
  선의: "어떤 사정을 알지 못했다는 뜻입니다. 일상어의 착하다는 의미와 다릅니다.",
  악의: "어떤 사정을 알고 있었다는 뜻입니다. 일상어의 나쁘다는 의미와 다릅니다.",
  채무불이행: "약속하거나 법적으로 해야 할 의무를 제대로 이행하지 않은 상태입니다.",
  손해배상: "위법하거나 책임 있는 행위로 생긴 손해를 금전 등으로 메우는 것입니다.",
  임대차: "물건을 빌려 쓰고 그 대가를 지급하는 계약 관계입니다.",
  보증금: "계약상 채무나 손해를 담보하기 위해 맡겨두는 돈입니다.",
  원고: "소송을 제기한 사람 또는 법인입니다.",
  피고: "소송을 당한 사람 또는 법인입니다.",
  항소: "1심 판결에 불복해 상급 법원에 다시 판단을 구하는 절차입니다.",
  상고: "항소심 판결에 대해 대법원 판단을 구하는 절차입니다.",
};

const historyKey = "legal-translator-history";
let latestResultText = "";

function updateMetrics() {
  const length = sourceText.value.trim().length;
  charCount.textContent = `${length.toLocaleString("ko-KR")}자`;

  if (!length) {
    riskHint.textContent = "입력 대기";
  } else if (length < 120) {
    riskHint.textContent = "짧은 원문";
  } else if (length > 3000) {
    riskHint.textContent = "긴 원문";
  } else {
    riskHint.textContent = "분석 가능";
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 1800);
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.다요음함임됨])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function detectDomain(text) {
  const domains = [
    { name: "임대차", words: ["임대", "임차", "보증금", "전세", "월세"] },
    { name: "노동", words: ["근로", "임금", "해고", "퇴직", "사용자"] },
    { name: "계약", words: ["계약", "해제", "해지", "채무", "손해배상"] },
    { name: "소비자", words: ["환불", "하자", "구매", "판매", "중고"] },
  ];

  return domains.find((domain) => domain.words.some((word) => text.includes(word)))?.name ?? "일반";
}

function findImportantSentence(sentences, keywords) {
  return (
    sentences.find((sentence) => keywords.some((keyword) => sentence.includes(keyword))) ??
    sentences[0] ??
    "원문에서 사건의 핵심 문장을 더 확인해야 합니다."
  );
}

function makeIssues(text, domain) {
  const issues = [];

  if (text.includes("보증금")) issues.push("보증금을 돌려줘야 하는 조건이 충족되었는지");
  if (text.includes("손해배상") || text.includes("손해")) issues.push("손해가 실제로 발생했고 그 범위가 증명되었는지");
  if (text.includes("증명") || text.includes("입증")) issues.push("누가 어떤 사실을 증명해야 하는지");
  if (text.includes("해지") || text.includes("종료")) issues.push("계약이 적법하게 끝났는지");
  if (text.includes("귀책")) issues.push("문제가 발생한 책임을 누구에게 물을 수 있는지");

  if (!issues.length) {
    issues.push(`${domain} 문서에서 권리와 의무가 나뉘는 기준이 무엇인지`);
    issues.push("결론을 바꿀 수 있는 예외 사정이 있는지");
  }

  return [...new Set(issues)].slice(0, 4);
}

function makeTerms(text) {
  const matches = Object.entries(termDictionary)
    .filter(([term]) => text.includes(term))
    .map(([term, meaning]) => ({ term, meaning }));

  if (matches.length) return matches.slice(0, 6);

  return [
    { term: "쟁점", meaning: "결론을 내기 위해 반드시 판단해야 하는 핵심 질문입니다." },
    { term: "입증", meaning: "주장한 사실이 맞다는 것을 증거로 보여주는 일입니다." },
  ];
}

function analyzeText(text) {
  const sentences = splitSentences(text);
  const domain = detectDomain(text);
  const coreSentence = findImportantSentence(sentences, ["의무", "허용", "증명", "반환", "손해", "계약"]);
  const background = findImportantSentence(sentences, ["사안", "종료", "계약", "임대차", "원고", "피고"]);
  const reasoning = findImportantSentence(sentences, ["증명", "특별한 사정", "다만", "이유", "판단"]);
  const conclusion = findImportantSentence(sentences.reverse(), ["의무", "허용", "어렵다", "기각", "인용", "반환"]);

  return {
    title: `${domain} 문서 분석`,
    oneLine: coreSentence.length > 96 ? `${coreSentence.slice(0, 96)}...` : coreSentence,
    background,
    issues: makeIssues(text, domain),
    reasoning,
    conclusion,
    terms: makeTerms(text),
    cautions: [
      "원문과 비슷한 결론이 나오려면 사실관계가 충분히 비슷해야 합니다.",
      "증거가 누구에게 있고 무엇을 증명해야 하는지에 따라 결과가 달라질 수 있습니다.",
      "금액, 기간, 계약서 문구, 문자·녹취 등 구체 자료가 실제 판단에 중요할 수 있습니다.",
    ],
    quote: coreSentence,
  };
}

function renderList(elementId, items) {
  const element = document.querySelector(elementId);
  element.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    element.appendChild(li);
  });
}

function renderTerms(terms) {
  const termsList = document.querySelector("#termsList");
  termsList.innerHTML = "";
  terms.forEach(({ term, meaning }) => {
    const item = document.createElement("div");
    item.className = "term";
    item.innerHTML = `<strong></strong><span></span>`;
    item.querySelector("strong").textContent = term;
    item.querySelector("span").textContent = meaning;
    termsList.appendChild(item);
  });
}

function renderResult(result) {
  resultTitle.textContent = result.title;
  document.querySelector("#oneLineSummary").textContent = result.oneLine;
  document.querySelector("#backgroundText").textContent = result.background;
  document.querySelector("#reasoningText").textContent = result.reasoning;
  document.querySelector("#conclusionText").textContent = result.conclusion;
  document.querySelector("#sourceQuote").textContent = result.quote;
  renderList("#issuesList", result.issues);
  renderList("#cautionsList", result.cautions);
  renderTerms(result.terms);

  latestResultText = [
    `[${result.title}]`,
    "",
    `한 줄 요약: ${result.oneLine}`,
    "",
    `무슨 일이 있었나: ${result.background}`,
    "",
    "핵심 쟁점:",
    ...result.issues.map((issue) => `- ${issue}`),
    "",
    `판단 이유: ${result.reasoning}`,
    "",
    `결론: ${result.conclusion}`,
    "",
    "내 상황에 적용할 때:",
    ...result.cautions.map((caution) => `- ${caution}`),
    "",
    `원문 근거: ${result.quote}`,
  ].join("\n");

  emptyState.classList.add("hidden");
  resultContent.classList.remove("hidden");
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(historyKey)) ?? [];
  } catch {
    return [];
  }
}

function saveHistory(text, result) {
  const history = getHistory();
  const item = {
    id: crypto.randomUUID(),
    createdAt: new Date().toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }),
    title: result.title,
    summary: result.oneLine,
    text,
  };
  localStorage.setItem(historyKey, JSON.stringify([item, ...history].slice(0, 8)));
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  historyList.innerHTML = "";

  if (!history.length) {
    const empty = document.createElement("p");
    empty.className = "history-item";
    empty.textContent = "저장된 분석이 없습니다.";
    historyList.appendChild(empty);
    return;
  }

  history.forEach((item) => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.type = "button";
    button.innerHTML = `<strong></strong><p></p>`;
    button.querySelector("strong").textContent = item.summary;
    button.querySelector("p").textContent = item.createdAt;
    button.addEventListener("click", () => {
      sourceText.value = item.text;
      updateMetrics();
      const result = analyzeText(item.text);
      renderResult(result);
    });
    historyList.appendChild(button);
  });
}

function runAnalysis() {
  const text = sourceText.value.trim();
  if (text.length < 20) {
    showToast("분석할 원문을 조금 더 입력해주세요.");
    sourceText.focus();
    return;
  }

  const result = analyzeText(text);
  renderResult(result);
  saveHistory(text, result);
  showToast("초안 분석을 정리했습니다.");
}

async function copyResult() {
  if (!latestResultText) {
    showToast("복사할 결과가 없습니다.");
    return;
  }

  await navigator.clipboard.writeText(latestResultText);
  showToast("결과를 복사했습니다.");
}

function downloadResult() {
  if (!latestResultText) {
    showToast("저장할 결과가 없습니다.");
    return;
  }

  const blob = new Blob([latestResultText], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "판례번역기_분석결과.txt";
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("텍스트 파일을 저장했습니다.");
}

sourceText.addEventListener("input", updateMetrics);
analyzeButton.addEventListener("click", runAnalysis);
sampleButton.addEventListener("click", () => {
  sourceText.value = sampleCase;
  updateMetrics();
  sourceText.focus();
});
copyButton.addEventListener("click", copyResult);
downloadButton.addEventListener("click", downloadResult);
clearHistoryButton.addEventListener("click", () => {
  localStorage.removeItem(historyKey);
  renderHistory();
  showToast("기록을 지웠습니다.");
});

updateMetrics();
renderHistory();
