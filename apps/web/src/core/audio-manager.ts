/**
 * Bộ quản lý âm thanh hỗn hợp ưu tiên trẻ 3–6 tuổi chưa biết đọc (ADR-004 & ADR-012):
 * - Phát hiệu ứng SFX 0ms delay bằng Web Audio API.
 * - Đọc câu hỏi/đáp án: ưu tiên audioUrl (MinIO/R2) -> fallback Web Speech API (vi-VN) có lắng nghe voiceschanged.
 * - Hỗ trợ speakSequence để tự động đọc tuần tự Câu hỏi -> Đáp án 1 -> Đáp án 2 -> Đáp án 3 kèm highlight từng thẻ.
 * - Audio Guard: luôn tăng sequenceId và dừng tiếng cũ ngay lập tức để chống chồng tiếng.
 */
export interface SpeechSequenceStep {
  text: string;
  audioUrl?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private muted = false;
  private cachedViVoice: SpeechSynthesisVoice | null = null;
  private sequenceToken = 0;
  private pendingTimer: number | null = null;

  constructor() {
    this.initVoiceCache();
  }

  private initVoiceCache(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const resolveViVoice = () => {
      try {
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        const viVoice =
          voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ??
          voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
          null;
        if (viVoice) {
          this.cachedViVoice = viVoice;
        }
      } catch {
        // Bỏ qua an toàn trên môi trường mock/trình duyệt không có getVoices
      }
    };

    resolveViVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', resolveViVoice);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (next) this.stopSpeech();
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  stopSpeech(): void {
    this.sequenceToken += 1;
    if (this.pendingTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    if (this.activeAudioEl) {
      this.activeAudioEl.onended = null;
      this.activeAudioEl.onerror = null;
      this.activeAudioEl.pause();
      this.activeAudioEl.currentTime = 0;
      this.activeAudioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private playTone(freq: number, durationSec: number, type: OscillatorType = 'sine', delay = 0) {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playPop(): void {
    this.playTone(520, 0.09, 'triangle');
    this.playTone(760, 0.08, 'sine', 0.04);
  }

  playCorrect(): void {
    this.playTone(523.25, 0.14, 'triangle', 0);
    this.playTone(659.25, 0.14, 'triangle', 0.1);
    this.playTone(783.99, 0.24, 'triangle', 0.2);
  }

  playWrong(): void {
    this.playTone(310, 0.16, 'sine', 0);
    this.playTone(250, 0.22, 'sine', 0.14);
  }

  playWater(): void {
    this.playTone(440, 0.1, 'sine', 0);
    this.playTone(587, 0.1, 'sine', 0.08);
    this.playTone(698, 0.14, 'sine', 0.16);
  }

  speak(text: string, audioUrl?: string | null): void {
    if (this.muted) return;
    this.stopSpeech();
    this.playSingleItem(text, audioUrl);
  }

  /**
   * Đọc tuần tự nhiều đoạn (vd: Câu hỏi -> 3 đáp án) để trẻ 3–6 tuổi không biết đọc nghe trọn vẹn mà không cần tự bấm từng nút.
   */
  speakSequence(steps: SpeechSequenceStep[], onComplete?: () => void): void {
    if (this.muted || steps.length === 0) {
      onComplete?.();
      return;
    }

    this.stopSpeech();
    const token = this.sequenceToken;

    const runStep = (idx: number) => {
      if (token !== this.sequenceToken || this.muted) return;
      if (idx >= steps.length) {
        onComplete?.();
        return;
      }

      const step = steps[idx];
      step.onStart?.();

      const proceed = () => {
        if (token !== this.sequenceToken) return;
        step.onEnd?.();
        if (idx + 1 >= steps.length) {
          onComplete?.();
          return;
        }
        this.pendingTimer = window.setTimeout(() => {
          this.pendingTimer = null;
          runStep(idx + 1);
        }, 320);
      };

      this.playSingleItem(step.text, step.audioUrl, proceed);
    };

    runStep(0);
  }

  private playSingleItem(text: string, audioUrl?: string | null, onDone?: () => void): void {
    if (audioUrl && typeof Audio !== 'undefined') {
      const audio = new Audio(audioUrl);
      this.activeAudioEl = audio;
      audio.onended = () => {
        if (this.activeAudioEl === audio) {
          this.activeAudioEl = null;
        }
        onDone?.();
      };
      audio.onerror = () => {
        if (this.activeAudioEl === audio) {
          this.activeAudioEl = null;
        }
        this.speakWithTts(text, onDone);
      };
      audio.play().catch(() => {
        if (this.activeAudioEl === audio) {
          this.activeAudioEl = null;
        }
        this.speakWithTts(text, onDone);
      });
      return;
    }

    this.speakWithTts(text, onDone);
  }

  private speakWithTts(text: string, onDone?: () => void): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone?.();
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 0.9;
      utterance.pitch = 1.06;

      if (!this.cachedViVoice) {
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        this.cachedViVoice =
          voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ??
          voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
          null;
      }
      if (this.cachedViVoice) {
        utterance.voice = this.cachedViVoice;
      }

      if (onDone) {
        let finished = false;
        const finishOnce = () => {
          if (finished) return;
          finished = true;
          onDone();
        };
        utterance.onend = finishOnce;
        utterance.onerror = finishOnce;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      onDone?.();
    }
  }
}

export const audioManager = new AudioManager();
