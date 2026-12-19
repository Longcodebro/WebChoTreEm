import type { QuestionMetadata, QuestionOption } from '@webchotreem/shared-types';

export interface PlayQuestion {
  id: string;
  orderIndex: number;
  promptText: string;
  promptImageUrl?: string | null;
  audioUrl?: string | null;
  options: QuestionOption[];
  metadata?: QuestionMetadata | null;
}

export interface AttemptResult {
  attemptId: string;
  idempotentReplay: boolean;
  isCorrect: boolean;
  attemptNumber: number;
  answeredCount?: number;
  totalQuestions?: number;
  sessionStatus?: 'IN_PROGRESS' | 'COMPLETED';
  feedbackText: string;
}

export interface GameSceneProps {
  gameName: string;
  childDisplayName: string;
  questions: PlayQuestion[];
  solvedIds: Set<string>;
  lastCelebrationTick: number;
  muted: boolean;
  onToggleMute: () => void;
  onRestart?: () => void;
  onBack: () => void;
  onSelectQuestion: (question: PlayQuestion) => void;
}
