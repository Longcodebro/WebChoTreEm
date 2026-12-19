import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audioManager } from './audio-manager';

describe('AudioManager (Hybrid Audio + TTS Gender/Rate/Volume Preferences)', () => {
  const cancelSpy = vi.fn();
  const speakSpy = vi.fn();
  let lastUtterance: {
    text: string;
    rate: number;
    pitch: number;
    volume: number;
    voice: { name: string } | null;
  } | null = null;

  beforeEach(() => {
    cancelSpy.mockClear();
    speakSpy.mockClear();
    lastUtterance = null;
    audioManager.setMuted(false);
    audioManager.configure({
      voiceGender: 'female',
      speechRate: 'normal',
      voiceVolume: 1,
      sfxEnabled: true,
    });

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel: cancelSpy,
        speak: (u: typeof lastUtterance) => {
          lastUtterance = u;
          speakSpy(u);
        },
        getVoices: () => [
          { lang: 'vi-VN', name: 'Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)' },
          { lang: 'vi-VN', name: 'Microsoft NamMinh Online (Natural) - Vietnamese (Vietnam)' },
        ],
      },
    });

    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        voice: { name: string } | null = null;
        constructor(t: string) {
          this.text = t;
        }
      };
  });

  it('gọi cancel() trước khi đọc câu mới (Audio Guard chống chồng tiếng)', () => {
    audioManager.speak('Đúng rồi! Bé giỏi quá!');
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(speakSpy).toHaveBeenCalledTimes(1);
  });

  it('không phát âm thanh khi đang bật chế độ tắt tiếng (muted) hoặc âm lượng bằng 0', () => {
    audioManager.setMuted(true);
    cancelSpy.mockClear();
    audioManager.speak('Xin chào bé');
    expect(speakSpy).not.toHaveBeenCalled();

    audioManager.setMuted(false);
    audioManager.configure({ voiceVolume: 0 });
    audioManager.speak('Xin chào bé');
    expect(speakSpy).not.toHaveBeenCalled();
  });

  it('chọn đúng giọng Nữ / Nam tiếng Việt (không nhận nhầm chữ Vietnam thành giọng Nam) và áp dụng tốc độ đọc', () => {
    audioManager.configure({ voiceGender: 'female', speechRate: 'slow', voiceVolume: 0.85 });
    audioManager.speak('Câu hỏi của cô giáo');
    expect(lastUtterance?.voice?.name).toContain('HoaiMy');
    expect(lastUtterance?.rate).toBe(0.78);
    expect(lastUtterance?.volume).toBe(0.85);

    audioManager.configure({ voiceGender: 'male', speechRate: 'fast' });
    audioManager.speak('Câu hỏi của thầy giáo');
    expect(lastUtterance?.voice?.name).toContain('NamMinh');
    expect(lastUtterance?.rate).toBe(1.12);
  });

  it('hỗ trợ speakSequence đọc tuần tự từng bước và dừng ngay khi gọi stopSpeech', () => {
    const started: string[] = [];
    audioManager.speakSequence([
      { text: 'Câu hỏi', onStart: () => started.push('q') },
      { text: 'Đáp án A', onStart: () => started.push('a') },
    ]);
    expect(started).toEqual(['q']);
    expect(speakSpy).toHaveBeenCalledTimes(1);
    audioManager.stopSpeech();
    expect(cancelSpy).toHaveBeenCalledTimes(2);
  });
});
