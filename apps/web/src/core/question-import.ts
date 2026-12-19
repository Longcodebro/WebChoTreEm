import type { AnswerKey } from '@webchotreem/shared-types';
import { readSheet } from 'read-excel-file/browser';

export interface ImportQuestionRow {
  orderIndex: number;
  promptText: string;
  promptImageUrl?: string;
  audioUrl?: string;
  correctKey: AnswerKey;
  options: Array<{ key: AnswerKey; text: string }>;
}

export interface ImportParseResult {
  items: ImportQuestionRow[];
  errors: string[];
}

function normalizeAnswerKey(raw: unknown): AnswerKey | null {
  const s = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/^(ĐÁP ÁN|DAP AN|PHƯƠNG ÁN|PHUONG AN|OPTION)\s*/i, '')
    .replace(/[.:\s]+$/, '');
  if (s === 'A' || s === 'B' || s === 'C') return s;
  return null;
}

/**
 * Tách 1 dòng CSV chuẩn (hỗ trợ cả dấu phẩy "," hoặc chấm phẩy ";" của Excel tiếng Việt,
 * kèm dấu ngoặc kép bao quanh và escape "").
 */
function parseCsvLine(line: string, delimiter = ','): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function validateTabularRows(rows: Array<Array<unknown>>): ImportParseResult {
  if (rows.length < 2) {
    return {
      items: [],
      errors: ['File cần có ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu câu hỏi.'],
    };
  }

  const header = rows[0].map((h) =>
    String(h ?? '')
      .trim()
      .toLowerCase(),
  );
  const col = (names: string[]) => header.findIndex((h) => names.includes(h));

  const idxOrder = col(['orderindex', 'order', 'stt', 'cau', 'câu', 'số thứ tự', 'so thu tu']);
  const idxPrompt = col([
    'prompttext',
    'prompt',
    'question',
    'cau_hoi',
    'câu hỏi',
    'nội dung câu hỏi',
    'noi dung cau hoi',
    'nội dung',
  ]);
  const idxA = col([
    'optiona',
    'a',
    'dap_an_a',
    'đáp án a',
    'phương án a',
    'phuong an a',
    'lựa chọn a',
    'lua chon a',
  ]);
  const idxB = col([
    'optionb',
    'b',
    'dap_an_b',
    'đáp án b',
    'phương án b',
    'phuong an b',
    'lựa chọn b',
    'lua chon b',
  ]);
  const idxC = col([
    'optionc',
    'c',
    'dap_an_c',
    'đáp án c',
    'phương án c',
    'phuong an c',
    'lựa chọn c',
    'lua chon c',
  ]);
  const idxCorrect = col([
    'correctkey',
    'correct',
    'dap_an_dung',
    'đáp án đúng',
    'dap_an',
    'đáp án',
    'ket_qua',
    'kết quả',
  ]);
  const idxImage = col(['promptimageurl', 'imageurl', 'image', 'ảnh', 'hình ảnh', 'hinh_anh']);
  const idxAudio = col(['audiourl', 'audio', 'âm thanh', 'am_thanh', 'giọng đọc']);

  if (idxPrompt < 0 || idxA < 0 || idxB < 0 || idxC < 0 || idxCorrect < 0) {
    return {
      items: [],
      errors: [
        'Thiếu cột bắt buộc. Header cần có: orderIndex, promptText, optionA, optionB, optionC, correctKey.',
      ],
    };
  }

  const items: ImportQuestionRow[] = [];
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const lineNum = r + 1;
    const isEmpty = row.every((c) => String(c ?? '').trim() === '');
    if (isEmpty) continue;

    const orderVal = idxOrder >= 0 ? Number(row[idxOrder]) : r;
    const orderIndex = Number.isInteger(orderVal) && orderVal > 0 ? orderVal : r;
    const promptText = String(row[idxPrompt] ?? '').trim();
    const textA = String(row[idxA] ?? '').trim();
    const textB = String(row[idxB] ?? '').trim();
    const textC = String(row[idxC] ?? '').trim();
    const correctKey = normalizeAnswerKey(row[idxCorrect]);

    if (!promptText) {
      errors.push(`Dòng ${lineNum}: Thiếu nội dung câu hỏi (promptText).`);
      continue;
    }
    if (!textA || !textB || !textC) {
      errors.push(`Dòng ${lineNum}: Cần đủ 3 đáp án optionA, optionB, optionC.`);
      continue;
    }
    if (!correctKey) {
      errors.push(`Dòng ${lineNum}: Đáp án đúng (correctKey) phải là A, B hoặc C.`);
      continue;
    }

    const promptImageUrl = idxImage >= 0 ? String(row[idxImage] ?? '').trim() : '';
    const audioUrl = idxAudio >= 0 ? String(row[idxAudio] ?? '').trim() : '';

    items.push({
      orderIndex,
      promptText,
      promptImageUrl: promptImageUrl || undefined,
      audioUrl: audioUrl || undefined,
      correctKey,
      options: [
        { key: 'A', text: textA },
        { key: 'B', text: textB },
        { key: 'C', text: textC },
      ],
    });
  }

  return { items, errors };
}

export function parseCsvQuestions(csvText: string): ImportParseResult {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const firstLine = lines[0] ?? '';
  const delimiter =
    parseCsvLine(firstLine, ';').length >= 5 && parseCsvLine(firstLine, ',').length < 5 ? ';' : ',';
  const rows = lines.map((line) => parseCsvLine(line, delimiter));
  return validateTabularRows(rows);
}

export function parseJsonQuestions(jsonText: string): ImportParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return { items: [], errors: ['File JSON không hợp lệ (lỗi cú pháp).'] };
  }

  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown }).items)
      ? (raw as { items: unknown[] }).items
      : raw && typeof raw === 'object' && Array.isArray((raw as { questions?: unknown }).questions)
        ? (raw as { questions: unknown[] }).questions
        : null;

  if (!list) {
    return {
      items: [],
      errors: ['JSON phải là mảng câu hỏi [...] hoặc object { "items" / "questions": [...] }.'],
    };
  }

  const items: ImportQuestionRow[] = [];
  const errors: string[] = [];

  list.forEach((entry, idx) => {
    const rowNum = idx + 1;
    if (!entry || typeof entry !== 'object') {
      errors.push(`Mục #${rowNum}: Không phải object câu hỏi hợp lệ.`);
      return;
    }
    const obj = entry as Record<string, unknown>;
    const promptText = String(obj.promptText ?? obj.question ?? '').trim();
    const correctKey = normalizeAnswerKey(obj.correctKey ?? obj.correct);
    const orderVal = Number(obj.orderIndex ?? rowNum);
    const orderIndex = Number.isInteger(orderVal) && orderVal > 0 ? orderVal : rowNum;
    const rawOpts = Array.isArray(obj.options) ? obj.options : [];

    const options: Array<{ key: AnswerKey; text: string }> = [];
    for (const o of rawOpts) {
      if (!o || typeof o !== 'object') continue;
      const oObj = o as Record<string, unknown>;
      const k = normalizeAnswerKey(oObj.key);
      const t = String(oObj.text ?? '').trim();
      if (k && t) options.push({ key: k, text: t });
    }
    if (options.length === 0) {
      const flatA = String(obj.optionA ?? '').trim();
      const flatB = String(obj.optionB ?? '').trim();
      const flatC = String(obj.optionC ?? '').trim();
      if (flatA) options.push({ key: 'A', text: flatA });
      if (flatB) options.push({ key: 'B', text: flatB });
      if (flatC) options.push({ key: 'C', text: flatC });
    }

    if (!promptText) {
      errors.push(`Mục #${rowNum}: Thiếu promptText.`);
      return;
    }
    if (options.length < 3) {
      errors.push(`Mục #${rowNum}: Cần đủ 3 đáp án A, B, C trong mảng options.`);
      return;
    }
    if (!correctKey) {
      errors.push(`Mục #${rowNum}: correctKey phải là A, B hoặc C.`);
      return;
    }

    items.push({
      orderIndex,
      promptText,
      promptImageUrl: typeof obj.promptImageUrl === 'string' ? obj.promptImageUrl : undefined,
      audioUrl: typeof obj.audioUrl === 'string' ? obj.audioUrl : undefined,
      correctKey,
      options: options.slice(0, 3),
    });
  });

  return { items, errors };
}

export async function parseImportFile(file: File): Promise<ImportParseResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    return parseJsonQuestions(await file.text());
  }
  if (lower.endsWith('.csv')) {
    return parseCsvQuestions(await file.text());
  }
  if (lower.endsWith('.xlsx')) {
    const rows = await readSheet(file);
    return validateTabularRows(rows);
  }
  return {
    items: [],
    errors: ['Định dạng không hỗ trợ. Vui lòng chọn file .xlsx, .csv hoặc .json.'],
  };
}

export const SAMPLE_CSV_TEMPLATE = `\uFEFForderIndex,promptText,optionA,optionB,optionC,correctKey
1,"Khi đi lạc ở siêu thị, bé nên tìm ai nhờ giúp?",Người lạ ngoài cổng,Chú bảo vệ hoặc cô thu ngân,Tự chạy ra đường lớn,B
2,"Trước khi ăn cơm, bé cần làm gì?",Rửa tay sạch bằng xà phòng,Chơi tiếp không cần rửa,Chạy nhảy quanh bàn,A
`;
