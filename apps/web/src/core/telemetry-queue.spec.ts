import { beforeEach, describe, expect, it, vi } from 'vitest';
import { telemetryQueue } from './telemetry-queue';

describe('TelemetryQueue (offline idempotent sync)', () => {
  beforeEach(() => {
    telemetryQueue.clear();
  });

  it('lưu hàng đợi chống trùng clientAttemptId và đồng bộ sạch khi mạng khôi phục', async () => {
    telemetryQueue.enqueue({
      sessionId: 'sess-1',
      clientAttemptId: 'uuid-1',
      questionId: 'q-1',
      selectedKey: 'B',
      responseTimeMs: 2400,
    });
    // Gửi trùng clientAttemptId phải bị bỏ qua
    telemetryQueue.enqueue({
      sessionId: 'sess-1',
      clientAttemptId: 'uuid-1',
      questionId: 'q-1',
      selectedKey: 'B',
      responseTimeMs: 2400,
    });

    expect(telemetryQueue.size()).toBe(1);

    const sender = vi.fn().mockResolvedValue(undefined);
    const result = await telemetryQueue.flush(sender);
    expect(result).toEqual({ sent: 1, remaining: 0 });
    expect(sender).toHaveBeenCalledTimes(1);
    expect(telemetryQueue.size()).toBe(0);
  });

  it('giữ lại các lượt vẫn lỗi mạng để thử đồng bộ ở lần sau', async () => {
    telemetryQueue.enqueue({
      sessionId: 'sess-2',
      clientAttemptId: 'uuid-fail',
      questionId: 'q-2',
      selectedKey: 'A',
      responseTimeMs: 1800,
    });

    const failingSender = vi.fn().mockRejectedValue(new Error('Network offline'));
    const result = await telemetryQueue.flush(failingSender);
    expect(result).toEqual({ sent: 0, remaining: 1 });
    expect(telemetryQueue.size()).toBe(1);
  });
});
