// All sound is synthesised with WebAudio oscillators — no audio files, no
// network. The context is created lazily on the first user gesture (or the
// first call), so the title screen stays silent until the player starts.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, slideTo, volume) {
    if (muted || !ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, lowpass) {
    if (muted || !ensure()) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() { ensure(); if (context && context.state === 'suspended') void context.resume(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    shoot() { tone(880, 0.07, 'square', 440, 0.10); },
    shard() { tone(1320, 0.09, 'sine', 1760, 0.14); },
    explode(big) { noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1600); tone(big ? 160 : 220, 0.3, 'sawtooth', 40, 0.18); },
    hit() { tone(220, 0.35, 'sawtooth', 55, 0.35); noise(0.3, 0.35, 700); },
    powerup() { tone(523, 0.09, 'sine', 523, 0.16); setTimeout(() => tone(659, 0.09, 'sine', 659, 0.16), 70); setTimeout(() => tone(784, 0.14, 'sine', 784, 0.16), 140); },
    waveClear() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', f, 0.18), i * 90)); },
    bossAlarm() { tone(98, 0.5, 'sawtooth', 98, 0.25); setTimeout(() => tone(98, 0.5, 'sawtooth', 98, 0.25), 550); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', f * 0.94, 0.2), i * 220)); },
  };
}
