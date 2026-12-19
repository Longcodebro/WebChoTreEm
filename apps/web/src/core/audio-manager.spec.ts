import { describe, expect, it, vi, beforeEach } from 'vitest';
import { audioManager } from './audio-manager';

describe('AudioManager (Hybrid Audio + TTS Fallback Mock)', () => {
  const cancelSpy = vi.fn();
  const speakSpy = vi.fn();

  beforeEach(() => {
    cancelSpy.mockClear();
    speakSpy.mockClear();
    audioManager.setMuted(false);

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        cancel: cancelSpy,
        speak: speakSpy,
        getVoices: () => [{ lang: 'vi-VN', name: 'Vietnamese' }],
      },
    });

    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        voice: unknown = null;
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

  it('không phát âm thanh khi đang bật chế độ tắt tiếng (muted)', () => {
    audioManager.setMuted(true);
    cancelSpy.mockClear();
    audioManager.speak('Xin chào bé');
    expect(speakSpy).not.toHaveBeenCalled();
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
