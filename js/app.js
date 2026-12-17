"use strict";
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("lyraVocab." + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("lyraVocab." + k, JSON.stringify(v)); } catch {} },
};
// 학원 세트: 원장이 코드로 보내면 학생 쪽에 학년 탭처럼 붙는다.
let customSets = store.get("customSets", {}); // {세트이름: [{w,p,m}]}
// 회원: {role:"teacher"|"student", name, grade} / 학원: {name, logo, teacher}
let profile = store.get("profile", null);
let academy = store.get("academy", null);
function saveProfile() { store.set("profile", profile); store.set("academy", academy); }
function allWords() { return Object.assign({}, window.LYRA_WORDS, customSets); }
function levels() { return Object.keys(allWords()); }

let level = store.get("level", "고등");
if (!levels().includes(level)) level = "고등";
let count = store.get("count", 30);
let hide = store.get("hide", true);
let memorized = new Set(store.get("memorized", []));
let wrong = new Set(store.get("wrong", []));
let deck = [], idx = 0, revealed = false, reviewMode = false;

function todayKey(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function seedRand(seed) {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}
function dailyDeck() {
  // 원장이 보낸 세트는 뽑은 순서 그대로 전부 공부한다.
  if (customSets[level]) return customSets[level].slice();
  const words = (allWords()[level] || []).slice();
  const rand = seedRand(todayKey() + "|" + level);
  for (let i = words.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [words[i], words[j]] = [words[j], words[i]]; }
  return words.slice(0, Math.min(count, words.length));
}
function keyOf(w) { return level + ":" + w.w; }
function saveSets() { store.set("memorized", [...memorized]); store.set("wrong", [...wrong]); }

function renderStats() {
  const days = new Set(store.get("days", []));
  let streak = 0; const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  $("streakNum").textContent = streak;
  $("xpNum").textContent = memorized.size * 10;
}
function markStudied() {
  const days = new Set(store.get("days", [])); days.add(todayKey()); store.set("days", [...days]);
  renderStats();
}

function renderCard() {
  const w = deck[idx];
  if (!w) return;
  $("cardNo").textContent = (reviewMode ? "틀린 단어 복습 · " : "") + (idx + 1) + " / " + deck.length;
  $("cardWord").textContent = w.w;
  $("cardPos").textContent = w.p || "";
  $("cardPos").hidden = !w.p;
  $("cardDone").hidden = !memorized.has(keyOf(w));
  const m = $("cardMeaning");
  m.textContent = w.m;
  m.classList.toggle("hidden-meaning", hide && !revealed);
  const ex = $("cardExample");
  ex.textContent = w.e || "";
  ex.hidden = !w.e || (hide && !revealed);
  $("cardHint").style.visibility = hide && !revealed ? "visible" : "hidden";
  const today = dailyDeck();
  const doneToday = today.filter((x) => memorized.has(keyOf(x))).length;
  $("progressBar").style.width = (today.length ? doneToday / today.length * 100 : 0) + "%";
  $("progressText").textContent = "오늘 " + doneToday + " / " + today.length + "개 외움";
  $("wrongCount").textContent = wrong.size ? "(" + wrong.size + ")" : "";
  renderStats();
}
function move(d) { idx = (idx + d + deck.length) % deck.length; revealed = false; $("cheer").textContent = ""; renderCard(); }
const CHEERS = ["좋아요! 🎉", "잘하고 있어요! 💪", "하나 더 외웠어요! ⭐", "멋져요! 🚀"];
function judge(know) {
  const w = deck[idx]; if (!w) return;
  if (know) { memorized.add(keyOf(w)); wrong.delete(keyOf(w)); }
  else { wrong.add(keyOf(w)); memorized.delete(keyOf(w)); }
  saveSets(); markStudied(); renderLists();
  const card = $("card"); card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop");
  if (idx < deck.length - 1) {
    move(1);
    $("cheer").textContent = know ? CHEERS[Math.floor(Math.random() * CHEERS.length)] : "틀린 단어에 넣어 뒀어요. 다시 보면 돼요!";
  } else {
    revealed = true; renderCard();
    const doneToday = dailyDeck().filter((x) => memorized.has(keyOf(x))).length;
    $("cheer").textContent = doneToday >= dailyDeck().length ? "오늘 단어 끝! 🎉 내일 새 단어가 옵니다." : "마지막 카드예요. 목록에서 체크해 보십시오.";
  }
}
function listItem(w, withCheck) {
  const li = document.createElement("li");
  if (memorized.has(keyOf(w))) li.className = "done";
  if (withCheck) {
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = memorized.has(keyOf(w));
    cb.setAttribute("aria-label", w.w + " 외움 체크");
    cb.onchange = () => { cb.checked ? (memorized.add(keyOf(w)), wrong.delete(keyOf(w))) : memorized.delete(keyOf(w)); saveSets(); markStudied(); renderCard(); renderLists(); };
    li.append(cb);
  }
  const name = document.createElement("span"); name.className = "w"; name.textContent = w.w;
  li.append(name);
  if (w.p) { const pos = document.createElement("span"); pos.className = "p"; pos.textContent = w.p; li.append(pos); }
  const mean = document.createElement("span"); mean.className = "m" + (hide ? " blur" : ""); mean.textContent = w.m;
  mean.onclick = () => mean.classList.toggle("blur");
  li.append(mean);
  return li;
}
function renderLists() {
  const ul = $("wordList"); ul.innerHTML = "";
  dailyDeck().forEach((w) => ul.append(listItem(w, true)));
  const wrongWords = (allWords()[level] || []).filter((w) => wrong.has(keyOf(w)));
  const wl = $("wrongList"); wl.innerHTML = "";
  wrongWords.forEach((w) => wl.append(listItem(w, true)));
  $("wrongEmpty").hidden = wrongWords.length > 0;
  $("reviewBtn").hidden = wrongWords.length === 0;
  $("wrongCount").textContent = wrong.size ? "(" + wrong.size + ")" : "";
  const cl = $("customList"); cl.innerHTML = "";
  Object.keys(customSets).forEach((name) => {
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "w"; n.textContent = name;
    const c = document.createElement("span"); c.className = "m"; c.textContent = customSets[name].length + "개";
    const del = document.createElement("button"); del.className = "del"; del.textContent = "삭제";
    del.onclick = () => { delete customSets[name]; store.set("customSets", customSets);
      if (level === name) { level = "고등"; store.set("level", level); }
      renderLevelTabs(); setDeck(dailyDeck()); renderLists(); };
    li.append(n, c, del); cl.append(li);
  });
  cl.hidden = Object.keys(customSets).length === 0;
}
function setDeck(words, review) { deck = words; idx = 0; revealed = false; reviewMode = !!review; $("cheer").textContent = ""; renderCard(); }
function showView(id) {
  document.querySelectorAll(".view").forEach((v) => v.hidden = v.id !== id);
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === id));
  if (id !== "viewCard") renderLists();
}
function renderLevelTabs() {
  const tabs = $("levelTabs"); tabs.innerHTML = "";
  levels().forEach((lv) => {
    const b = document.createElement("button");
    b.className = "chip" + (lv === level ? " active" : "");
    b.textContent = (customSets[lv] ? "🏫 " : "") + lv;
    b.onclick = () => { level = lv; store.set("level", lv); renderLevelTabs(); setDeck(dailyDeck()); renderLists(); };
    tabs.append(b);
  });
}

// ── 원장 ↔ 학생 연결: 단어 세트를 코드/링크로 주고받는다 ──
const POS_MAP = { "명사": "N", "동사": "V", "형용사": "Adj", "부사": "Adv", "전치사": "Prep", "접속사": "Conj", "대명사": "Pron" };
function parseWords(text) {
  return text.split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/[,\t]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 3) return { w: parts[0], p: POS_MAP[parts[1]] || parts[1], m: parts.slice(2).join(", ") };
    if (parts.length === 2) return { w: parts[0], p: "", m: parts[1] };
    const m = line.match(/^([A-Za-z][A-Za-z'’\- ]*?)\s+(.+)$/);
    return m ? { w: m[1].trim(), p: "", m: m[2].trim() } : null;
  }).filter((x) => x && x.w && x.m);
}
function b64encode(obj) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64decode(text) {
  return JSON.parse(decodeURIComponent(escape(atob(text.replace(/-/g, "+").replace(/_/g, "/")))));
}
function academyPayload() {
  return academy && academy.name ? { n: academy.name, l: academy.logo || "", t: academy.teacher || "" } : null;
}
// 단어장 코드에는 로고를 넣지 않는다. 로고(data URL)가 들어가면 코드가
// 만 자를 넘어 카카오톡·문자 붙여넣기와 링크가 깨진다. 학원 이름과
// 선생님 이름만 넣고, 로고는 학원 코드로 등록한 쪽에 남아 있게 한다.
function setAcademyPayload() {
  if (!academy || !academy.name) return null;
  const a = { n: academy.name };
  if (academy.teacher) a.t = academy.teacher;
  return a;
}
function encodeSet(name, words) {
  const data = { n: name, w: words.map((x) => [x.w, x.p, x.m, x.e || ""]) };
  const a = setAcademyPayload(); if (a) data.a = a;
  return "LYRA1." + b64encode(data);
}
function encodeAcademy() {
  const a = academyPayload(); if (!a) return "";
  return "LYRA-ACAD1." + b64encode(a);
}
function decodeAcademy(code) {
  const m = String(code || "").match(/LYRA-ACAD1\.[A-Za-z0-9\-_]+/);
  if (!m) return null;
  const a = b64decode(m[0].slice(11));
  if (!a || !a.n) return null;
  return { name: String(a.n).slice(0, 40), logo: a.l || "", teacher: a.t || "" };
}
function joinAcademy(a) {
  if (!a || !a.name) return false;
  // 단어장 코드에는 로고가 없다. 같은 학원으로 이미 등록해 둔 로고는
  // 단어장만 새로 받았다고 지우지 않는다.
  if (!a.logo && academy && academy.logo && academy.name === a.name) {
    a = Object.assign({}, a, { logo: academy.logo });
  }
  academy = a; saveProfile(); renderAcademy();
  logoShrinkTried = false; shrinkStoredLogo();
  return true;
}
function decodeSet(code) {
  const raw = String(code || "").trim();
  const m = raw.match(/LYRA1\.[A-Za-z0-9\-_]+/);
  if (!m) throw new Error("코드를 찾지 못했습니다");
  const data = b64decode(m[0].slice(6));
  if (!data.n || !Array.isArray(data.w) || !data.w.length) throw new Error("단어가 없습니다");
  const acad = data.a && data.a.n ? { name: String(data.a.n).slice(0, 40), logo: data.a.l || "", teacher: data.a.t || "" } : null;
  return { name: String(data.n).slice(0, 40), academy: acad, words: data.w.map((a) => ({ w: a[0], p: a[1] || "", m: a[2], e: a[3] || "" })).filter((x) => x.w && x.m) };
}
function importSet(code) {
  const { name, words, academy: acad } = decodeSet(code);
  if (acad && (!profile || profile.role === "student")) joinAcademy(acad);
  const existed = !!customSets[name];
  customSets[name] = words;
  store.set("customSets", customSets);
  level = name; store.set("level", level);
  renderLevelTabs(); setDeck(words.slice()); renderLists();
  showView("viewCard");
  $("cheer").textContent = name + " " + words.length + "개, 바로 시작합니다! 🎉";
  return { name, count: words.length, existed };
}
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  const old = btn.textContent; btn.textContent = "복사됐어요 ✓"; setTimeout(() => btn.textContent = old, 1500);
}


// ── 회원가입 · 학원 등록 ──
let signupRole = "student", signupLogoData = "";
// 로고는 학원 코드에 들어가므로 작게 줄인다. 화면 표시가 48px 안팎이라
// 64px면 충분하고, 코드 길이가 크게 준다.
const LOGO_SIZE = 64, LOGO_QUALITY = 0.7;
function logoDataUrl(img) {
  const c = document.createElement("canvas");
  c.width = LOGO_SIZE; c.height = LOGO_SIZE;
  const ctx = c.getContext("2d");
  const side = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, LOGO_SIZE, LOGO_SIZE);
  return c.toDataURL("image/jpeg", LOGO_QUALITY);
}
function readLogo(file, cb) {
  if (!file) return cb("");
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { URL.revokeObjectURL(url); cb(logoDataUrl(img)); };
  img.onerror = () => { URL.revokeObjectURL(url); cb(""); };
  img.src = url;
}
// 예전에 128px로 저장된 로고는 한 번만 64px로 줄여 다시 저장한다.
// 그래야 로고를 다시 올리지 않아도 학원 코드가 짧아진다.
let logoShrinkTried = false;
function shrinkStoredLogo() {
  if (logoShrinkTried || !academy || !academy.logo) return;
  if (!String(academy.logo).startsWith("data:image/") || academy.logo.length <= 4000) return;
  logoShrinkTried = true;
  const img = new Image();
  img.onload = () => {
    const small = logoDataUrl(img);
    if (small && small.length < academy.logo.length) {
      academy = Object.assign({}, academy, { logo: small });
      saveProfile(); renderAcademy();
    }
  };
  img.src = academy.logo;
}
function setRole(role) {
  signupRole = role;
  $("roleTeacher").classList.toggle("active", role === "teacher");
  $("roleStudent").classList.toggle("active", role === "student");
  $("teacherFields").hidden = role !== "teacher";
  $("studentFields").hidden = role !== "student";
}
function renderAcademy() {
  const isTeacher = profile && profile.role === "teacher";
  $("teacherAcademy").hidden = !isTeacher;
  $("studentAcademy").hidden = !profile || isTeacher;
  $("academyTitle").textContent = academy && academy.name ? academy.name : "내 학원";
  $("profileLine").textContent = profile
    ? profile.name + " · " + (isTeacher ? "선생님" : "학생" + (profile.grade ? " · " + profile.grade : ""))
    : "";
  const logo = academy && academy.logo ? academy.logo : "icons/icon.svg";
  $("academyLogo").src = logo;
  $("brandImg").src = logo;
  if (isTeacher) {
    $("academyName").value = academy ? academy.name || "" : "";
    const prev = $("academyLogoPreview");
    prev.src = academy && academy.logo ? academy.logo : "";
    prev.hidden = !(academy && academy.logo);
    $("academyCode").value = encodeAcademy();
  } else if (profile) {
    $("joinedLine").textContent = academy && academy.name
      ? academy.name + "에 등록돼 있습니다. 단어장 코드를 받으면 아래나 학생 칸에 넣으십시오."
      : "아직 학원에 등록하지 않았습니다. 선생님께 받은 학원 코드를 넣으십시오.";
  }
  const today = new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  $("dateLine").textContent = today + (academy && academy.name ? " · " + academy.name : " · 매일 새 단어");
}
function enterApp() {
  document.body.classList.remove("no-profile");
  $("viewSignup").hidden = true;
  renderAcademy(); renderLevelTabs(); setDeck(dailyDeck()); renderLists(); renderStats();
  shrinkStoredLogo();
}
function showSignup() {
  document.body.classList.add("no-profile");
  $("viewSignup").hidden = false;
  setRole(signupRole);
}
$("roleTeacher").onclick = () => setRole("teacher");
$("roleStudent").onclick = () => setRole("student");
$("signupLogo").onchange = (e) => readLogo(e.target.files[0], (data) => {
  signupLogoData = data;
  const prev = $("signupLogoPreview"); prev.src = data; prev.hidden = !data;
  $("signupLogoLabel").textContent = data ? "로고가 등록됐어요. 누르면 바꿉니다" : "🏫 학원 로고 등록 (선택)";
});
$("signupBtn").onclick = () => {
  const name = $("signupName").value.trim();
  if (!name) { $("signupMsg").textContent = "이름을 적어 주십시오."; return; }
  if (signupRole === "teacher") {
    const acadName = $("signupAcademy").value.trim();
    if (!acadName) { $("signupMsg").textContent = "학원 이름을 적어 주십시오."; return; }
    profile = { role: "teacher", name };
    academy = { name: acadName, logo: signupLogoData, teacher: name };
    saveProfile(); enterApp(); showView("viewLink");
    $("importMsg").textContent = "";
    alert(acadName + "이(가) 등록됐습니다. 연결 탭의 학원 코드를 학생에게 보내십시오.");
  } else {
    profile = { role: "student", name, grade: $("signupGrade").value };
    saveProfile();
    level = profile.grade; store.set("level", level);
    enterApp();
    const code = $("signupCode").value.trim();
    if (code) {
      try {
        const a = decodeAcademy(code);
        if (a) { joinAcademy(a); alert(a.name + "에 등록됐습니다!"); }
        else importSet(code);
      } catch { alert("코드가 맞지 않아 학원 등록 없이 시작합니다. 연결 탭에서 다시 넣을 수 있습니다."); }
    }
  }
};
$("academyLogoFile").onchange = (e) => readLogo(e.target.files[0], (data) => {
  if (!data) return;
  academy = Object.assign({}, academy, { logo: data });
  const prev = $("academyLogoPreview"); prev.src = data; prev.hidden = false;
});
$("saveAcademyBtn").onclick = () => {
  const name = $("academyName").value.trim();
  if (!name) { alert("학원 이름을 적어 주십시오."); return; }
  academy = { name, logo: (academy && academy.logo) || "", teacher: profile ? profile.name : "" };
  saveProfile(); renderAcademy();
  alert(name + "이(가) 저장됐습니다. 학원 코드를 학생에게 보내십시오.");
};
$("copyAcademyBtn").onclick = (e) => { if ($("academyCode").value) copyText($("academyCode").value, e.target); };
$("copyAcademyLinkBtn").onclick = (e) => {
  if (!$("academyCode").value) return;
  const base = location.protocol.startsWith("http") ? location.origin + location.pathname : "";
  copyText(base + "#acad=" + $("academyCode").value, e.target);
};
$("joinBtn").onclick = () => {
  const value = $("joinCode").value.trim();
  try {
    const a = decodeAcademy(value);
    if (a) { joinAcademy(a); $("joinMsg").textContent = a.name + "에 등록됐어요!"; $("joinCode").value = ""; return; }
    const r = importSet(value);
    $("joinMsg").textContent = r.name + " 단어장을 받았어요!";
    $("joinCode").value = "";
  } catch { $("joinMsg").textContent = "코드가 맞지 않습니다. 선생님께 받은 코드를 그대로 붙여 넣어 주십시오."; }
};
$("logoutBtn").onclick = () => {
  if (!confirm("다른 사람으로 시작하시겠습니까? 외운 기록과 단어장은 이 휴대폰에 그대로 남습니다.")) return;
  profile = null; saveProfile(); showSignup();
};

// 초기화
$("dateLine").textContent = new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" }) + " · 매일 새 단어";
renderLevelTabs();
$("countSel").value = String(count);
$("countSel").onchange = (e) => { count = Number(e.target.value); store.set("count", count); setDeck(dailyDeck()); renderLists(); };
$("hideToggle").checked = hide;
$("hideToggle").onchange = (e) => { hide = e.target.checked; store.set("hide", hide); revealed = false; renderCard(); renderLists(); };
$("card").onclick = () => { revealed = !revealed; renderCard(); };
$("card").onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); revealed = !revealed; renderCard(); } };
let touchX = null;
$("card").addEventListener("touchstart", (e) => touchX = e.touches[0].clientX, { passive: true });
$("card").addEventListener("touchend", (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX; touchX = null;
  if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
}, { passive: true });
$("prevBtn").onclick = () => move(-1);
$("nextBtn").onclick = () => move(1);
$("shuffleBtn").onclick = () => { for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } idx = 0; revealed = false; renderCard(); };
$("knowBtn").onclick = () => judge(true);
$("wrongBtn").onclick = () => judge(false);
$("reviewBtn").onclick = () => { setDeck((allWords()[level] || []).filter((w) => wrong.has(keyOf(w))), true); showView("viewCard"); };
document.querySelectorAll(".tab").forEach((t) => t.onclick = () => showView(t.dataset.view));
document.addEventListener("keydown", (e) => {
  if ($("viewCard").hidden) return;
  if (e.key === "ArrowRight") move(1); else if (e.key === "ArrowLeft") move(-1);
});
$("makeCodeBtn").onclick = () => {
  const name = $("setName").value.trim() || "학원 단어";
  const words = parseWords($("setWords").value);
  if (!words.length) { $("shareCode").value = ""; alert("단어를 한 줄에 하나씩 적어 주십시오. 예: achieve 달성하다"); return; }
  $("shareCode").value = encodeSet(name, words);
  customSets[name] = words; store.set("customSets", customSets);
  renderLevelTabs(); renderLists();
};
$("copyCodeBtn").onclick = (e) => { if ($("shareCode").value) copyText($("shareCode").value, e.target); };
$("copyLinkBtn").onclick = (e) => {
  if (!$("shareCode").value) return;
  const base = location.protocol.startsWith("http") ? location.origin + location.pathname : "";
  copyText(base + "#set=" + $("shareCode").value, e.target);
};
function tryImport(auto) {
  const value = $("importCode").value;
  if (value.includes("LYRA-ACAD1.")) {
    try { const a = decodeAcademy(value); if (a && joinAcademy(a)) {
      $("importMsg").textContent = a.name + "에 등록됐어요! 단어장 코드를 받으면 여기에 넣으십시오.";
      $("importCode").value = ""; return; } } catch {}
  }
  if (!value.includes("LYRA1.")) {
    if (!auto) $("importMsg").textContent = "코드가 맞지 않습니다. 선생님께 받은 코드를 그대로 붙여 넣어 주십시오.";
    return;
  }
  try {
    const r = importSet(value);
    $("importMsg").textContent = (r.existed ? "업데이트됐어요! " : "가져왔어요! ") + r.name + " " + r.count + "개.";
    $("importCode").value = "";
  } catch {
    if (!auto) $("importMsg").textContent = "코드가 맞지 않습니다. 선생님께 받은 코드를 그대로 붙여 넣어 주십시오.";
  }
}
$("importBtn").onclick = () => tryImport(false);
// 붙여넣는 순간 바로 가져와 공부 화면을 연다. 버튼을 따로 누를 필요가 없다.
$("importCode").addEventListener("paste", () => setTimeout(() => tryImport(true), 0));
$("importCode").addEventListener("input", () => tryImport(true));
function applyTheme(t) { document.documentElement.dataset.theme = t; store.set("theme", t); $("themeBtn").textContent = t === "dark" ? "☀️" : "🌙"; }
applyTheme(store.get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("themeBtn").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

if (profile) enterApp(); else showSignup();
// 링크로 들어오면 바로 가져온다 (가입 전이면 코드 칸에 채워 둔다)
const acadCode = location.hash.startsWith("#acad=") ? decodeURIComponent(location.hash.slice(6)) : null;
const linkCode = location.hash.startsWith("#set=")
  ? decodeURIComponent(location.hash.slice(5))
  : new URLSearchParams(location.search).get("set");
if (acadCode || linkCode) {
  const code = acadCode || linkCode;
  if (profile) {
    try { const a = decodeAcademy(code); if (a) joinAcademy(a); else importSet(code); } catch {}
  } else {
    setRole("student");
    $("signupCode").value = code;
    $("signupMsg").textContent = "학원 코드가 들어 있습니다. 이름만 적고 가입하면 바로 등록됩니다.";
  }
  history.replaceState(null, "", location.pathname);
}
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
