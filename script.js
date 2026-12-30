"use strict";

/* ---------- Nama tamu dari URL (?to=...) ---------- */
const guest = new URLSearchParams(location.search).get("to")?.trim();
if (guest) {
  document.getElementById("guestNameCover").textContent = guest;
  document.getElementById("guestNameBody").textContent = guest;
}

/* ---------- Toast ---------- */
const toast = document.getElementById("toast");
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

/* ---------- Musik gamelan (Web Audio, tanpa file) ---------- */
const musicToggle = document.getElementById("musicToggle");
let audioCtx = null, musicOn = false, musicTimer = null, nextStepTime = 0, stepIndex = 0;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0]; // pentatonis terang
const PATTERN = [4, -1, 2, -1, 3, -1, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1,
                 4, -1, 2, -1, 3, -1, 4, -1, 2, -1, 1, -1, 0, -1, -1, -1];
const STEP_SECONDS = 0.42;

function pluck(freq, when, volume = 0.16) {
  const ctx = audioCtx;
  [1, 2.76, 5.4].forEach((ratio, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(volume / (i + 1) ** 1.5, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.1 - i * 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 1.2);
  });
}

function gong(when) {
  const ctx = audioCtx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(98, when);
  osc.frequency.exponentialRampToValueAtTime(82, when + 2.5);
  gain.gain.setValueAtTime(0.12, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 3);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 3.1);
}

function scheduleMusic() {
  while (nextStepTime < audioCtx.currentTime + 0.6) {
    const note = PATTERN[stepIndex % PATTERN.length];
    if (note >= 0) pluck(SCALE[note], nextStepTime);
    if (stepIndex % 32 === 0) gong(nextStepTime);
    if (stepIndex % 16 === 8) pluck(SCALE[1] / 2, nextStepTime, 0.14);
    stepIndex += 1;
    nextStepTime += STEP_SECONDS;
  }
}

function startMusic() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  nextStepTime = audioCtx.currentTime + 0.1;
  stepIndex = 0;
  musicTimer = setInterval(scheduleMusic, 200);
  musicOn = true;
  musicToggle.setAttribute("aria-pressed", "true");
}

function stopMusic() {
  clearInterval(musicTimer);
  musicOn = false;
  musicToggle.setAttribute("aria-pressed", "false");
}

musicToggle.addEventListener("click", () => {
  if (musicOn) { stopMusic(); showToast("Musik dimatikan"); }
  else { startMusic(); showToast("Musik gamelan diputar"); }
});

/* ---------- Buka undangan ---------- */
const cover = document.getElementById("cover");
document.getElementById("openInvitation").addEventListener("click", () => {
  cover.classList.add("open");
  document.body.classList.remove("locked");
  cover.setAttribute("aria-hidden", "true");
  musicToggle.hidden = false;
  startMusic();
  showToast("Sugeng rawuh! Musik gamelan diputar");
  setTimeout(() => { cover.hidden = true; }, 1000);
});

/* ---------- Countdown ---------- */
const TARGET = new Date("2030-12-25T08:00:00+07:00").getTime();
const cd = {
  days: document.getElementById("cdDays"),
  hours: document.getElementById("cdHours"),
  minutes: document.getElementById("cdMinutes"),
  seconds: document.getElementById("cdSeconds"),
};
function tickCountdown() {
  let diff = Math.max(0, TARGET - Date.now());
  cd.days.textContent = Math.floor(diff / 864e5);
  cd.hours.textContent = Math.floor(diff / 36e5) % 24;
  cd.minutes.textContent = Math.floor(diff / 6e4) % 60;
  cd.seconds.textContent = Math.floor(diff / 1e3) % 60;
}
tickCountdown();
setInterval(tickCountdown, 1000);

/* ---------- Salin nomor amplop ---------- */
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const value = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast("Nomor berhasil disalin: " + value);
  });
});

/* ---------- Galeri lightbox ---------- */
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
document.querySelectorAll(".gallery-item").forEach((item) => {
  item.addEventListener("click", () => {
    const img = item.querySelector("img");
    lightboxImg.src = item.dataset.full;
    lightboxImg.alt = img ? img.alt : "";
    lightbox.hidden = false;
    document.getElementById("lightboxClose").focus();
  });
});
function closeLightbox() { lightbox.hidden = true; }
document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lightbox.hidden) closeLightbox(); });

/* ---------- RSVP & ucapan (localStorage, demo) ---------- */
const STORE_KEY = "budi-ani-wishes";
const seedWishes = [
  { name: "Rina Amelia", attend: "Hadir", message: "Selamat Budi & Ani! Semoga lancar sampai hari-H dan menjadi keluarga sakinah, mawaddah, warahmah." },
  { name: "Dimas Prasetyo", attend: "Hadir", message: "Akhirnya! Doa terbaik untuk kalian berdua. Sampai jumpa di Karangduwet." },
];
let wishes;
try {
  wishes = JSON.parse(localStorage.getItem(STORE_KEY)) || seedWishes;
} catch {
  wishes = seedWishes;
}

const wishList = document.getElementById("wishList");
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
function renderWishes() {
  wishList.innerHTML = wishes.map((w) => `
    <li>
      <div class="wish-head"><strong>${escapeHtml(w.name)}</strong><span class="wish-badge">${escapeHtml(w.attend)}</span></div>
      <p>${escapeHtml(w.message)}</p>
    </li>`).join("");
}
renderWishes();

document.getElementById("rsvpForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("rsvpName").value.trim();
  const attend = document.getElementById("rsvpAttend").value;
  const message = document.getElementById("rsvpMessage").value.trim();
  if (!name || !message) return;
  wishes.unshift({ name, attend, message });
  try { localStorage.setItem(STORE_KEY, JSON.stringify(wishes)); } catch {}
  renderWishes();
  e.target.reset();
  showToast("Matur nuwun, ucapan Anda terkirim");
});

/* ---------- Animasi muncul saat scroll ---------- */
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
