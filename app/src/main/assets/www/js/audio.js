'use strict';
/*
 * audio.js: every sound is synthesised here with WebAudio. Strings are plucked
 * with the Karplus-Strong method into small buffers at start-up; everything
 * else is oscillators and filtered noise. Tunes are written as scale degrees,
 * so each crown can play them in its own key.
 */
const ALAudio = (function () {
  const MODES = {
    dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
    phrygianDominant: [0, 1, 4, 5, 7, 8, 10], ionian: [0, 2, 4, 5, 7, 9, 11]
  };

  /*
   * A part is a list of bars; each bar has one token per step.
   *   number  scale degree above the root (7 is the octave)
   *   .       rest        -  hold the previous note
   */
  const bars = text => text.trim().split('|').map(b => b.trim().split(/\s+/));

  const HOME_MELODY = bars(`4 - - 7 - 6 | 4 - 3 2 - - | 3 - 4 5 - 4 | 1 - - - - . | 2 - 3 4 - 7 | 8 - 7 5 - 4 | 3 - 2 1 - -1 | 0 - - - - . |
    7 - 8 9 - 8 | 7 - 5 4 - - | 5 - 6 7 - 5 | 4 - - 3 - . | 2 - 4 7 - 6 | 5 - 3 1 - 2 | 3 - 2 1 - -1 | 0 - - - - .`);
  const THEMES = {
    title: {
      bpm: 78, perBeat: 3, steps: 6, root: 50, mode: 'dorian', drone: .5,
      chords: [0, 0, 3, -1, 0, 3, -1, 0, 0, 2, 3, 4, 0, 3, -1, 0],
      arp: [0, 2, 4, 7, 4, 2], arpGain: .3,
      melody: HOME_MELODY, voice: 'flute', gain: .2,
      drum: ['x . . . . .', '. . . o . .'], shaker: 0
    },
    ending: {
      bpm: 88, perBeat: 3, steps: 6, root: 50, mode: 'ionian', drone: .5,
      chords: [0, 0, 3, 4, 0, 3, 4, 0, 0, 5, 3, 4, 0, 3, 4, 0],
      arp: [0, 4, 7, 9, 7, 4], arpGain: .34,
      melody: HOME_MELODY, voice: 'horn', gain: .17,
      drum: ['x . . o . .', 'x . . o . o'], shaker: .3
    },
    combat: {
      bpm: 116, perBeat: 2, steps: 8, root: 45, mode: 'aeolian', drone: .32,
      bass: bars(`0 . 0 . 0 . 1 . | 0 . 0 . -2 . -1 . | 0 . 0 . 0 . 1 . | 3 . 3 . 1 . -1 . | 2 . 2 . 2 . 3 . | 0 . 0 . -1 . -2 . | -2 . -2 . -1 . -1 . | 0 . 0 0 . 0 . .`),
      melody: bars(`7 . 9 . 11 . 9 8 | 7 . 6 . 4 . . . | 7 . 9 . 11 12 11 9 | 8 . 9 . 8 . . . | 9 . 11 . 13 . 12 11 | 9 . 8 . 7 . 6 . | 5 . 6 . 7 . 8 6 | 7 . . . 4 . . . |
        . . . . . . . . | . . 4 . 7 . 8 . | . . . . . . . . | . . 8 . 7 . 5 . | . . 11 . 9 . 8 . | 7 . . . 6 . . . | 5 . 7 . 6 . 8 . | 7 . 7 7 . 7 . .`),
      voice: 'lyre', gain: .5,
      counter: bars(`. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . |
        4 - - - 7 - - - | 6 - - - 5 - - - | 5 - - - 8 - - - | 7 - - - 4 - - - | 9 - - - 8 - - - | 7 - - - 5 - - - | 4 - - - 6 - - - | 7 - - - - - . .`),
      counterVoice: 'horn', counterGain: .11,
      drum: ['x . . o x . o .', 'x . . o x . o o'], shaker: .5
    },
    champion: {
      bpm: 142, perBeat: 2, steps: 8, root: 38, mode: 'phrygianDominant', drone: .42,
      bass: bars(`0 0 . 0 0 . 1 . | 0 0 . 0 -1 . -2 . | 0 0 . 0 0 . 1 . | 3 3 . 3 1 . 1 . | 0 0 . 0 0 . 1 . | 0 0 . 0 -1 . -2 . | -2 -2 . -2 -1 . 1 . | 0 0 0 . 0 0 0 .`),
      melody: bars(`7 - - 8 9 - 8 7 | 8 - - 7 5 - - . | 5 - 6 - 7 - 9 - | 8 - - - 7 - - . | 11 - - 10 9 - 8 - | 9 - 8 - 7 - 5 - | 6 - 7 - 8 - 6 - | 7 - - - - - . .`),
      voice: 'horn', gain: .16,
      counter: bars(`14 . 12 . 11 . 12 . | 11 . 9 . 8 . 9 . | 14 . 12 . 11 . 12 . | 15 . 14 . 12 . 11 . | 14 . 16 . 15 . 14 . | 12 . 11 . 9 . 8 . | 9 . 11 . 12 . 13 . | 14 . 14 14 . 14 . .`),
      counterVoice: 'lyre', counterGain: .34,
      drum: ['X . o x X . x o', 'X . o x X o x x'], shaker: .7
    }
  };
  const KEYS = [0, 2, -2, 3, 5, -3, 1];

  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);

  /* An engine draws on any AudioContext, live or offline (the tests use offline). */
  function createEngine(ctx) {
    const rate = ctx.sampleRate;
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14; out.ratio.value = 5; out.attack.value = .004; out.release.value = .16;
    out.connect(ctx.destination);
    const music = ctx.createGain(), sfx = ctx.createGain(), hall = ctx.createConvolver(), wet = ctx.createGain();
    music.connect(out); sfx.connect(out); hall.connect(wet); wet.connect(out); wet.gain.value = .3;

    const noise = ctx.createBuffer(1, rate, rate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, Math.floor(rate * 1.2), rate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * .35; d[i] = lp * Math.pow(1 - i / d.length, 3.2); } }
    hall.buffer = ir;
    const musicSend = ctx.createGain(), sfxSend = ctx.createGain();
    musicSend.gain.value = .5; sfxSend.gain.value = .3;
    music.connect(musicSend); musicSend.connect(hall); sfx.connect(sfxSend); sfxSend.connect(hall);

    // Karplus-Strong strings at three pitches; others are resampled from the nearest.
    const strings = [40, 52, 64, 76].map(midi => {
      const f = freq(midi), n = Math.round(rate / f), len = Math.floor(rate * 1.6), b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0);
      const ring = new Float32Array(n); let prev = 0;
      for (let i = 0; i < n; i++) { prev = prev * .45 + (Math.random() * 2 - 1) * .55; ring[i] = prev; }
      const loss = midi > 60 ? .994 : .9965;
      for (let i = 0; i < len; i++) { const j = i % n, v = ring[j]; d[i] = v * Math.min(1, (len - i) / 2000); ring[j] = (v + ring[(j + 1) % n]) * .5 * loss; }
      return { midi: 69 + 12 * Math.log(rate / n / 440) / Math.LN2, b };
    });

    function env(bus, t, peak, attack, hold, release) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setValueAtTime(peak, t + attack + hold);
      g.gain.exponentialRampToValueAtTime(.0001, t + attack + hold + release);
      g.connect(bus);
      return g;
    }
    function osc(type, f, t, dur, dest, slide, detune) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
      if (detune) o.detune.value = detune;
      o.connect(dest); o.start(t); o.stop(t + dur + .02); return o;
    }
    function tone(bus, type, f, t, dur, peak, slide, attack) { const a = attack || .005; osc(type, f, t, dur, env(bus, t, peak, a, 0, Math.max(.02, dur - a)), slide); }
    function hiss(bus, t, dur, peak, type, f, q, slide, attack) {
      const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q || .8;
      if (slide) fl.frequency.exponentialRampToValueAtTime(slide, t + dur);
      const a = attack || .003; s.connect(fl); fl.connect(env(bus, t, peak, a, 0, Math.max(.02, dur - a)));
      s.start(t, Math.random() * .8); s.stop(t + dur + .02);
    }
    function pluck(bus, midi, t, peak, dur) {
      let best = strings[0]; strings.forEach(s => { if (Math.abs(s.midi - midi) < Math.abs(best.midi - midi)) best = s; });
      const s = ctx.createBufferSource(); s.buffer = best.b; s.playbackRate.value = Math.pow(2, (midi - best.midi) / 12);
      s.connect(env(bus, t, peak, .002, (dur || .9) * .4, (dur || .9) * .6)); s.start(t); s.stop(t + (dur || .9) + .05);
    }

    const VOICES = {
      lyre: (m, t, dur, g) => pluck(music, m, t, g, Math.max(.7, dur * 1.6)),
      flute(m, t, dur, g) {
        const f = freq(m), e = env(music, t, g, .06, Math.max(.02, dur - .12), .16), o = osc('sine', f, t, dur + .16, e), h = ctx.createGain();
        h.gain.value = .22; h.connect(e); osc('triangle', f * 2, t, dur + .16, h);
        const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .009, t + Math.min(.5, dur)); v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur + .2);
        hiss(music, t, .1, g * .16, 'bandpass', f * 2.2, 2);
      },
      horn(m, t, dur, g) {
        const f = freq(m), e = env(music, t, g, .045, Math.max(.02, dur - .08), .2), fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = .7;
        fl.frequency.setValueAtTime(f * 1.4, t); fl.frequency.linearRampToValueAtTime(f * 4.6, t + .1); fl.frequency.exponentialRampToValueAtTime(f * 2.2, t + dur + .2); fl.connect(e);
        osc('sawtooth', f, t, dur + .2, fl, 0, -6); osc('sawtooth', f, t, dur + .2, fl, 0, 7);
      },
      bass(m, t, dur, g) { const f = freq(m), e = env(music, t, g, .008, dur * .5, dur * .5); osc('triangle', f, t, dur, e); const q = ctx.createGain(); q.gain.value = .25; q.connect(e); osc('square', f, t, dur, q); }
    };
    function drum(kind, t, g) {
      if (kind === 'x' || kind === 'X') { const k = kind === 'X' ? 1.25 : 1; tone(music, 'sine', 128, t, .34, .62 * g * k, 46, .002); hiss(music, t, .05, .2 * g * k, 'lowpass', 900); }
      if (kind === 'o') { tone(music, 'sine', 240, t, .13, .26 * g, 150, .002); hiss(music, t, .07, .14 * g, 'bandpass', 1900, 1); }
    }

    /* Schedules one step of a theme at time t. */
    function step(theme, n, t, key, seed) {
      const T = THEMES[theme], mode = MODES[T.mode], s = n % T.steps, bar = Math.floor(n / T.steps), len = 60 / T.bpm / T.perBeat;
      const root = T.root + key, midi = d => root + mode[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
      const line = (part, voice, gain, lift) => {
        const row = part[bar % part.length], v = row[s];
        if (v === undefined || v === '.' || v === '-') return;
        let hold = 1, i = n + 1;
        for (;;) { const r = part[Math.floor(i / T.steps) % part.length]; if (r[i % T.steps] !== '-' || hold > 14) break; hold++; i++; }
        VOICES[voice](midi(Number(v)) + (lift || 0), t, hold * len, gain);
      };
      if (T.arp) {
        const c = T.chords[bar % T.chords.length], d = T.arp[s];
        pluck(music, midi(c + d) + 0, t, T.arpGain * (s === 0 ? 1.15 : .8), 1.3);
        if (s === 0) VOICES.bass(midi(c) - 12, t, len * 5, .17);
      }
      if (T.bass) line(T.bass, 'bass', .26, -0);
      if (T.melody && !(T.arp && Math.floor(bar / 16) % 3 === 2)) line(T.melody, T.voice, T.gain, T.voice === 'horn' && T.root < 45 ? 12 : T.voice === 'lyre' ? 12 : 12);
      if (T.counter) line(T.counter, T.counterVoice, T.counterGain, 12);
      const beat = T.drum[bar % 4 === 3 ? 1 : 0].split(' ')[s];
      if (!(seed % 3 === 2 && bar % 8 === 0 && T.bass)) drum(beat, t, T.arp ? .5 : .9);
      if (T.shaker && (s % 2 === 1 || seed % 2)) hiss(music, t, .045, .06 * T.shaker * (s % 2 ? 1 : .6), 'highpass', 6200);
      if (T.drone && s === 0 && bar % 2 === 0) {
        const dur = len * T.steps * 2, e = env(music, t, .05 * T.drone, .4, Math.max(.1, dur - .5), .5), fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 420; fl.connect(e);
        osc('sawtooth', freq(root - (T.root < 45 ? 0 : 12)), t, dur + .4, fl, 0, -5); osc('sawtooth', freq(root + (T.root < 45 ? 7 : -5)), t, dur + .4, fl, 0, 5);
      }
      return len;
    }

    /* ---------- effects ---------- */
    const chime = (notes, gap, type, peak, dur) => notes.forEach((m, i) => tone(sfx, type, freq(m), ctx.currentTime + i * gap, dur, peak));
    const roar = (peak, dur, f) => { const t = ctx.currentTime; hiss(sfx, t, dur, peak, 'bandpass', f || 720, .7, (f || 720) * 1.35, dur * .28); hiss(sfx, t + .03, dur * .8, peak * .5, 'bandpass', 1500, .9, 1200, dur * .3); };
    const FX = {
      tap() { const t = ctx.currentTime; tone(sfx, 'triangle', 620, t, .06, .12, 460); },
      deny() { const t = ctx.currentTime; tone(sfx, 'square', 170, t, .09, .07, 140); tone(sfx, 'square', 140, t + .1, .1, .07, 110); },
      step() { const t = ctx.currentTime; hiss(sfx, t, .1, .2, 'lowpass', 720, .6, 260); hiss(sfx, t + .15, .1, .15, 'lowpass', 620, .6, 240); },
      swing() { const t = ctx.currentTime; hiss(sfx, t, .16, .2, 'bandpass', 700, 1.6, 2600, .05); },
      windup() { const t = ctx.currentTime; hiss(sfx, t, .32, .1, 'bandpass', 300, 1.2, 900, .24); },
      hit() { const t = ctx.currentTime; tone(sfx, 'triangle', 190, t, .13, .5, 58, .002); hiss(sfx, t, .07, .42, 'bandpass', 2300, .8, 900); tone(sfx, 'square', 1240, t, .05, .05, 700); },
      heavy() { const t = ctx.currentTime; tone(sfx, 'sine', 150, t, .36, .85, 34, .002); hiss(sfx, t, .16, .55, 'lowpass', 2600, .7, 300); tone(sfx, 'sawtooth', 320, t, .1, .16, 70); hiss(sfx, t + .05, .3, .14, 'highpass', 3000, .5, 1500); },
      crit() { FX.heavy(); const t = ctx.currentTime; [1318, 1976, 2637].forEach((f, i) => tone(sfx, 'triangle', f, t + .02 + i * .035, .42, .1)); },
      miss() { const t = ctx.currentTime; hiss(sfx, t, .24, .24, 'bandpass', 1900, 1.5, 420, .06); },
      block() { const t = ctx.currentTime; [523, 811, 1307, 2210].forEach((f, i) => tone(sfx, i ? 'triangle' : 'square', f * 1.02, t, .34 - i * .05, .12 - i * .015, f * .985)); hiss(sfx, t, .05, .35, 'highpass', 2500); tone(sfx, 'sine', 120, t, .12, .32, 60); },
      draw() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) hiss(sfx, t + .1 + i * .045, .025, .09, 'bandpass', 900 + i * 130, 4); },
      loose() { const t = ctx.currentTime; tone(sfx, 'triangle', 330, t, .16, .3, 170, .002); hiss(sfx, t, .2, .2, 'bandpass', 3200, 1.4, 1100, .02); },
      thunk() { const t = ctx.currentTime; tone(sfx, 'triangle', 250, t, .1, .5, 80, .002); hiss(sfx, t, .06, .4, 'bandpass', 1500, 1); },
      charge() { const t = ctx.currentTime; tone(sfx, 'sine', 180, t, .4, .16, 720, .3); hiss(sfx, t, .4, .12, 'bandpass', 500, 1.5, 2400, .3); },
      ember() { const t = ctx.currentTime; hiss(sfx, t, .42, .34, 'bandpass', 900, .8, 260, .03); tone(sfx, 'sawtooth', 240, t, .3, .09, 80); },
      burst() { const t = ctx.currentTime; tone(sfx, 'sine', 170, t, .34, .55, 40, .002); hiss(sfx, t, .45, .42, 'lowpass', 3800, .7, 240); for (let i = 0; i < 6; i++) hiss(sfx, t + .1 + Math.random() * .3, .03, .12, 'highpass', 3000); },
      heal() { chime([74, 78, 81, 86, 90], .07, 'sine', .14, .6); },
      tonic() { const t = ctx.currentTime; for (let i = 0; i < 4; i++) tone(sfx, 'sine', 260 + i * 50, t + .1 + i * .1, .08, .26, 520 + i * 60); chime([76, 83], .12, 'sine', .08, .5); },
      brace() { const t = ctx.currentTime; tone(sfx, 'triangle', 150, t, .2, .4, 90); [392, 588].forEach(f => tone(sfx, 'triangle', f, t + .02, .3, .08)); hiss(sfx, t, .12, .2, 'lowpass', 900); },
      open() { chime([84, 91], .06, 'triangle', .1, .22); },
      rally() { const t = ctx.currentTime;[50, 57, 62].forEach((m, i) => { tone(sfx, 'sawtooth', freq(m), t + i * .02, .8, .13, freq(m) * 1.03, .08); }); roar(.34, 1.2, 620); },
      restless() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) tone(sfx, 'sine', 100, t + i * .16, .15, .4, 50); roar(.2, 1.2, 520); },
      ko() { const t = ctx.currentTime; tone(sfx, 'sine', 210, t, .6, .3, 50); hiss(sfx, t, .3, .2, 'bandpass', 900, 1, 300); },
      thud() { const t = ctx.currentTime; tone(sfx, 'sine', 96, t, .3, .8, 32, .002); hiss(sfx, t, .24, .34, 'lowpass', 700, .7, 160); },
      cheer() { roar(.42, 2.6, 760); roar(.2, 1.8, 1100); },
      murmur() { roar(.12, .9, 560); },
      coin() { const t = ctx.currentTime; [2093, 2794].forEach((f, i) => tone(sfx, 'triangle', f, t + i * .07, .24, .11)); },
      buy() { const t = ctx.currentTime; [0, .06, .13].forEach((d, i) => tone(sfx, 'triangle', 1900 + i * 340, t + d, .2, .1)); [420, 1090].forEach(f => tone(sfx, 'triangle', f, t + .2, .4, .12)); hiss(sfx, t + .2, .05, .3, 'highpass', 2200); },
      equip() { const t = ctx.currentTime; hiss(sfx, t, .12, .22, 'bandpass', 2600, 1.4, 4200, .06); [660, 990].forEach(f => tone(sfx, 'triangle', f, t + .09, .26, .09)); },
      point() { chime([79, 86], .05, 'triangle', .13, .2); },
      levelup() { chime([62, 66, 69, 74, 78, 81], .075, 'triangle', .16, .5); },
      victory() { const t = ctx.currentTime;[[62, 0], [66, .14], [69, .28], [74, .42], [69, .62], [74, .76]].forEach(n => { [0, 12].forEach(o => tone(sfx, 'sawtooth', freq(n[0] + o - 12), t + n[1], .36, .09, 0, .02)); tone(sfx, 'triangle', freq(n[0]), t + n[1], .5, .16); }); [62, 66, 69, 74].forEach(m => tone(sfx, 'triangle', freq(m), t + 1, 1.3, .09, 0, .03)); },
      crown() { FX.victory(); const t = ctx.currentTime + 1.05;[74, 78, 81, 86].forEach((m, i) => { tone(sfx, 'triangle', freq(m), t + i * .12, 1, .13); tone(sfx, 'sine', freq(m + 12), t + i * .12, .8, .06); }); [38, 50].forEach(m => tone(sfx, 'sawtooth', freq(m), t + .3, 1.6, .1, 0, .06)); },
      defeat() { const t = ctx.currentTime;[[57, 0], [53, .3], [50, .6], [45, .95]].forEach(n => { pluck(sfx, n[0], t + n[1], .34, 1.3); tone(sfx, 'triangle', freq(n[0]), t + n[1], .6, .1, 0, .04); }); }
    };

    return { ctx, music, sfx, musicSend, step, FX };
  }

  /* ---------- live player ---------- */
  let engine = null, wanted = null, playing = null, n = 0, at = 0, key = 0, seed = 0, timer = null, held = false;
  let volume = { music: .6, sfx: .8 }, ducked = false;

  function levels() {
    if (!engine) return;
    const t = engine.ctx.currentTime;
    engine.music.gain.setTargetAtTime(volume.music * volume.music * (ducked ? .35 : 1) * .95, t, .08);
    engine.sfx.gain.setTargetAtTime(volume.sfx * volume.sfx * 2.3, t, .03);
  }
  // Safe to call on every touch: browsers need a gesture, the app does not.
  function unlock() {
    try {
      if (!engine) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        engine = createEngine(new Ctx({ latencyHint: 'interactive' }));
        engine.music.gain.value = 0;
        levels();
        if (wanted) begin();
        timer = setInterval(pump, 45);
      }
      if (!held && engine.ctx.state === 'suspended') engine.ctx.resume();
    } catch (e) { engine = null; }
  }
  function begin() { playing = wanted; n = 0; at = engine.ctx.currentTime + .12; }
  function pump() {
    if (!engine || held || !playing || engine.ctx.state !== 'running') return;
    const now = engine.ctx.currentTime;
    if (at < now - .3) at = now + .05; // returned from a long sleep
    if (volume.music <= 0) { at = now + .05; return; }
    while (at < now + .22) { at += engine.step(playing, n, at, key, seed); n++; }
  }
  function theme(name, stage) {
    const k = stage === undefined ? 0 : KEYS[stage % KEYS.length], s = stage || 0;
    if (wanted === name && key === k && seed === s) return;
    wanted = name; key = k; seed = s;
    if (engine) begin();
  }
  function fx(name) {
    if (!engine || held || volume.sfx <= 0 || engine.ctx.state !== 'running') return;
    try { if (engine.FX[name]) engine.FX[name](); } catch (e) { /* a lost sound is not worth a crash */ }
  }
  function setVolume(music, sfx) { volume = { music, sfx }; levels(); }
  function duck(on) { if (ducked !== on) { ducked = on; levels(); } }
  function hold(on) {
    held = on;
    if (!engine) return;
    try { if (on) engine.ctx.suspend(); else engine.ctx.resume(); } catch (e) { /* context already closed */ }
  }

  return { createEngine, THEMES, unlock, theme, fx, setVolume, duck, hold, get state() { return { theme: wanted, held, ctx: engine ? engine.ctx.state : 'none', step: n }; } };
})();
