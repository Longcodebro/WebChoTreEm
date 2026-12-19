import type { AnswerKey } from '@webchotreem/shared-types';

export interface QueuedAttempt {
  sessionId: string;
  clientAttemptId: string;
  questionId: string;
  selectedKey: AnswerKey;
  responseTimeMs: number;
  queuedAt: string;
}

const STORAGE_KEY = 'vuonquyen_telemetry_queue_v1';

/**
 * Hàng đợi lưu tạm lượt trả lời vào localStorage (có fallback bộ nhớ RAM khi trình duyệt khóa localStorage).
 * Mọi lượt gửi lại đều đính kèm clientAttemptId (idempotent) nên Backend không bao giờ ghi đúp số liệu NCKH.
 */
class TelemetryQueue {
  private memoryFallback: QueuedAttempt[] = [];

  private getStorage(): Storage | null {
    if (typeof window === 'undefined') return null;
    try {
      const storage = window.localStorage;
      if (
        !storage ||
        typeof storage.getItem !== 'function' ||
        typeof storage.setItem !== 'function'
      ) {
        return null;
      }
      return storage;
    } catch {
      return null;
    }
  }

  private readAll(): QueuedAttempt[] {
    const storage = this.getStorage();
    if (!storage) return [...this.memoryFallback];
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QueuedAttempt[]) : [];
    } catch {
      return [...this.memoryFallback];
    }
  }

  private writeAll(items: QueuedAttempt[]): void {
    this.memoryFallback = [...items];
    const storage = this.getStorage();
    if (!storage) return;
    try {
      if (items.length === 0) {
        storage.removeItem(STORAGE_KEY);
      } else {
        storage.setItem(STORAGE_KEY, JSON.stringify(items));
      }
    } catch {
      // Giữ trong memoryFallback khi trình duyệt ẩn danh khóa quota localStorage
    }
  }

  enqueue(item: Omit<QueuedAttempt, 'queuedAt'>): void {
    const current = this.readAll();
    if (current.some((x) => x.clientAttemptId === item.clientAttemptId)) return;
    current.push({ ...item, queuedAt: new Date().toISOString() });
    this.writeAll(current);
  }

  size(): number {
    return this.readAll().length;
  }

  clear(): void {
    this.writeAll([]);
  }

  async flush(sender: (item: QueuedAttempt) => Promise<void>): Promise<{
    sent: number;
    remaining: number;
  }> {
    const pending = this.readAll();
    if (pending.length === 0) return { sent: 0, remaining: 0 };

    const stillFailed: QueuedAttempt[] = [];
    let sent = 0;

    for (const item of pending) {
      try {
        await sender(item);
        sent += 1;
      } catch {
        stillFailed.push(item);
      }
    }

    this.writeAll(stillFailed);
    return { sent, remaining: stillFailed.length };
  }
}

export const telemetryQueue = new TelemetryQueue();
