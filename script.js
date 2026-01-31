// ===== 設定（既知濃度は固定）=====
const STD_CONC = [0, 10, 20, 30, 40]; // wt%

// ===== DOM =====
const stdBody = document.getElementById("stdBody");
const slopeEl = document.getElementById("slope");
const eqEl = document.getElementById("eq");
const msgEl = document.getElementById("msg");

const btnFit = document.getElementById("btnFit");
const btnExample = document.getElementById("btnExample");
const btnClear = document.getElementById("btnClear");

const unkNameEl = document.getElementById("unkName");
const unkAreaEl = document.getElementById("unkArea");
const unkConcEl = document.getElementById("unkConc");
const btnEstimate = document.getElementById("btnEstimate");
const btnAddList = document.getElementById("btnAddList");

const listWrap = document.getElementById("listWrap");
const resultList = document.getElementById("resultList");

const canvas = document.getElementById("plot");
const ctx = canvas.getContext("2d");

// ===== 状態 =====
let areas = new Array(STD_CONC.length).fill(""); // 標準液のピーク面積
let slopeA = null; // y = a x
let resultCounter = 0;

// ===== 標準液入力行を作成 =====
function renderStdRows() {
  stdBody.innerHTML = "";
  STD_CONC.forEach((c, i) => {
    const tr = document.createElement("tr");

    const tdC = document.createElement("td");
    tdC.textContent = c;

    const tdA = document.createElement("td");
    const input = document.createElement("input");
    input.className = "input";
    input.type = "number";
    input.min = "0";
    input.step = "any";
    input.placeholder = "例：12345";
    input.value = areas[i] === "" ? "" : String(areas[i]);

    input.addEventListener("input", () => {
      areas[i] = input.value;
      // 入力が変わったら傾きは無効化（再計算を促す）
      slopeA = null;
      updateSlopeUI();
      drawPlot();
      setMsg("標準液の値が変更されました。②で検量線を作成してください。", "ok");
    });

    tdA.appendChild(input);

    tr.appendChild(tdC);
    tr.appendChild(tdA);
    stdBody.appendChild(tr);
  });
}

// ===== 原点固定の最小二乗： a = Σ(xy) / Σ(x²) =====
function fitThroughOrigin(xs, ys) {
  let sumXY = 0;
  let sumX2 = 0;
  for (let i = 0; i < xs.length; i++) {
    sumXY += xs[i] * ys[i];
    sumX2 += xs[i] * xs[i];
  }
  if (sumX2 === 0) return null;
  return sumXY / sumX2;
}

// ===== 入力値を読み取って数値配列にする（欠損は除外）=====
function getValidStdData() {
  const xs = [];
  const ys = [];

  for (let i = 0; i < STD_CONC.length; i++) {
    const y = Number(areas[i]);
    const x = STD_CONC[i];

    // 0 wt% も含められるが、x=0は式に寄与しない（xyもx^2も0）。
    // ただし、教育的には「0でもよい（影響しない）」として扱う。
    if (Number.isFinite(y) && y >= 0 && areas[i] !== "") {
      xs.push(x);
      ys.push(y);
    }
  }
  return { xs, ys };
}

// ===== UI更新 =====
function updateSlopeUI() {
  if (slopeA === null) {
    slopeEl.textContent = "---";
    eqEl.textContent = "y = a x";
    return;
  }
  // 表示は有効数字6程度
  slopeEl.textContent = slopeA.toPrecision(6);
  eqEl.textContent = `y = ${slopeA.toPrecision(6)} x`;
}

// ===== メッセージ =====
function setMsg(text, kind = "") {
  msgEl.textContent = text;
  msgEl.classList.remove("ok", "bad");
  if (kind === "ok") msgEl.classList.add("ok");
  if (kind === "bad") msgEl.classList.add("bad");
}

// ===== 検量線作成 =====
function handleFit() {
  const { xs, ys } = getValidStdData();

  if (xs.length < 2) {
    slopeA = null;
    updateSlopeUI();
    drawPlot();
    setMsg("標準液のピーク面積を2点以上入力してください（例：10,20,30wt%など）。", "bad");
    return;
  }

  // x=0のみだとsumX2=0で不可
  const a = fitThroughOrigin(xs, ys);
  if (a === null || !Number.isFinite(a) || a <= 0) {
    slopeA = null;
    updateSlopeUI();
    drawPlot();
    setMsg("検量線が作成できません（入力値を確認してください）。", "bad");
    return;
  }

  slopeA = a;
  updateSlopeUI();
  drawPlot();
  setMsg("検量線を作成しました。③で未知試料を推定できます。", "ok");
}

// ===== 未知試料推定 =====
function estimateUnknown() {
  if (slopeA === null) {
    setMsg("先に②で検量線を作成してください。", "bad");
    return null;
  }
  const area = Number(unkAreaEl.value);
  if (!Number.isFinite(area) || area < 0 || unkAreaEl.value === "") {
    setMsg("未知試料のピーク面積を0以上で入力してください。", "bad");
    return null;
  }

  const conc = area / slopeA; // wt%
  unkConcEl.textContent = conc.toFixed(2);

  const name = (unkNameEl.value || "Unknown").trim();
  setMsg(`推定完了：${name} ≈ ${conc.toFixed(2)} wt%`, "ok");
  return { name, area, conc };
}

function addToList() {
  const r = estimateUnknown();
  if (!r) return;

  listWrap.classList.remove("hidden");
  resultCounter += 1;

  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td>${resultCounter}</td>
    <td>${escapeHtml(r.name)}</td>
    <td>${r.area}</td>
    <td>${r.conc.toFixed(2)}</td>
  `;
  resultList.appendChild(tr);
}

// ===== 例データ =====
function fillExample() {
  // 例：ほぼ直線（面積が濃度に比例）という想定
  // 0 wt%: 0, 10 wt%: 5200, 20: 10300, 30: 15600, 40: 20800
  areas = [0, 5200, 10300, 15600, 20800];
  renderStdRows();
  slopeA = null;
  updateSlopeUI();
  drawPlot();
  setMsg("例データを入力しました。②で検量線を作成してください。", "ok");
}

// ===== クリア =====
function clearAll() {
  areas = new Array(STD_CONC.length).fill("");
  slopeA = null;
  unkNameEl.value = "";
  unkAreaEl.value = "";
  unkConcEl.textContent = "---";
  updateSlopeUI();
  renderStdRows();
  drawPlot();
  resultList.innerHTML = "";
  listWrap.classList.add("hidden");
  resultCounter = 0;
  setMsg("クリアしました。", "ok");
}

// ===== プロット（簡易）=====
function drawPlot() {
  // キャンバスサイズ（CSSで縮んでも描画はこの解像度）
  const W = canvas.width;
  const H = canvas.height;

  // 背景クリア
  ctx.clearRect(0, 0, W, H);

  // データ取得
  const { xs, ys } = getValidStdData();

  // 軸範囲（xは0～40固定、yは最大値から少し余裕）
  const xMin = 0;
  const xMax = 40;

  const yMaxData = ys.length ? Math.max(...ys) : 1;
  const yMaxLine = (slopeA !== null) ? slopeA * xMax : 0;
  const yMax = Math.max(yMaxData, yMaxLine, 1) * 1.15; // 15%余裕
  const yMin = 0;

  // 余白
  const padL = 55, padR = 18, padT = 18, padB = 45;

  // 座標変換
  const xToPx = (x) => padL + (x - xMin) * (W - padL - padR) / (xMax - xMin);
  const yToPy = (y) => H - padB - (y - yMin) * (H - padT - padB) / (yMax - yMin);

  // 軸
  ctx.strokeStyle = "rgba(233,238,252,0.35)";
  ctx.lineWidth = 1;

  // x軸
  ctx.beginPath();
  ctx.moveTo(padL, yToPy(0));
  ctx.lineTo(W - padR, yToPy(0));
  ctx.stroke();

  // y軸
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, H - padB);
  ctx.stroke();

  // 目盛（x: 0,10,20,30,40）
  ctx.fillStyle = "rgba(233,238,252,0.7)";
  ctx.font = "12px system-ui";
  [0,10,20,30,40].forEach(v => {
    const px = xToPx(v);
    ctx.beginPath();
    ctx.moveTo(px, yToPy(0));
    ctx.lineTo(px, yToPy(0) + 6);
    ctx.stroke();
    ctx.fillText(String(v), px - 6, H - 20);
  });

  // y目盛（0, 25%, 50%, 75%, 100%）
  [0,0.25,0.5,0.75,1].forEach(t => {
    const val = yMax * t;
    const py = yToPy(val);
    ctx.beginPath();
    ctx.moveTo(padL - 6, py);
    ctx.lineTo(padL, py);
    ctx.stroke();
    ctx.fillText(Math.round(val).toString(), 6, py + 4);
  });

  // ラベル
  ctx.fillStyle = "rgba(233,238,252,0.85)";
  ctx.fillText("x: 濃度 [wt%]", W/2 - 40, H - 8);
  ctx.save();
  ctx.translate(14, H/2 + 40);
  ctx.rotate(-Math.PI/2);
  ctx.fillText("y: ピーク面積 [-]", 0, 0);
  ctx.restore();

  // 近似直線（原点→xMax）
  if (slopeA !== null) {
    ctx.strokeStyle = "rgba(124,158,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xToPx(0), yToPy(0));
    ctx.lineTo(xToPx(xMax), yToPy(slopeA * xMax));
    ctx.stroke();
  }

  // データ点
  ctx.fillStyle = "rgba(74,222,128,0.9)";
  for (let i = 0; i < xs.length; i++) {
    const px = xToPx(xs[i]);
    const py = yToPy(ys[i]);
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ===== HTMLエスケープ =====
function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ===== イベント =====
btnFit.addEventListener("click", handleFit);
btnExample.addEventListener("click", fillExample);
btnClear.addEventListener("click", clearAll);

btnEstimate.addEventListener("click", estimateUnknown);
btnAddList.addEventListener("click", addToList);

// Enterキーでも推定
unkAreaEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") estimateUnknown();
});

// 初期化
renderStdRows();
updateSlopeUI();
drawPlot();
setMsg("標準液のピーク面積を入力して、②で検量線を作成してください。", "ok");
