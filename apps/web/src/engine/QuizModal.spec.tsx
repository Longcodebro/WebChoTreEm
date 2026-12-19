import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

describe('QuizModal (pre-reader retry-until-correct & double-tap lock)', () => {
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

    // Bấm đúp liên tiếp vào A khi request đầu chưa trả về → chỉ gọi API 1 lần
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

    // Chọn lại đáp án đúng B
    fireEvent.click(optB);
    await waitFor(() => {
      expect(screen.getByText(/Đúng rồi! Bé giỏi quá!/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));
    expect(onSolvedContinue).toHaveBeenCalledTimes(1);
  });
});
