class MagiSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'square',
    gainPeak = 0.03,
    delaySec = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playInitiate(): void {
    this.playTone(880, 0.055, 'square', 0.025, 0);
    this.playTone(1318.5, 0.07, 'square', 0.025, 0.06);
    this.playTone(1760, 0.09, 'triangle', 0.03, 0.125);
  }

  public playTelemetryTick(): void {
    this.playTone(1520, 0.024, 'square', 0.01, 0);
  }

  public playCrossExamShift(): void {
    this.playTone(622.25, 0.07, 'sawtooth', 0.022, 0);
    this.playTone(932.33, 0.09, 'square', 0.022, 0.075);
  }

  public playNodeLock(vote: 'APPROVE' | 'REJECT'): void {
    if (vote === 'APPROVE') {
      this.playTone(1046.5, 0.075, 'triangle', 0.038, 0);
      this.playTone(1567.98, 0.11, 'triangle', 0.038, 0.065);
    } else {
      this.playTone(415.3, 0.085, 'sawtooth', 0.03, 0);
      this.playTone(293.66, 0.13, 'sawtooth', 0.03, 0.075);
    }
  }

  public playFinalVerdict(verdict: 'APPROVED' | 'DENIED'): void {
    if (verdict === 'APPROVED') {
      this.playTone(783.99, 0.09, 'triangle', 0.04, 0);
      this.playTone(1046.5, 0.09, 'triangle', 0.04, 0.085);
      this.playTone(1567.98, 0.25, 'triangle', 0.045, 0.17);
    } else {
      this.playTone(311.13, 0.12, 'sawtooth', 0.038, 0);
      this.playTone(233.08, 0.12, 'sawtooth', 0.038, 0.125);
      this.playTone(155.56, 0.3, 'sawtooth', 0.042, 0.25);
    }
  }

  public playAbort(): void {
    this.playTone(370.0, 0.08, 'sawtooth', 0.032, 0);
    this.playTone(220.0, 0.16, 'sawtooth', 0.035, 0.085);
  }
}

export const soundEngine = new MagiSoundEngine();
