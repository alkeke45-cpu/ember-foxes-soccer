// Ember Foxes FC — synthesised sound. No audio files: every sound is built
// with the Web Audio API at run time, so the game loads nothing over the
// network and stays silent until the first key or click (browser autoplay
// rules). One clear job: kick, whistle, cheer, click.
var AudioFX = (function () {
  var ctx = null;
  var master = null;
  var muted = false;
  var crowdGain = null;
  var cheerLevel = 0; // 0 quiet .. 1 full roar; render drives it, sound follows

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // A bed of filtered noise for the crowd, always running once unlocked.
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 480;
      filt.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      src.connect(filt);
      filt.connect(crowdGain);
      crowdGain.connect(master);
      src.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq0, freq1, dur, type, vol, when) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, freq) {
    if (!ctx || muted) return;
    var t = ctx.currentTime;
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = freq || 900;
    filt.Q.value = 0.4;
    var g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t);
  }

  return {
    unlock: function () {
      ensure();
    },
    setMuted: function (m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted: function () {
      return muted;
    },
    kick: function (power) {
      tone(150, 55, 0.12, 'sine', 0.5 + 0.4 * power);
      noiseBurst(0.05, 0.25, 1200);
    },
    pass: function () {
      tone(220, 130, 0.08, 'sine', 0.3);
    },
    whistle: function (blasts) {
      var n = blasts || 1;
      for (var i = 0; i < n; i++) {
        tone(2350, 2250, 0.22, 'square', 0.12, i * 0.3);
      }
    },
    cheer: function (big) {
      if (!ctx || muted) return;
      cheerLevel = big ? 1 : 0.55;
      noiseBurst(big ? 1.8 : 0.9, big ? 0.5 : 0.28, 800);
      tone(660, 880, 0.5, 'sine', 0.06);
    },
    groan: function () {
      noiseBurst(0.6, 0.16, 500);
    },
    click: function () {
      tone(880, 660, 0.06, 'sine', 0.2);
    },
    // Called every frame: the crowd bed follows the excitement level.
    tick: function (dt) {
      if (!ctx || !crowdGain) return;
      var target = muted ? 0 : 0.015 + 0.05 * cheerLevel;
      var g = crowdGain.gain;
      g.value += (target - g.value) * Math.min(1, dt * 2);
      cheerLevel = Math.max(0, cheerLevel - dt * 0.25);
    },
    setExcitement: function (v) {
      cheerLevel = Math.max(cheerLevel, Math.min(1, v));
    },
  };
})();
