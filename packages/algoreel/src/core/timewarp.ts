/**
 * TimeWarp maps video time (seconds) to simulation ticks.
 *
 * Simulations advance in discrete ticks; the warp decides how many ticks have
 * elapsed by video time t. Because ticks are a function of *time* (not frame
 * index), the same seed renders the identical simulation at 30 fps preview and
 * 60 fps final.
 *
 * The tick rate is piecewise-linear between keyframes (smooth speed ramps), so
 * the cumulative tick count is piecewise-quadratic and has an exact inverse.
 */
export interface RateKey {
  /** video time in seconds */
  t: number;
  /** ticks per second at that time */
  rate: number;
}

export class TimeWarp {
  readonly keys: RateKey[];
  private cum: number[];

  constructor(keys: RateKey[]) {
    if (keys.length === 0) throw new Error('TimeWarp needs at least one key');
    this.keys = [...keys].sort((a, b) => a.t - b.t);
    this.cum = [0];
    for (let i = 1; i < this.keys.length; i++) {
      const a = this.keys[i - 1];
      const b = this.keys[i];
      this.cum.push(this.cum[i - 1] + ((a.rate + b.rate) / 2) * (b.t - a.t));
    }
  }

  static constant(rate: number, start = 0): TimeWarp {
    return new TimeWarp([{ t: start, rate }]);
  }

  rateAt(t: number): number {
    const k = this.keys;
    if (t <= k[0].t) return t < k[0].t ? 0 : k[0].rate;
    for (let i = 1; i < k.length; i++) {
      if (t < k[i].t) {
        const u = (t - k[i - 1].t) / (k[i].t - k[i - 1].t);
        return k[i - 1].rate + (k[i].rate - k[i - 1].rate) * u;
      }
    }
    return k[k.length - 1].rate;
  }

  /** Cumulative (fractional) ticks elapsed at video time t. */
  ticksAt(t: number): number {
    const k = this.keys;
    if (t <= k[0].t) return 0;
    for (let i = 1; i < k.length; i++) {
      if (t < k[i].t) {
        const a = k[i - 1];
        const dt = t - a.t;
        const slope = (k[i].rate - a.rate) / (k[i].t - a.t);
        return this.cum[i - 1] + a.rate * dt + 0.5 * slope * dt * dt;
      }
    }
    const last = k[k.length - 1];
    return this.cum[k.length - 1] + last.rate * (t - last.t);
  }

  /** Inverse of ticksAt: the video time at which `tick` ticks have elapsed. */
  timeAtTick(tick: number): number {
    if (tick <= 0) return this.keys[0].t;
    let lo = this.keys[0].t;
    let hi = lo + 1;
    while (this.ticksAt(hi) < tick) {
      hi = lo + (hi - lo) * 2;
      if (hi > 1e7) return Infinity;
    }
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (this.ticksAt(mid) < tick) lo = mid;
      else hi = mid;
    }
    return hi;
  }
}

/**
 * Fluent builder for pacing curves: hold speed, ramp, slow-mo until a tick is
 * reached, etc. Times are video seconds; rates are ticks per second.
 *
 *   new WarpBuilder(GO, 70).holdUntilTick(400).rampTo(20, 0.3).holdUntilTick(450).rampTo(70, 0.4).build()
 */
export class WarpBuilder {
  readonly keys: RateKey[];
  private cumTicks = 0;
  constructor(t0: number, rate: number) {
    this.keys = [{ t: t0, rate }];
  }
  get t(): number {
    return this.keys[this.keys.length - 1].t;
  }
  get rate(): number {
    return this.keys[this.keys.length - 1].rate;
  }
  /** cumulative ticks at the last key */
  get ticks(): number {
    return this.cumTicks;
  }
  private push(t: number, rate: number): this {
    const last = this.keys[this.keys.length - 1];
    this.cumTicks += ((last.rate + rate) / 2) * (t - last.t);
    this.keys.push({ t, rate });
    return this;
  }
  holdFor(dur: number): this {
    return this.push(this.t + dur, this.rate);
  }
  /** Keep the current rate until `tick` ticks have elapsed (no-op if already past). */
  holdUntilTick(tick: number): this {
    if (tick <= this.cumTicks || this.rate <= 0) return this;
    return this.push(this.t + (tick - this.cumTicks) / this.rate, this.rate);
  }
  rampTo(rate: number, dur: number): this {
    return this.push(this.t + dur, rate);
  }
  build(): TimeWarp {
    return new TimeWarp(this.keys);
  }
}
