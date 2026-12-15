// Mandarinni timer core in JavaScript. Mirrors desktop/native/timer.cc exactly,
// so the web build and the desktop fallback behave the same as the C++ core.
const now = () => performance.now();

export class Core {
  constructor() {
    this.dur = [25, 5, 15].map((m) => m * 60000);
    this.phase = 0;
    this.running = false;
    this.changed = false;
    this.remaining = this.dur[0];
    this.deadline = 0;
    this.cycle = 0;
    this.completed = 0;
  }
  left() { return Math.max(0, this.deadline - now()); }
  enter(p) { this.phase = p; this.remaining = this.dur[p]; this.running = false; this.changed = true; }
  advance() {
    if (this.phase === 0) {
      this.completed++;
      this.cycle = (this.cycle + 1) % 4;
      this.enter(this.cycle === 0 ? 2 : 1);
    } else this.enter(0);
  }
  configure(...mins) {
    mins.slice(0, 3).forEach((m, k) => { this.dur[k] = Math.min(180, Math.max(1, Math.round(+m || 1))) * 60000; });
    if (!this.running) this.remaining = this.dur[this.phase];
  }
  start() { if (!this.running) { this.deadline = now() + this.remaining; this.running = true; } }
  pause() { if (this.running) { this.remaining = this.left(); this.running = false; } }
  reset() { this.remaining = this.dur[this.phase]; this.running = false; }
  skip() { this.advance(); }
  setPhase(p) { this.enter(Math.min(2, Math.max(0, p | 0))); }
  getState() {
    if (this.running && this.left() === 0) this.advance();
    const s = {
      phase: this.phase, remaining: this.running ? this.left() : this.remaining, total: this.dur[this.phase],
      running: this.running, cycle: this.cycle, completed: this.completed, changed: this.changed
    };
    this.changed = false;
    return s;
  }
}
