/* 轻量级 Web Audio API 关键节点拟音音效（仅位于 film-ai/，零外部音频依赖）。
   在保留原视频 BGM 的前提下，为定位、蜡片、−40℃结霜、拉环、按压咔哒、掰断、滴落与数据锁定补充克制细腻的交互拟音。 */
window.AI_SFX = (function () {
  'use strict';
  const C = window.FILM && window.FILM.cues;
  let ctx = null, master = null, noiseBuf = null;
  let lastT = -1;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.26;
    master.connect(ctx.destination);
    // 1 秒白噪缓冲供结霜/拉环/按压瞬态使用
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function tone(freq, dur, vol, type, delay, endFreq) {
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, q, delay) {
    if (!ctx || !master || !noiseBuf) return;
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.setValueAtTime(q || 2, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  const PLAY = {
    // 05.37 定位双阳：温暖空灵五度泛音
    lock() {
      tone(880, 0.9, 0.24, 'sine', 0);
      tone(1318.5, 1.1, 0.14, 'sine', 0.06);
    },
    // 27.71 蜡片切面亮起：清透微光泛音
    wax() {
      tone(1046.5, 0.75, 0.18, 'sine', 0, 1568);
      tone(2093, 0.55, 0.08, 'triangle', 0.05);
    },
    // 48.97 −40℃ 急冻结霜：高频冰晶脆裂 + 冷冽泛音
    cold() {
      noise(0.42, 0.32, 5600, 3.2, 0);
      noise(0.28, 0.22, 8200, 4.5, 0.14);
      tone(2637, 0.65, 0.12, 'sine', 0.04);
      tone(3136, 0.55, 0.08, 'sine', 0.16);
    },
    // 59.58 撕开安全环：干脆轻撕声
    ringOff() {
      noise(0.11, 0.34, 3200, 2.2, 0);
      tone(420, 0.06, 0.16, 'triangle', 0.01, 220);
    },
    // 61.72 按压尾盖落底：标志性清脆「咔哒」声
    pressBottom() {
      noise(0.045, 0.55, 2400, 1.8, 0);
      tone(240, 0.09, 0.42, 'sine', 0, 95);
      noise(0.035, 0.42, 4600, 3.0, 0.048);
      tone(1480, 0.14, 0.18, 'sine', 0.048);
    },
    // 65.97 掰断瓶头：清脆折断瞬态
    snap() {
      noise(0.05, 0.5, 3800, 2.4, 0);
      tone(560, 0.07, 0.28, 'triangle', 0, 180);
    },
    // 68.10 精华滴落：真实水滴空灵升调
    dropLand() {
      tone(620, 0.22, 0.32, 'sine', 0, 1340);
      tone(1240, 0.32, 0.11, 'sine', 0.05, 1680);
    },
    // 74.47 28天数据锁定：克制确认微音
    dataLock() {
      tone(523.25, 0.6, 0.18, 'sine', 0);
      tone(783.99, 0.75, 0.16, 'sine', 0.07);
    }
  };

  const TRIGGERS = C ? [
    ['lock', C.lock],
    ['wax', C.wax],
    ['cold', C.cold],
    ['ringOff', C.ringOff],
    ['pressBottom', C.pressBottom],
    ['snap', C.snap],
    ['dropLand', C.dropLand],
    ['dataLock', C.dataLock]
  ] : [];

  function unlock() { ensure(); }
  function reset(t) { lastT = typeof t === 'number' ? t : -1; }

  function tick(t, playing) {
    if (!playing || !ctx || ctx.state !== 'running') {
      lastT = t;
      return;
    }
    if (lastT >= 0 && t > lastT && (t - lastT) < 0.5) {
      for (const [name, ct] of TRIGGERS) {
        if (lastT < ct && t >= ct && PLAY[name]) PLAY[name]();
      }
    }
    lastT = t;
  }

  return { unlock, reset, tick };
})();
