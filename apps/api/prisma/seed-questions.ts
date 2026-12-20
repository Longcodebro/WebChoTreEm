import { PrismaClient } from '@prisma/client';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CORE_GAMES, REDUNDANT_GAME_KEYS } from './core-games';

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
    audioUrl?: string | null;
    options: Array<{ key: 'A' | 'B' | 'C'; text: string; audioUrl?: string | null }>;
    correctKey: 'A' | 'B' | 'C';
    metadata: Record<string, unknown>;
  }>;
}

async function main() {
  // Xóa các trò chơi dư thừa (Sắp mở cũ) nếu còn tồn tại trong DB
  await prisma.game.deleteMany({
    where: { key: { in: [...REDUNDANT_GAME_KEYS] } },
  });

  for (const g of CORE_GAMES) {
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
          audioUrl: q.audioUrl ?? null,
          optionsJson: q.options,
          correctKey: q.correctKey,
          metadataJson: q.metadata as object,
        },
        create: {
          packId: pack.id,
          orderIndex: q.orderIndex,
          promptText: q.promptText,
          audioUrl: q.audioUrl ?? null,
          optionsJson: q.options,
          correctKey: q.correctKey,
          metadataJson: q.metadata as object,
        },
      });
      totalQuestions += 1;
    }
  }

  console.log(
    `Đã nạp thành công ${CORE_GAMES.length} trò chơi cốt lõi và ${totalQuestions} câu hỏi mẫu.`,
  );
}

main()
  .catch((err) => {
    console.error('Seed questions thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
