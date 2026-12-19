import { describe, expect, it } from 'vitest';
import { parseCsvQuestions, parseJsonQuestions, SAMPLE_CSV_TEMPLATE } from './question-import';

describe('Question Bulk Import Parser (CSV / JSON)', () => {
  it('parse chuẩn file CSV mẫu có dấu tiếng Việt và dấu phẩy trong ngoặc kép', () => {
    const result = parseCsvQuestions(SAMPLE_CSV_TEMPLATE);
    expect(result.errors).toEqual([]);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].orderIndex).toBe(1);
    expect(result.items[0].correctKey).toBe('B');
    expect(result.items[0].options).toHaveLength(3);
  });

  it('báo lỗi chính xác theo từng dòng khi thiếu đáp án hoặc sai correctKey', () => {
    const badCsv = [
      'orderIndex,promptText,optionA,optionB,optionC,correctKey',
      '1,Câu hỏi hợp lệ?,A1,B1,C1,A',
      '2,,A2,B2,C2,B',
      '3,Câu sai key?,A3,B3,C3,D',
    ].join('\n');

    const result = parseCsvQuestions(badCsv);
    expect(result.items).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('Dòng 3');
    expect(result.errors[1]).toContain('Dòng 4');
  });

  it('parse chuẩn JSON array và báo lỗi nếu JSON lỗi cú pháp', () => {
    const valid = parseJsonQuestions(
      JSON.stringify([
        {
          orderIndex: 1,
          promptText: 'Bé có quyền được yêu thương không?',
          correctKey: 'A',
          options: [
            { key: 'A', text: 'Có' },
            { key: 'B', text: 'Không' },
            { key: 'C', text: 'Chưa biết' },
          ],
        },
      ]),
    );
    expect(valid.errors).toEqual([]);
    expect(valid.items).toHaveLength(1);

    const invalid = parseJsonQuestions('{ bad json');
    expect(invalid.items).toHaveLength(0);
    expect(invalid.errors[0]).toContain('không hợp lệ');
  });

  it('hỗ trợ CSV phân cách bằng dấu chấm phẩy (;) và tiêu đề tiếng Việt xuất từ Excel', () => {
    const viCsv = [
      'STT;Nội dung câu hỏi;Phương án A;Phương án B;Phương án C;Đáp án đúng',
      '1;Khi gặp người lạ cho kẹo bé làm gì?;Nhận ngay;Từ chối lễ phép và báo người lớn;Đi theo họ;Đáp án B',
    ].join('\n');
    const parsed = parseCsvQuestions(viCsv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].correctKey).toBe('B');
  });
});
