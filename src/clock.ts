/** Source of the current time. Everything that depends on time takes a Clock (D-015). */
export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

/** A clock for tests: it only moves when the test moves it. */
export class FakeClock implements Clock {
  #current: number;

  constructor(start: Date) {
    this.#current = start.getTime();
  }

  now(): Date {
    return new Date(this.#current);
  }

  set(time: Date): void {
    this.#current = time.getTime();
  }

  advance(ms: number): void {
    this.#current += ms;
  }
}
