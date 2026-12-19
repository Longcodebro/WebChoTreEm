import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { audioManager } from '../core/audio-manager';
import type { AttemptResult, PlayQuestion } from './game-types';
import { QuizModal } from './QuizModal';

const SAMPLE_QUESTION: PlayQuestion = {
  id: 'q-1',
  orderIndex: 1,
  promptText: 'Khi gặp người lạ, con có nên tự ý đi theo họ không?',
  promptImageUrl: null,
  audioUrl: null,
  options: [
    { key: 'A', text: 'Có' },
    { key: 'B', text: 'Không' },
    { key: 'C', text: 'Tùy lúc' },
  ],
  metadata: null,
};

describe('QuizModal (chỉ đọc câu hỏi khi mở, trỏ chuột mới đọc đáp án & khóa bấm đúp)', () => {
  it('chỉ đọc câu hỏi khi mở modal và đọc đúng đáp án khi trỏ chuột vào thẻ đó', () => {
    const seqSpy = vi
      .spyOn(audioManager, 'speakSequence')
      .mockImplementation((steps, onComplete) => {
        steps[0]?.onStart?.();
        steps[0]?.onEnd?.();
        onComplete?.();
      });

    render(
      <QuizModal
        gameName="Vườn an toàn"
        question={SAMPLE_QUESTION}
        totalQuestions={30}
        solvedCount={0}
        onSubmitAnswer={vi.fn()}
        onSolvedContinue={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    // Lúc mở câu hỏi: chỉ đọc đúng 1 bước là câu hỏi (KHÔNG đọc sẵn 3 đáp án)
    expect(seqSpy).toHaveBeenCalledTimes(1);
    expect(seqSpy.mock.calls[0][0]).toHaveLength(1);
    expect(seqSpy.mock.calls[0][0][0].text).toBe(SAMPLE_QUESTION.promptText);

    // Khi trỏ chuột vào thẻ đáp án B -> chỉ đọc đáp án B ("Không")
    const optBButton = screen.getByRole('button', { name: /Chọn đáp án B/i });
    fireEvent.mouseEnter(optBButton.parentElement!);

    expect(seqSpy).toHaveBeenCalledTimes(2);
    expect(seqSpy.mock.calls[1][0]).toHaveLength(1);
    expect(seqSpy.mock.calls[1][0][0].text).toBe('Không');

    seqSpy.mockRestore();
  });

  it('cho phép chọn lại khi sai và khóa bấm đúp trong lúc đang gửi đáp án', async () => {
    let resolveFirst!: (val: AttemptResult) => void;
    const onSubmitAnswer = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<AttemptResult>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({
        attemptId: 'att-2',
        idempotentReplay: false,
        isCorrect: true,
        attemptNumber: 2,
        feedbackText: 'Đúng rồi! Bé giỏi quá!',
      });
    const onSolvedContinue = vi.fn();

    render(
      <QuizModal
        gameName="Vườn an toàn"
        question={SAMPLE_QUESTION}
        totalQuestions={30}
        solvedCount={0}
        onSubmitAnswer={onSubmitAnswer}
        onSolvedContinue={onSolvedContinue}
        onClose={vi.fn()}
      />,
    );

    const optA = screen.getByRole('button', { name: /Chọn đáp án A/i });
    const optB = screen.getByRole('button', { name: /Chọn đáp án B/i });

    fireEvent.click(optA);
    fireEvent.click(optA);
    expect(onSubmitAnswer).toHaveBeenCalledTimes(1);

    resolveFirst({
      attemptId: 'att-1',
      idempotentReplay: false,
      isCorrect: false,
      attemptNumber: 1,
      feedbackText: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
    });

    await waitFor(() => {
      expect(screen.getByText(/Ôi, chưa đúng rồi/i)).toBeInTheDocument();
    });

    fireEvent.click(optB);
    await waitFor(() => {
      expect(screen.getByText(/Đúng rồi! Bé giỏi quá!/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));
    expect(onSolvedContinue).toHaveBeenCalledTimes(1);
  });
});
