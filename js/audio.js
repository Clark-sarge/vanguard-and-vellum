/**
 * Vanguard & Vellum — Lightweight synthesized battle audio.
 * No external audio files; Web Audio starts only after user interaction.
 */

(function (global) {
  'use strict';

  var context = null;
  var muted = false;

  try {
    muted = global.localStorage.getItem('vv-sound-muted') === 'true';
  } catch (error) {
    muted = false;
  }

  function getContext() {
    if (muted) return null;
    var AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      if (!context) context = new AudioContextClass();
      if (context.state === 'suspended') context.resume();
      return context;
    } catch (error) {
      return null;
    }
  }

  function playAssault() {
    var audio = getContext();
    if (!audio) return;

    try {
      var now = audio.currentTime;
      var duration = 0.48;
      var sampleCount = Math.floor(audio.sampleRate * duration);
      var buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
      var data = buffer.getChannelData(0);

      for (var i = 0; i < sampleCount; i++) {
        var decay = 1 - (i / sampleCount);
        data[i] = (Math.random() * 2 - 1) * decay;
      }

      var noise = audio.createBufferSource();
      noise.buffer = buffer;

      var filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1800, now + 0.28);

      var noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.09, now + 0.06);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(audio.destination);
      noise.start(now);
      noise.stop(now + duration);

      // A low drum hit lands with the assault tokens.
      var impactTime = now + 0.34;
      var drum = audio.createOscillator();
      var drumGain = audio.createGain();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(135, impactTime);
      drum.frequency.exponentialRampToValueAtTime(52, impactTime + 0.24);
      drumGain.gain.setValueAtTime(0.001, impactTime);
      drumGain.gain.exponentialRampToValueAtTime(0.2, impactTime + 0.015);
      drumGain.gain.exponentialRampToValueAtTime(0.001, impactTime + 0.28);
      drum.connect(drumGain);
      drumGain.connect(audio.destination);
      drum.start(impactTime);
      drum.stop(impactTime + 0.3);
    } catch (error) {
      // Audio is decorative; unsupported browsers should still be able to play.
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    try {
      global.localStorage.setItem('vv-sound-muted', String(muted));
    } catch (error) {
      // Storage can be unavailable in private or embedded contexts.
    }

    if (muted && context && context.state === 'running') context.suspend();
    return muted;
  }

  function toggle() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  global.VV = global.VV || {};
  global.VV.audio = {
    playAssault: playAssault,
    setMuted: setMuted,
    toggle: toggle,
    isMuted: isMuted
  };

})(typeof window !== 'undefined' ? window : globalThis);