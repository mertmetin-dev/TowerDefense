// Sound effects: plays a short sample for game events and button presses. Listens only, never changes the rules.

// Samples in assets/audio/. gain: loudness. gap: shortest time between two plays, in seconds, so busy waves (and
// high game speeds) don't pile up. ui: an answer to a press, so the plain button click is skipped for that press.
const SOUNDS = {
  click: { gain: 0.5, gap: 0.04 },
  deny: { gain: 0.3, gap: 0.12, ui: true },
  buy: { gain: 0.55, gap: 0.06, ui: true },
  reroll: { gain: 0.7, gap: 0.1, ui: true },
  merge: { gain: 0.45, gap: 0.15, ui: true },
  level: { gain: 0.55, gap: 0.15, ui: true },
  place: { gain: 0.5, gap: 0.06, ui: true },
  wave: { gain: 0.55, gap: 0.3, ui: true },
  boss: { gain: 0.6, gap: 0.3, ui: true },
  clear: { gain: 0.5, gap: 0.3 },
  hit: { gain: 0.14, gap: 0.08 },
  death: { gain: 0.3, gap: 0.1 },
  leak: { gain: 0.6, gap: 0.2 },
  defeat: { gain: 0.6, gap: 0.3 },
};
const PITCH_SPREAD = 0.06; // each play is up to this much higher or lower, so repeats don't sound mechanical
const GAME_SOUNDS = {
  denied: 'deny',
  bought: 'buy',
  rerolled: 'reroll',
  merged: 'merge',
  leveled: 'level',
  placed: 'place',
  waveStarted: 'wave',
  bossStarted: 'boss',
  waveCleared: 'clear',
  leaked: 'leak',
};

export class Sound {
  constructor(game, base = 'assets/audio/') {
    this.context = null; // created on the first press: browsers keep sound off until then
    this.buffers = {};
    this.lastPlayed = {};
    this.uiCount = 0;
    this.files = Object.keys(SOUNDS).map((name) => [
      name,
      fetch(`${base}${name}.mp3`)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`Failed to load ${name}.mp3 (${response.status})`))))
        .catch((error) => {
          console.warn('Sound unavailable.', error);
          return null;
        }),
    ]);
    game.on((type, payload) => this.onGameEvent(type, payload));
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('pointerup', unlock, true); // a touch only counts as a press once it lifts
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('pointerdown', (event) => this.onPress(event), true);
    window.addEventListener('click', (event) => this.onClick(event), true);
  }

  unlock() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.context = new Context();
      for (const [name, file] of this.files) {
        file
          .then((bytes) => bytes && this.context.decodeAudioData(bytes))
          .then((buffer) => {
            if (buffer) this.buffers[name] = buffer;
          })
          .catch((error) => console.warn(`Could not decode ${name}.mp3.`, error));
      }
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  play(name) {
    const sound = SOUNDS[name];
    if (sound.ui) this.uiCount++;
    const buffer = this.buffers[name];
    if (!buffer || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (now - (this.lastPlayed[name] ?? -Infinity) < sound.gap) return;
    this.lastPlayed[name] = now;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH_SPREAD;
    const gain = this.context.createGain();
    gain.gain.value = sound.gain;
    source.connect(gain).connect(this.context.destination);
    source.start();
  }

  onGameEvent(type, payload) {
    if (GAME_SOUNDS[type]) this.play(GAME_SOUNDS[type]);
    if (type === 'over' && payload === 'lose') this.play('defeat');
    if (type !== 'effect') return;
    if (payload.source?.kind === 'kill') this.play('death');
    else if (payload.type === 'line') this.play('hit');
  }

  // A disabled button (not enough gold) gives no click, so it answers on press.
  onPress(event) {
    const button = event.target.closest?.('button');
    if (button && button.disabled && !button.classList.contains('empty')) this.play('deny');
  }

  // Buttons click, unless the press already made a sound of its own (buying, rerolling...).
  onClick(event) {
    const button = event.target.closest?.('button');
    if (!button || button.disabled) return;
    const before = this.uiCount;
    setTimeout(() => {
      if (this.uiCount === before) this.play('click');
    }, 0);
  }
}
