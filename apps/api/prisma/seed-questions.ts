import { PrismaClient, ProgressionType } from '@prisma/client';
import * as fs from 'node:fs';
import * as path from 'node:path';

const prisma = new PrismaClient();

interface SeedPack {
  packKey: string;
  gameKey: string;
  title: string;
  topic: string;
  ageGroup: string;
  questions: Array<{
    orderIndex: number;
    promptText: string;
    options: Array<{ key: 'A' | 'B' | 'C'; text: string }>;
    correctKey: 'A' | 'B' | 'C';
    metadata: Record<string, unknown>;
  }>;
}

const GARDEN_GAMES = [
  {
    key: 'safe_garden',
    name: 'Vườn an toàn',
    subtitle: 'Biết tìm người giúp đỡ và giữ mình an toàn.',
    iconKey: 'shield',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: false,
    sortOrder: 1,
    configJson: { feedbackCorrect: 'Đúng rồi! Bé giỏi quá!', feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!' },
  },
  {
    key: 'egg_picker',
    name: 'Vườn vui chơi',
    subtitle: 'Chơi cùng bạn và chia sẻ niềm vui.',
    iconKey: 'kite',
    progressionType: ProgressionType.LEVEL_GROUPS,
    isComingSoon: false,
    sortOrder: 2,
    configJson: { questionsPerLevel: 3, feedbackCorrect: 'Đúng rồi! Bé giỏi quá!', feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!' },
  },
  {
    key: 'care_garden',
    name: 'Vườn chăm sóc',
    subtitle: 'Nhận sự chăm sóc khi cần giúp đỡ.',
    iconKey: 'heart',
    progressionType: ProgressionType.THREE_STAGES,
    isComingSoon: false,
    sortOrder: 3,
    configJson: { stages: ['seed', 'care', 'harvest'], feedbackCorrect: 'Đúng rồi! Bé giỏi quá!', feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!' },
  },
  {
    key: 'learning_garden',
    name: 'Vườn học tập',
    subtitle: 'Mỗi bạn nhỏ đều được học và khám phá.',
    iconKey: 'books',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: true,
    sortOrder: 4,
    configJson: {},
  },
  {
    key: 'rest_garden',
    name: 'Vườn nghỉ ngơi',
    subtitle: 'Nghỉ ngơi giúp bé khỏe và vui.',
    iconKey: 'moon',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: true,
    sortOrder: 5,
    configJson: {},
  },
  {
    key: 'listening_garden',
    name: 'Vườn lắng nghe',
    subtitle: 'Ý kiến của bé xứng đáng được lắng nghe.',
    iconKey: 'ear',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: true,
    sortOrder: 6,
    configJson: {},
  },
  {
    key: 'voice_garden',
    name: 'Vườn ý kiến',
    subtitle: 'Bé có thể nói điều mình nghĩ và cảm thấy.',
    iconKey: 'star',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: true,
    sortOrder: 7,
    configJson: {},
  },
];

async function main() {
  for (const g of GARDEN_GAMES) {
    await prisma.game.upsert({
      where: { key: g.key },
      update: g,
      create: g,
    });
  }

  const dataPath = path.join(__dirname, 'data', 'questions-90.json');
  const packs = JSON.parse(fs.readFileSync(dataPath, 'utf-8')) as SeedPack[];

  let totalQuestions = 0;
  for (const p of packs) {
    const pack = await prisma.questionPack.upsert({
      where: { packKey: p.packKey },
      update: {
        title: p.title,
        topic: p.topic,
        ageGroup: p.ageGroup,
        isShared: true,
      },
      create: {
        packKey: p.packKey,
        title: p.title,
        topic: p.topic,
        ageGroup: p.ageGroup,
        isShared: true,
      },
    });

    for (const q of p.questions) {
      await prisma.question.upsert({
        where: {
          packId_orderIndex: {
            packId: pack.id,
            orderIndex: q.orderIndex,
          },
        },
        update: {
          promptText: q.promptText,
          optionsJson: q.options,
          correctKey: q.correctKey,
          metadataJson: q.metadata as object,
        },
        create: {
          packId: pack.id,
          orderIndex: q.orderIndex,
          promptText: q.promptText,
          optionsJson: q.options,
          correctKey: q.correctKey,
          metadataJson: q.metadata as object,
        },
      });
      totalQuestions += 1;
    }
  }

  console.log(`Đã nạp thành công ${GARDEN_GAMES.length} khu vườn và ${totalQuestions} câu hỏi chuẩn.`);
}

main()
  .catch((err) => {
    console.error('Seed questions thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
