/**
 * Bộ quản lý âm thanh hỗn hợp ưu tiên trẻ mầm non & tiểu học:
 * - Phát hiệu ứng SFX 0ms delay bằng Web Audio API (có thể bật/tắt riêng qua sfxEnabled).
 * - Đọc câu hỏi/đáp án: ưu tiên audioUrl (MinIO/R2) -> fallback Web Speech API (vi-VN) có chọn giọng Nữ/Nam, tốc độ đọc và âm lượng.
 * - Audio Guard: luôn tăng sequenceToken và dừng tiếng cũ ngay lập tức để chống chồng tiếng khi rê chuột nhanh.
 */
export type VoiceGender = 'female' | 'male';
export type SpeechRatePreset = 'slow' | 'normal' | 'fast';

export interface AudioPreferences {
  voiceGender: VoiceGender;
  speechRate: SpeechRatePreset;
  voiceVolume: number;
  sfxEnabled: boolean;
}

export interface SpeechSequenceStep {
  text: string;
  audioUrl?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
}

const RATE_MAP: Record<SpeechRatePreset, number> = {
  slow: 0.78,
  normal: 0.94,
  fast: 1.12,
};

class AudioManager {
  private ctx: AudioContext | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private muted = false;
  private viVoices: SpeechSynthesisVoice[] = [];
  private sequenceToken = 0;
  private pendingTimer: number | null = null;
  private prefs: AudioPreferences = {
    voiceGender: 'male',
    speechRate: 'normal',
    voiceVolume: 1,
    sfxEnabled: true,
  };

  constructor() {
    this.initVoiceCache();
  }

  private refreshVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      this.viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
    } catch {
      this.viVoices = [];
    }
  }

  private initVoiceCache(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.refreshVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => this.refreshVoices());
  }

  configure(next: Partial<AudioPreferences>): void {
    this.prefs = {
      ...this.prefs,
      ...next,
      voiceVolume:
        next.voiceVolume !== undefined
          ? Math.min(1, Math.max(0, next.voiceVolume))
          : this.prefs.voiceVolume,
    };
  }

  getPreferences(): AudioPreferences {
    return { ...this.prefs };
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
    if (this.muted || !this.prefs.sfxEnabled) return;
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
    if (this.muted || this.prefs.voiceVolume <= 0) return;
    this.stopSpeech();
    this.playSingleItem(text, audioUrl);
  }

  speakSequence(steps: SpeechSequenceStep[], onComplete?: () => void): void {
    if (this.muted || this.prefs.voiceVolume <= 0 || steps.length === 0) {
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
      audio.volume = this.prefs.voiceVolume;
      audio.playbackRate = RATE_MAP[this.prefs.speechRate] / 0.94;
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
      audio.play().catch((err: unknown) => {
        if (this.activeAudioEl === audio) {
          this.activeAudioEl = null;
        }
        // Không rơi về giọng Web Speech cũ khi trình duyệt chỉ tạm chặn autoplay cho file MP3 hợp lệ
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          onDone?.();
          return;
        }
        this.speakWithTts(text, onDone);
      });
      return;
    }

    this.speakWithTts(text, onDone);
  }

  /**
   * Chọn voice tiếng Việt khớp giới tính Nữ/Nam:
   * Loại bỏ chuỗi "vietnam"/"vietnamese" trước khi dò từ khóa "nam" để không nhận nhầm tên quốc gia thành giọng Nam.
   */
  private resolveVoiceAndPitch(): { voice: SpeechSynthesisVoice | null; pitch: number } {
    this.refreshVoices();
    const list = this.viVoices;
    if (list.length === 0) {
      return {
        voice: null,
        pitch: this.prefs.voiceGender === 'male' ? 0.8 : 1.14,
      };
    }

    const cleanName = (v: SpeechSynthesisVoice) =>
      v.name.toLowerCase().replace(/viet\s*nam|vietnamese/g, ' ');

    const femaleMatch = list.find((v) =>
      /hoai\s*my|linh|female|woman|nữ|\bnu\b/.test(cleanName(v)),
    );
    const maleMatch = list.find((v) =>
      /nam\s*minh|\bminh\b|\bnam\b|\ban\b|\bmale\b|\bman\b/.test(cleanName(v)),
    );

    if (this.prefs.voiceGender === 'male') {
      if (maleMatch) {
        return { voice: maleMatch, pitch: 0.94 };
      }
      // Thiết bị chỉ có 1 voice tiếng Việt chung -> hạ pitch trầm tự nhiên cho giọng Nam
      return { voice: list[0], pitch: 0.78 };
    }

    if (femaleMatch) {
      return { voice: femaleMatch, pitch: 1.1 };
    }
    const nonMale = list.find((v) => v !== maleMatch) ?? list[0];
    return { voice: nonMale, pitch: 1.16 };
  }

  private speakWithTts(text: string, onDone?: () => void): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone?.();
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      const { voice, pitch } = this.resolveVoiceAndPitch();
      utterance.lang = 'vi-VN';
      utterance.rate = RATE_MAP[this.prefs.speechRate];
      utterance.pitch = pitch;
      utterance.volume = this.prefs.voiceVolume;
      if (voice) {
        utterance.voice = voice;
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
