(() => {
  "use strict";

  /* ---------------------------------------------------
     STATE & CUSTOM MESSAGE (URL-hash shareable)
  --------------------------------------------------- */
  const DEFAULT_DATA = {
    sender: "Đếm ngược",
    eyebrow: "HOÀI TRÂMMM",
    headline: "CHÚC MỪNG NĂM MỚI",
    body: "Cảm ơn vì một năm qua. Chúc Trâm có một năm mới tràn đầy năng lượng.",
    sign: "— Luôn rạng rỡ nhé"
  };

  function encodeData(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeData(str) {
    try {
      const pad = str.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(pad);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      if (!parsed || typeof parsed !== "object") return null;
      return {
        sender: String(parsed.sender || DEFAULT_DATA.sender).slice(0, 64),
        eyebrow: String(parsed.eyebrow || DEFAULT_DATA.eyebrow).slice(0, 48),
        headline: String(parsed.headline || DEFAULT_DATA.headline).slice(0, 90),
        body: String(parsed.body || DEFAULT_DATA.body).slice(0, 320),
        sign: String(parsed.sign || DEFAULT_DATA.sign).slice(0, 48)
      };
    } catch {
      return null;
    }
  }

  let messageData = { ...DEFAULT_DATA };
  if (location.hash && location.hash.startsWith("#g=")) {
    const loaded = decodeData(location.hash.slice(3));
    if (loaded) messageData = loaded;
  }

  const $ = (id) => document.getElementById(id);
  const canvas = $("skyCanvas");
  const ctx = canvas.getContext("2d");
  const introEl = $("intro");
  const startBtn = $("startBtn");
  const flashOverlay = $("flashOverlay");
  const hudEl = $("hud");
  const msgCard = $("messageCard");
  const toastEl = $("toast");

  function applyMessageToDOM() {
    $("hudSender").textContent = messageData.sender;
    $("msgEyebrow").textContent = messageData.eyebrow;
    $("msgHeadline").textContent = messageData.headline;
    $("msgBody").textContent = messageData.body;
    $("msgSign").textContent = messageData.sign;
  }
  applyMessageToDOM();

  let toastTimer = null;
  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------------------------------------------------
     WEB AUDIO API — SYNTHESIZED FIREWORKS & CHIME
  --------------------------------------------------- */
  class FireworkAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.muted = false;
    }

    unlock() {
      if (this.muted) return;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          const sr = this.ctx.sampleRate;
          this.noiseBuf = this.ctx.createBuffer(1, sr * 1.5, sr);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
        }
        if (this.ctx.state === "suspended") this.ctx.resume();
      } catch {}
    }

    toggleMute() {
      this.muted = !this.muted;
      $("iconSoundOn").style.display = this.muted ? "none" : "block";
      $("iconSoundOff").style.display = this.muted ? "block" : "none";
      $("soundBtn").setAttribute("aria-label", this.muted ? "Bật âm thanh" : "Tắt âm thanh");
      if (!this.muted) this.unlock();
    }

    playLaunch() {
      if (this.muted || !this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(620 + Math.random() * 260, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.32);
      filter.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.45);
    }

    playBurst(power = 1, crackle = false) {
      if (this.muted || !this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;

      // Deep thump
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      const startFreq = 105 + Math.random() * 32;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);

      const oGain = this.ctx.createGain();
      oGain.gain.setValueAtTime(Math.min(0.24, 0.16 * power), now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(oGain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);

      // Filtered noise burst tail
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400 + Math.random() * 600, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 1.05);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(0.18, 0.11 * power), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

      src.connect(filter).connect(nGain).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 1.18);

      // Optional crisp crackles
      if (crackle) {
        const count = 4 + Math.floor(Math.random() * 4);
        for (let i = 0; i < count; i++) {
          const t = now + 0.18 + Math.random() * 0.65;
          const cSrc = this.ctx.createBufferSource();
          cSrc.buffer = this.noiseBuf;
          const hp = this.ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 2600 + Math.random() * 1400;
          const cGain = this.ctx.createGain();
          cGain.gain.setValueAtTime(0.04, t);
          cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
          cSrc.connect(hp).connect(cGain).connect(this.ctx.destination);
          cSrc.start(t);
          cSrc.stop(t + 0.055);
        }
      }
    }

    playRevealChime() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Warm Cmaj9 shimmer
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.09);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + i * 0.09);
        g.gain.linearRampToValueAtTime(0.032, now + i * 0.09 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 1.8);

        osc.connect(g).connect(this.ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 1.85);
      });
    }
  }

  const audio = new FireworkAudio();

  /* ---------------------------------------------------
     CANVAS SIZING & OFF-SCREEN CITY SKYLINE
  --------------------------------------------------- */
  let W = 0;
  let H = 0;
  let DPR = 1;
  let horizonY = 0; // waterline Y

  const skyLayer = document.createElement("canvas");
  const skyCtx = skyLayer.getContext("2d");
  const skylineLayer = document.createElement("canvas");
  const skylineCtx = skylineLayer.getContext("2d");

  let stars = [];
  let windows = [];
  let lampPosts = [];

  function buildStarfield() {
    stars = [];
    const count = Math.min(210, Math.floor((W * horizonY) / 4800));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * horizonY * 0.86,
        r: 0.55 + Math.random() * 1.45,
        baseAlpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 2.1,
        hue: Math.random() < 0.2 ? "#ffe8bc" : Math.random() < 0.14 ? "#c9ebff" : "#ffffff"
      });
    }
  }

  function buildSkyGradient() {
    skyLayer.width = W;
    skyLayer.height = H;
    const g = skyCtx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.0, "#05050b");
    g.addColorStop(0.45, "#0d0b18");
    g.addColorStop(0.68, "#1e162a");
    g.addColorStop(0.815, "#321f30");
    g.addColorStop(0.835, "#19111f");
    g.addColorStop(1.0, "#07060d");
    skyCtx.fillStyle = g;
    skyCtx.fillRect(0, 0, W, H);

    // Soft warm horizon glow
    const hg = skyCtx.createRadialGradient(W * 0.5, horizonY, W * 0.02, W * 0.5, horizonY, W * 0.58);
    hg.addColorStop(0, "rgba(214, 134, 96, 0.20)");
    hg.addColorStop(0.45, "rgba(130, 74, 108, 0.10)");
    hg.addColorStop(1, "rgba(0, 0, 0, 0)");
    skyCtx.fillStyle = hg;
    skyCtx.fillRect(0, 0, W, horizonY + 40);
  }

  // Detailed TP. Hồ Chí Minh inspired skyline
  function buildSkyline() {
    skylineLayer.width = W;
    skylineLayer.height = H;
    skylineCtx.clearRect(0, 0, W, H);
    windows = [];
    lampPosts = [];

    const base = horizonY;
    const scale = Math.max(0.62, Math.min(1.22, W / 1280));
    const sil = "#0d0b14";
    const silBack = "#16111e";

    function drawRect(x, y, w, h, color = sil, winProb = 0.28) {
      skylineCtx.fillStyle = color;
      skylineCtx.fillRect(x, y, w, h);
      if (winProb > 0 && w >= 18 && h >= 26) {
        const cols = Math.floor((w - 8) / 7);
        const rows = Math.floor((h - 10) / 9);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (Math.random() < winProb) {
              windows.push({
                x: x + 5 + c * 7,
                y: y + 6 + r * 9,
                w: 2.2,
                h: 3.1,
                alpha: 0.3 + Math.random() * 0.65,
                color: Math.random() < 0.16 ? "#ffd28a" : Math.random() < 0.1 ? "#b8e7ff" : "#ffe9bc",
                twinkle: Math.random() < 0.25,
                phase: Math.random() * Math.PI * 2
              });
            }
          }
        }
      }
    }

    // Far background misty hills / towers
    const backBlocks = [
      [0.03, 46, 52], [0.11, 60, 74], [0.22, 42, 62], [0.47, 50, 88],
      [0.67, 68, 96], [0.80, 56, 78], [0.91, 64, 62]
    ];
    backBlocks.forEach(([xf, wf, hf]) => {
      drawRect(xf * W, base - hf * scale, wf * scale, hf * scale, silBack, 0.08);
    });

    // Foreground left cluster
    drawRect(0.01 * W, base - 34 * scale, 48 * scale, 34 * scale, sil, 0.2);
    drawRect(0.095 * W, base - 64 * scale, 38 * scale, 64 * scale, sil, 0.24);
    drawRect(0.145 * W, base - 46 * scale, 46 * scale, 46 * scale, sil, 0.18);
    drawRect(0.18 * W, base - 74 * scale, 32 * scale, 74 * scale, sil, 0.28);

    // City Hall (UBND TP.HCM) inspired silhouette
    const chX = 0.225 * W;
    const chW = 112 * scale;
    const chH = 38 * scale;
    drawRect(chX, base - chH, chW, chH, sil, 0.22);
    drawRect(chX + 12 * scale, base - 50 * scale, 88 * scale, 12 * scale, sil, 0.15);
    // Arches
    skylineCtx.fillStyle = "rgba(255, 224, 165, 0.22)";
    for (let i = 0; i < 6; i++) {
      skylineCtx.beginPath();
      skylineCtx.arc(chX + (20 + i * 14) * scale, base - 10 * scale, 3.2 * scale, Math.PI, 0);
      skylineCtx.fill();
    }
    // Central clock spire
    drawRect(chX + 49 * scale, base - 68 * scale, 14 * scale, 22 * scale, sil, 0);
    skylineCtx.fillStyle = sil;
    skylineCtx.beginPath();
    skylineCtx.moveTo(chX + 49 * scale, base - 68 * scale);
    skylineCtx.lineTo(chX + 56 * scale, base - 86 * scale);
    skylineCtx.lineTo(chX + 63 * scale, base - 68 * scale);
    skylineCtx.closePath();
    skylineCtx.fill();
    // tiny illuminated clock
    windows.push({
      x: chX + 54 * scale, y: base - 60 * scale, w: 4 * scale, h: 4 * scale,
      alpha: 0.85, color: "#ffe1a6", twinkle: false, phase: 0
    });

    // Notre-Dame Cathedral twin spires (Nhà thờ Đức Bà)
    const ndX = 0.348 * W;
    drawRect(ndX, base - 64 * scale, 56 * scale, 64 * scale, sil, 0.12);
    // Twin towers
    for (const ox of [0, 36 * scale]) {
      drawRect(ndX + ox, base - 88 * scale, 20 * scale, 24 * scale, sil, 0.08);
      skylineCtx.fillStyle = sil;
      skylineCtx.beginPath();
      skylineCtx.moveTo(ndX + ox - 1 * scale, base - 88 * scale);
      skylineCtx.lineTo(ndX + ox + 10 * scale, base - 122 * scale);
      skylineCtx.lineTo(ndX + ox + 21 * scale, base - 88 * scale);
      skylineCtx.closePath();
      skylineCtx.fill();
    }
    // Rose window glow
    windows.push({
      x: ndX + 25 * scale, y: base - 46 * scale, w: 6 * scale, h: 6 * scale,
      alpha: 0.62, color: "#ffcf94", twinkle: false, phase: 0
    });

    // Bitexco Financial Tower + Helipad
    const bx = 0.44 * W;
    const bw = 42 * scale;
    const bh = 148 * scale;
    skylineCtx.fillStyle = sil;
    skylineCtx.beginPath();
    skylineCtx.moveTo(bx, base);
    skylineCtx.lineTo(bx + 4 * scale, base - bh + 22 * scale);
    skylineCtx.quadraticCurveTo(bx + bw * 0.5, base - bh - 12 * scale, bx + bw - 2 * scale, base - bh + 28 * scale);
    skylineCtx.lineTo(bx + bw, base);
    skylineCtx.closePath();
    skylineCtx.fill();
    // Helipad cantilever
    skylineCtx.fillStyle = sil;
    skylineCtx.beginPath();
    skylineCtx.ellipse(bx + bw + 9 * scale, base - bh + 38 * scale, 13 * scale, 3.2 * scale, -0.06, 0, Math.PI * 2);
    skylineCtx.fill();
    // Bitexco glowing windows
    for (let r = 0; r < 14; r++) {
      const yy = base - 14 * scale - r * 9 * scale;
      const inset = (r / 14) * 5 * scale;
      for (let c = 0; c < 4; c++) {
        if (Math.random() < 0.45) {
          windows.push({
            x: bx + 6 * scale + inset + c * 6.5 * scale,
            y: yy,
            w: 2.2,
            h: 2.8,
            alpha: 0.35 + Math.random() * 0.6,
            color: Math.random() < 0.3 ? "#b8ecff" : "#ffe7ba",
            twinkle: Math.random() < 0.28,
            phase: Math.random() * Math.PI * 2
          });
        }
      }
    }

    // Mid cluster between Bitexco & Ba Son Bridge
    drawRect(0.492 * W, base - 58 * scale, 32 * scale, 58 * scale, sil, 0.25);
    drawRect(0.518 * W, base - 42 * scale, 26 * scale, 42 * scale, sil, 0.22);

    // Ba Son cable-stayed bridge (Cầu Ba Son)
    const brStart = 0.535 * W;
    const brEnd = 0.668 * W;
    const pylonX = 0.618 * W;
    const pylonTopY = base - 94 * scale;
    // Deck
    skylineCtx.fillStyle = sil;
    skylineCtx.fillRect(brStart, base - 16 * scale, brEnd - brStart, 5 * scale);
    // Slanted curved pylon
    skylineCtx.strokeStyle = sil;
    skylineCtx.lineWidth = 6.5 * scale;
    skylineCtx.beginPath();
    skylineCtx.moveTo(pylonX - 18 * scale, base);
    skylineCtx.quadraticCurveTo(pylonX - 8 * scale, base - 54 * scale, pylonX + 4 * scale, pylonTopY);
    skylineCtx.stroke();
    // Stay cables
    skylineCtx.strokeStyle = "rgba(255, 224, 178, 0.28)";
    skylineCtx.lineWidth = 0.9;
    for (let i = 0; i < 8; i++) {
      const anchorY = pylonTopY + (i * 5.2 * scale);
      const anchorX = pylonX + 2 * scale - i * 1.1 * scale;
      const deckX = brStart + 6 * scale + i * 10 * scale;
      skylineCtx.beginPath();
      skylineCtx.moveTo(anchorX, anchorY);
      skylineCtx.lineTo(deckX, base - 14 * scale);
      skylineCtx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const anchorY = pylonTopY + (i * 6.5 * scale);
      const deckX = pylonX + 8 * scale + i * 10.5 * scale;
      skylineCtx.beginPath();
      skylineCtx.moveTo(pylonX + 2 * scale, anchorY);
      skylineCtx.lineTo(deckX, base - 14 * scale);
      skylineCtx.stroke();
    }

    // Right cluster leading to Landmark 81
    drawRect(0.675 * W, base - 76 * scale, 28 * scale, 76 * scale, sil, 0.34);
    drawRect(0.698 * W, base - 94 * scale, 26 * scale, 94 * scale, sil, 0.32);

    // Landmark 81 stepped iconic tower
    const lmX = 0.728 * W;
    const tubes = [
      [0, 128], [7, 168], [14, 212], [22, 188], [30, 146], [38, 108]
    ];
    tubes.forEach(([ox, th]) => {
      drawRect(lmX + ox * scale, base - th * scale, 9.2 * scale, th * scale, sil, 0.48);
      // Subtle rim highlight along each tube edge
      skylineCtx.fillStyle = "rgba(255, 224, 178, 0.14)";
      skylineCtx.fillRect(lmX + ox * scale, base - th * scale, 1.1, th * scale);
    });
    // Spire tip
    skylineCtx.strokeStyle = "rgba(255, 232, 198, 0.36)";
    skylineCtx.lineWidth = 2.0 * scale;
    skylineCtx.beginPath();
    skylineCtx.moveTo(lmX + 18.6 * scale, base - 212 * scale);
    skylineCtx.lineTo(lmX + 18.6 * scale, base - 242 * scale);
    skylineCtx.stroke();
    // Top glowing beacon
    windows.push({
      x: lmX + 17.0 * scale, y: base - 245 * scale, w: 3.6, h: 3.6,
      alpha: 0.98, color: "#ff9ab0", twinkle: true, phase: 0.5
    });

    // Far right towers
    drawRect(0.778 * W, base - 82 * scale, 32 * scale, 82 * scale, sil, 0.3);
    drawRect(0.812 * W, base - 58 * scale, 28 * scale, 58 * scale, sil, 0.25);
    drawRect(0.858 * W, base - 44 * scale, 40 * scale, 44 * scale, sil, 0.2);
    drawRect(0.92 * W, base - 60 * scale, 42 * scale, 60 * scale, sil, 0.24);
    drawRect(0.96 * W, base - 36 * scale, 54 * scale, 36 * scale, sil, 0.16);

    // Waterfront promenade ground strip
    skylineCtx.fillStyle = "#08070e";
    skylineCtx.fillRect(0, base - 2, W, 6);

    // Warm riverside lamps
    const lampStep = Math.max(46, 76 * scale);
    for (let lx = 24; lx < W - 20; lx += lampStep) {
      if (Math.random() < 0.72) {
        lampPosts.push({ x: lx + (Math.random() - 0.5) * 14, y: base + 1, alpha: 0.55 + Math.random() * 0.4 });
      }
    }
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    horizonY = Math.floor(H * 0.825);
    buildSkyGradient();
    buildStarfield();
    buildSkyline();
  }

  window.addEventListener("resize", resize);
  resize();

  /* ---------------------------------------------------
     FIREWORKS ENGINE — MULTI-SHELL & PARTICLE PHYSICS
  --------------------------------------------------- */
  const PALETTES = [
    ["#fff6d9", "#f8c96b", "#ea9238"], // Champagne Gold
    ["#ffe4ef", "#ff96b9", "#f05c8d"], // Rose Blossom
    ["#e6fbff", "#8de6ff", "#4aa9f2"], // Pearl Cyan
    ["#fff4e0", "#ffb478", "#ff6d62"], // Coral Amber
    ["#f6ffeb", "#b6f2a6", "#58d4a0"], // Mint Starlight
    ["#fff7df", "#f4cb7e", "#ff9ebc"], // Gold & Blush
    ["#f2e9ff", "#c8a9ff", "#8de6ff"]  // Aurora Pastel
  ];

  const rockets = [];
  const particles = [];
  const ambientGlows = [];
  const reflectionBursts = [];
  const shootingStars = [];

  const MAX_PARTICLES = 2400;

  function randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Generate sample points for "2027" text burst
  function sampleTextPoints(text, centerX, centerY, targetWidth) {
    const off = document.createElement("canvas");
    const octx = off.getContext("2d");
    const fontSize = Math.floor(Math.max(54, Math.min(138, targetWidth / 2.7)));
    off.width = Math.floor(fontSize * 3.8);
    off.height = Math.floor(fontSize * 1.45);
    octx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillStyle = "#fff";
    octx.fillText(text, off.width / 2, off.height / 2);

    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const pts = [];
    const step = fontSize > 95 ? 5 : 4;
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const a = img[(y * off.width + x) * 4 + 3];
        if (a > 128) {
          pts.push({
            dx: (x - off.width / 2),
            dy: (y - off.height / 2)
          });
        }
      }
    }
    return pts;
  }

  function addParticle(p) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push(p);
  }

  function spawnRocket(targetX, targetY, options = {}) {
    const startX = options.startX ?? (W * 0.14 + Math.random() * W * 0.72);
    const startY = horizonY - 4;
    const tx = Math.max(40, Math.min(W - 40, targetX));
    const ty = Math.max(58, Math.min(horizonY - 90, targetY));

    const dist = Math.hypot(tx - startX, ty - startY);
    const duration = Math.max(0.55, Math.min(1.05, dist / 620));

    rockets.push({
      x: startX,
      y: startY,
      sx: startX,
      sy: startY,
      tx,
      ty,
      t: 0,
      duration,
      palette: options.palette || randomChoice(PALETTES),
      type: options.type || randomChoice(["peony", "chrysanthemum", "willow", "ring", "heart", "strobe"]),
      power: options.power || (0.9 + Math.random() * 0.45),
      textBurst: options.textBurst || null,
      trail: []
    });

    audio.playLaunch();
  }

  function explode(r) {
    const [cCore, cMid, cOuter] = r.palette;
    const power = r.power;

    ambientGlows.push({
      x: r.x,
      y: r.y,
      radius: 170 * power,
      color: cMid,
      alpha: 0.24 * power,
      decay: 0.85
    });

    reflectionBursts.push({
      x: r.x,
      width: 90 * power,
      color: cMid,
      alpha: 0.55 * power,
      decay: 0.48
    });

    if (r.textBurst) {
      audio.playBurst(1.15, true);
      const pts = sampleTextPoints(r.textBurst, r.x, r.y, Math.min(W * 0.56, 390));
      pts.forEach((pt) => {
        addParticle({
          x: r.x + pt.dx * 0.92 + (Math.random() - 0.5) * 2.2,
          y: r.y + pt.dy * 0.92 + (Math.random() - 0.5) * 2.2,
          vx: pt.dx * 0.1 + (Math.random() - 0.5) * 8,
          vy: pt.dy * 0.1 + (Math.random() - 0.5) * 8,
          gravity: 3.8,
          drag: 0.92,
          size: 1.9 + Math.random() * 1.15,
          color: Math.random() < 0.45 ? "#fff9e2" : "#f7cb74",
          alpha: 1,
          decay: 0.17 + Math.random() * 0.11,
          twinkle: true,
          trail: [],
          maxTrail: 2
        });
      });
      return;
    }

    const isCrackle = r.type === "strobe" || r.type === "willow";
    audio.playBurst(power, isCrackle);

    if (r.type === "heart") {
      // Double concentric heart burst
      const layers = [
        { count: 52, speed: 9.8 * power, color: cMid },
        { count: 34, speed: 6.1 * power, color: cCore }
      ];
      layers.forEach((layer) => {
        for (let i = 0; i < layer.count; i++) {
          const a = (i / layer.count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(a), 3);
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          addParticle({
            x: r.x,
            y: r.y,
            vx: hx * layer.speed,
            vy: hy * layer.speed,
            gravity: 48,
            drag: 0.962,
            size: 2.1 + Math.random() * 1.2,
            color: i % 3 === 0 ? cCore : layer.color,
            alpha: 1,
            decay: 0.42 + Math.random() * 0.16,
            twinkle: true,
            trail: [],
            maxTrail: 5
          });
        }
      });
      return;
    }

    if (r.type === "ring") {
      const count = 48;
      const speed = 175 * power;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        addParticle({
          x: r.x,
          y: r.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          gravity: 54,
          drag: 0.958,
          size: 2.3,
          color: cMid,
          alpha: 1,
          decay: 0.52 + Math.random() * 0.14,
          twinkle: false,
          trail: [],
          maxTrail: 5
        });
      }
      // Contrasting inner cluster
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (45 + Math.random() * 60) * power;
        addParticle({
          x: r.x,
          y: r.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 58,
          drag: 0.95,
          size: 1.9,
          color: cCore,
          alpha: 1,
          decay: 0.65 + Math.random() * 0.2,
          twinkle: true,
          trail: [],
          maxTrail: 3
        });
      }
      return;
    }

    if (r.type === "willow") {
      const count = Math.floor(88 * power);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (55 + Math.random() * 145) * power;
        addParticle({
          x: r.x,
          y: r.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 88,
          drag: 0.946,
          size: 1.7 + Math.random() * 1.1,
          color: Math.random() < 0.35 ? "#fff4d2" : "#f2be6b",
          alpha: 1,
          decay: 0.28 + Math.random() * 0.14,
          twinkle: true,
          trail: [],
          maxTrail: 9
        });
      }
      return;
    }

    // Peony / Chrysanthemum / Strobe
    const count = Math.floor((r.type === "chrysanthemum" ? 96 : 74) * power);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (Math.pow(Math.random(), 0.45) * 195 + 32) * power;
      const colorRoll = Math.random();
      const col = colorRoll < 0.25 ? cCore : colorRoll < 0.72 ? cMid : cOuter;
      addParticle({
        x: r.x,
        y: r.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: r.type === "chrysanthemum" ? 68 : 60,
        drag: r.type === "chrysanthemum" ? 0.964 : 0.954,
        size: 1.8 + Math.random() * 1.4,
        color: col,
        alpha: 1,
        decay: (r.type === "chrysanthemum" ? 0.38 : 0.5) + Math.random() * 0.2,
        twinkle: r.type === "strobe" || Math.random() < 0.28,
        trail: [],
        maxTrail: r.type === "chrysanthemum" ? 8 : 5
      });
    }
  }

  /* ---------------------------------------------------
     CHOREOGRAPHED SHOW TIMELINE & AMBIENT MODE
  --------------------------------------------------- */
  let started = false;
  let ambientTimer = 0;
  let showTimers = [];
  let msgVisible = false;
  let uiClean = false;

  function clearShowTimers() {
    showTimers.forEach((t) => clearTimeout(t));
    showTimers = [];
  }

  function schedule(ms, fn) {
    const id = setTimeout(fn, ms);
    showTimers.push(id);
  }

  function showMessage(playChime = false) {
    msgVisible = true;
    msgCard.classList.add("show");
    if (playChime) audio.playRevealChime();
  }

  function hideMessage() {
    msgVisible = false;
    msgCard.classList.remove("show");
  }

  function launchFinale() {
    const count = 9;
    for (let i = 0; i < count; i++) {
      schedule(i * 190, () => {
        const tx = W * (0.12 + (i / (count - 1)) * 0.76) + (Math.random() - 0.5) * 40;
        const ty = horizonY * (0.2 + Math.random() * 0.34);
        const types = ["peony", "willow", "chrysanthemum", "heart", "ring", "strobe"];
        spawnRocket(tx, ty, {
          palette: PALETTES[i % PALETTES.length],
          type: types[i % types.length],
          power: 1.15 + Math.random() * 0.25
        });
      });
    }
  }

  function runChoreographedShow() {
    clearShowTimers();
    hideMessage();

    // Opening triple golden sweep
    schedule(180, () => spawnRocket(W * 0.28, horizonY * 0.38, { type: "peony", palette: PALETTES[0], power: 1.1 }));
    schedule(520, () => spawnRocket(W * 0.72, horizonY * 0.36, { type: "peony", palette: PALETTES[0], power: 1.1 }));
    schedule(900, () => spawnRocket(W * 0.50, horizonY * 0.28, { type: "willow", palette: PALETTES[0], power: 1.32 }));

    // Romantic & colorful mid-act
    schedule(2100, () => spawnRocket(W * 0.26, horizonY * 0.32, { type: "heart", palette: PALETTES[1], power: 1.05 }));
    schedule(2500, () => spawnRocket(W * 0.74, horizonY * 0.31, { type: "heart", palette: PALETTES[5], power: 1.05 }));
    schedule(3300, () => spawnRocket(W * 0.42, horizonY * 0.34, { type: "ring", palette: PALETTES[2], power: 1.12 }));
    schedule(3700, () => spawnRocket(W * 0.60, horizonY * 0.30, { type: "chrysanthemum", palette: PALETTES[3], power: 1.15 }));

    // Golden "2027" sparkling sky text above the skyline!
    schedule(4100, () => {
      spawnRocket(W * 0.50, Math.max(138, horizonY * 0.34), {
        startX: W * 0.50,
        textBurst: "2027",
        palette: PALETTES[0],
        power: 1.28
      });
    });

    // Radiant willow curtain flanking 2027
    schedule(4600, () => {
      spawnRocket(W * 0.18, horizonY * 0.34, { type: "willow", palette: PALETTES[0], power: 1.12 });
      spawnRocket(W * 0.82, horizonY * 0.34, { type: "willow", palette: PALETTES[0], power: 1.12 });
    });

    // Gently bloom the radiant message card above the skyline!
    schedule(7200, () => {
      showMessage(true);
    });

    // Soft joyful finale sparks framing the card
    schedule(8500, () => spawnRocket(W * 0.16, horizonY * 0.28, { type: "peony", palette: PALETTES[1], power: 1.08 }));
    schedule(9050, () => spawnRocket(W * 0.84, horizonY * 0.28, { type: "chrysanthemum", palette: PALETTES[2], power: 1.08 }));
    schedule(9900, () => spawnRocket(W * 0.24, horizonY * 0.44, { type: "ring", palette: PALETTES[4], power: 0.96 }));
    schedule(10400, () => spawnRocket(W * 0.76, horizonY * 0.42, { type: "strobe", palette: PALETTES[6], power: 0.96 }));
  }

  /* ---------------------------------------------------
     COUNTDOWN TO 2027
  --------------------------------------------------- */
  const target2027 = new Date("2027-01-01T00:00:00");

  function updateCountdown() {
    const now = new Date();
    const diff = target2027.getTime() - now.getTime();
    const label = $("countdownLabel");
    const clock = $("countdownClock");

    if (diff <= 0) {
      label.style.display = "inline";
      label.textContent = "Chúc mừng năm mới";
      clock.textContent = "2027";
      return;
    }
    const totalSec = Math.floor(diff / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    label.style.display = "none";
    label.textContent = "";
    clock.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  /* ---------------------------------------------------
     RENDER LOOP
  --------------------------------------------------- */
  let lastTime = performance.now();

  function maybeSpawnShootingStar() {
    if (shootingStars.length < 1 && Math.random() < 0.0025) {
      shootingStars.push({
        x: W * (0.15 + Math.random() * 0.7),
        y: Math.random() * horizonY * 0.35,
        vx: -260 - Math.random() * 140,
        vy: 85 + Math.random() * 65,
        alpha: 0.9,
        len: 55 + Math.random() * 45
      });
    }
  }

  function render(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Ambient gentle fireworks after intro
    if (started) {
      ambientTimer -= dt;
      if (ambientTimer <= 0) {
        const delay = msgVisible ? 1.7 + Math.random() * 1.4 : 1.05 + Math.random() * 1.15;
        ambientTimer = delay;
        const sidePick = Math.random();
        let tx;
        if (msgVisible && sidePick < 0.78) {
          // Favor left & right framing around the message card
          tx = Math.random() < 0.5
            ? W * (0.08 + Math.random() * 0.24)
            : W * (0.68 + Math.random() * 0.24);
        } else {
          tx = W * (0.12 + Math.random() * 0.76);
        }
        const ty = horizonY * (0.18 + Math.random() * 0.36);
        spawnRocket(tx, ty);
      }
    }

    // 1. Base Sky Gradient
    ctx.drawImage(skyLayer, 0, 0);

    // 2. Twinkling Stars
    const timeSec = now * 0.001;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.65 + 0.35 * Math.sin(timeSec * s.speed + s.phase);
      ctx.globalAlpha = s.baseAlpha * tw;
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Occasional Shooting Star
    maybeSpawnShootingStar();
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const ss = shootingStars[i];
      ss.x += ss.vx * dt;
      ss.y += ss.vy * dt;
      ss.alpha -= dt * 0.85;
      if (ss.alpha <= 0) {
        shootingStars.splice(i, 1);
        continue;
      }
      const grad = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 0.22, ss.y - ss.vy * 0.22);
      grad.addColorStop(0, `rgba(255, 248, 228, ${ss.alpha})`);
      grad.addColorStop(1, "rgba(255, 248, 228, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - ss.vx * 0.22, ss.y - ss.vy * 0.22);
      ctx.stroke();
    }

    // 4. Atmospheric Sky Glows from Explosions
    ctx.globalCompositeOperation = "lighter";
    for (let i = ambientGlows.length - 1; i >= 0; i--) {
      const g = ambientGlows[i];
      g.alpha -= g.decay * dt * 0.42;
      if (g.alpha <= 0.005) {
        ambientGlows.splice(i, 1);
        continue;
      }
      const rad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.radius);
      rad.addColorStop(0, hexToRgba(g.color, g.alpha));
      rad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    // 5. Update & Draw Rockets (behind skyline edge for realism)
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt / r.duration;
      const ease = 1 - Math.pow(1 - Math.min(1, r.t), 2.15);
      r.x = r.sx + (r.tx - r.sx) * ease;
      r.y = r.sy + (r.ty - r.sy) * ease;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 12) r.trail.shift();

      // Rocket trail
      for (let j = 1; j < r.trail.length; j++) {
        const frac = j / r.trail.length;
        ctx.strokeStyle = `rgba(255, 228, 170, ${frac * 0.72})`;
        ctx.lineWidth = 1.2 + frac * 1.4;
        ctx.beginPath();
        ctx.moveTo(r.trail[j - 1].x, r.trail[j - 1].y);
        ctx.lineTo(r.trail[j].x, r.trail[j].y);
        ctx.stroke();
      }

      // Glowing head
      ctx.fillStyle = "#fff9e8";
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.6, 0, Math.PI * 2);
      ctx.fill();

      if (r.t >= 1) {
        explode(r);
        rockets.splice(i, 1);
      }
    }

    // 6. Update & Draw Particles (additive glow)
    ctx.globalCompositeOperation = "lighter";
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > p.maxTrail) p.trail.shift();

      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy *= dragPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= p.decay * dt;

      if (p.alpha <= 0.01 || p.y > H + 30) {
        particles.splice(i, 1);
        continue;
      }

      let drawAlpha = p.alpha;
      if (p.twinkle && p.alpha < 0.72) {
        drawAlpha *= 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 22 + i * 1.7));
      }

      // Trail line
      if (p.trail.length > 1) {
        ctx.strokeStyle = hexToRgba(p.color, drawAlpha * 0.55);
        ctx.lineWidth = Math.max(0.8, p.size * 0.85);
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let j = 1; j < p.trail.length; j++) {
          ctx.lineTo(p.trail[j].x, p.trail[j].y);
        }
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Bright spark head
      ctx.fillStyle = hexToRgba(p.color, drawAlpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    // 7. Skyline Silhouette + Twinkling Lit Windows
    ctx.drawImage(skylineLayer, 0, 0);

    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      const a = w.twinkle
        ? w.alpha * (0.45 + 0.55 * Math.sin(timeSec * 2.4 + w.phase))
        : w.alpha;
      ctx.globalAlpha = a;
      ctx.fillStyle = w.color;
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    ctx.globalAlpha = 1;

    // 8. Shimmering River Water Reflections
    const riverH = H - horizonY;
    const riverGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    riverGrad.addColorStop(0, "rgba(28, 19, 34, 0.72)");
    riverGrad.addColorStop(0.55, "rgba(12, 10, 20, 0.90)");
    riverGrad.addColorStop(1, "rgba(5, 5, 10, 0.98)");
    ctx.fillStyle = riverGrad;
    ctx.fillRect(0, horizonY, W, riverH);

    // Steady warm streetlamp vertical shimmer reflections
    for (let i = 0; i < lampPosts.length; i++) {
      const lp = lampPosts[i];
      ctx.fillStyle = `rgba(255, 224, 158, ${lp.alpha})`;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 1.6, 0, Math.PI * 2);
      ctx.fill();

      const colGrad = ctx.createLinearGradient(0, horizonY + 2, 0, horizonY + riverH * 0.52);
      colGrad.addColorStop(0, `rgba(255, 214, 148, ${lp.alpha * 0.22})`);
      colGrad.addColorStop(1, "rgba(255, 214, 148, 0)");
      ctx.fillStyle = colGrad;
      ctx.fillRect(lp.x - 1.5, horizonY + 2, 3, riverH * 0.5);

      for (let s = 1; s <= 4; s++) {
        const ry = horizonY + 5 + s * (riverH * 0.1) + Math.sin(timeSec * 1.9 + lp.x + s) * 1.5;
        const wave = Math.sin(timeSec * 2.4 + lp.x * 0.08 + s * 1.7) * 2.2;
        ctx.fillStyle = `rgba(255, 220, 156, ${(lp.alpha * 0.18) / s})`;
        ctx.fillRect(lp.x - (2.2 + s * 0.7) + wave, ry, 4.4 + s * 1.4, 1.2);
      }
    }

    // Dynamic firework burst reflections on the Saigon River (soft glow + ripples)
    ctx.globalCompositeOperation = "lighter";
    for (let i = reflectionBursts.length - 1; i >= 0; i--) {
      const rb = reflectionBursts[i];
      rb.alpha -= rb.decay * dt * 0.5;
      if (rb.alpha <= 0.01) {
        reflectionBursts.splice(i, 1);
        continue;
      }
      // Soft vertical water glow column
      const poolW = rb.width * 1.35;
      const poolH = riverH * 0.92;
      ctx.save();
      ctx.translate(rb.x, horizonY + poolH * 0.34);
      ctx.scale(1, poolH / (poolW * 1.6));
      const rad = ctx.createRadialGradient(0, 0, 2, 0, 0, poolW);
      rad.addColorStop(0, hexToRgba(rb.color, rb.alpha * 0.3));
      rad.addColorStop(0.55, hexToRgba(rb.color, rb.alpha * 0.12));
      rad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(0, 0, poolW, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Delicate shimmering ripple glints
      for (let s = 0; s < 14; s++) {
        const frac = s / 14;
        const ry = horizonY + 4 + frac * (riverH - 10);
        const wave = Math.sin(timeSec * 4.2 + s * 1.9 + rb.x * 0.03) * (4 + frac * 12);
        const rw = rb.width * (0.28 + Math.sin(timeSec * 3.1 + s) * 0.1 + frac * 0.36);
        const a = rb.alpha * (1 - frac * 0.78) * 0.24;
        const g = ctx.createLinearGradient(rb.x - rw + wave, ry, rb.x + rw + wave, ry);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(0.5, hexToRgba(rb.color, a));
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(rb.x - rw + wave, ry, rw * 2, 1.4 + frac * 1.2);
      }
    }
    ctx.globalCompositeOperation = "source-over";

    requestAnimationFrame(render);
  }

  const rgbaCache = new Map();
  function hexToRgba(hex, alpha) {
    let rgb = rgbaCache.get(hex);
    if (!rgb) {
      const clean = hex.replace("#", "");
      const n = parseInt(clean, 16);
      rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      rgbaCache.set(hex, rgb);
    }
    return `rgba(${rgb},${alpha.toFixed(3)})`;
  }

  requestAnimationFrame(render);

  /* ---------------------------------------------------
     INTERACTIONS
  --------------------------------------------------- */
  startBtn.addEventListener("click", () => {
    if (started) return;
    started = true;
    audio.unlock();
    introEl.classList.add("launching");
    flashOverlay.classList.add("burst");

    setTimeout(() => {
      introEl.classList.add("hidden");
      flashOverlay.classList.remove("burst");
      hudEl.classList.add("visible");
      runChoreographedShow();
    }, 360);
  });

  // Tap/Click anywhere on canvas to launch fireworks
  canvas.addEventListener("pointerdown", (e) => {
    if (!started) return;
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = Math.min(horizonY - 90, e.clientY - rect.top);
    spawnRocket(x, Math.max(54, y), {
      power: 0.96 + Math.random() * 0.35
    });
  });

  $("soundBtn").addEventListener("click", () => audio.toggleMute());

  $("cleanViewBtn").addEventListener("click", () => {
    uiClean = !uiClean;
    hudEl.classList.toggle("minimal", uiClean);
    if (uiClean) {
      msgCard.style.opacity = "0";
      msgCard.style.pointerEvents = "none";
      showToast("Đã ẩn giao diện — nhấn biểu tượng con mắt để hiện lại");
    } else {
      msgCard.style.opacity = "";
      msgCard.style.pointerEvents = "";
    }
  });

  $("finaleBtn").addEventListener("click", () => {
    audio.unlock();
    launchFinale();
  });

  $("replayBtn").addEventListener("click", () => {
    audio.unlock();
    runChoreographedShow();
  });

  $("closeMsgBtn").addEventListener("click", hideMessage);

  $("toggleMsgBtn").addEventListener("click", () => {
    if (msgVisible) {
      hideMessage();
    } else {
      showMessage(false);
    }
  });

  /* ---------------------------------------------------
     CUSTOMIZE MODAL
  --------------------------------------------------- */
  const modalBackdrop = $("modalBackdrop");

  function openModal() {
    $("inputSender").value = messageData.sender;
    $("inputEyebrow").value = messageData.eyebrow;
    $("inputHeadline").value = messageData.headline;
    $("inputBody").value = messageData.body;
    $("inputSign").value = messageData.sign;
    modalBackdrop.classList.add("open");
  }

  function closeModal() {
    modalBackdrop.classList.remove("open");
  }

  function readModalInputs() {
    return {
      sender: $("inputSender").value.trim() || DEFAULT_DATA.sender,
      eyebrow: $("inputEyebrow").value.trim() || DEFAULT_DATA.eyebrow,
      headline: $("inputHeadline").value.trim() || DEFAULT_DATA.headline,
      body: $("inputBody").value.trim() || DEFAULT_DATA.body,
      sign: $("inputSign").value.trim() || DEFAULT_DATA.sign
    };
  }

  $("customizeBtn").addEventListener("click", openModal);
  $("closeModalBtn").addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  $("applyMsgBtn").addEventListener("click", () => {
    messageData = readModalInputs();
    applyMessageToDOM();
    const encoded = encodeData(messageData);
    try {
      history.replaceState(null, "", `#g=${encoded}`);
    } catch {}
    closeModal();
    showToast("Đã cập nhật lời nhắn");
    runChoreographedShow();
  });

  $("copyLinkBtn").addEventListener("click", async () => {
    messageData = readModalInputs();
    applyMessageToDOM();
    const encoded = encodeData(messageData);
    const url = `${location.href.split("#")[0]}#g=${encoded}`;
    try {
      history.replaceState(null, "", `#g=${encoded}`);
    } catch {}
    try {
      await navigator.clipboard.writeText(url);
      showToast("Đã sao chép link lời nhắn");
    } catch {
      showToast("Không sao chép tự động được — hãy lưu URL từ thanh địa chỉ");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop.classList.contains("open")) {
      closeModal();
    }
  });
})();
