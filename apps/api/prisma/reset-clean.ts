import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CORE_GAME_KEYS, CORE_GAMES } from './core-games';

const prisma = new PrismaClient();

/**
 * Đưa cơ sở dữ liệu về trạng thái sạch tinh để tự demo từ đầu:
 * - Xóa toàn bộ lượt chơi, phiên chơi, trò chơi đã giao, câu hỏi, bài giảng (question_packs),
 *   liên kết phụ huynh-trẻ, hồ sơ trẻ, lớp học, refresh tokens và mọi tài khoản trừ ADMIN.
 * - Xóa mọi trò chơi dư thừa, chỉ giữ đúng 3 khung trò chơi cốt lõi (safe_garden, egg_picker, care_garden).
 * - Đảm bảo tồn tại duy nhất 1 tài khoản ADMIN để đăng nhập bắt đầu tạo lớp, tài khoản và nạp bài giảng.
 */
async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_CLEAN_RESET !== 'true') {
    throw new Error(
      'Chặn reset:clean trên môi trường production (đặt ALLOW_CLEAN_RESET=true nếu thực sự muốn chạy).',
    );
  }

  const adminEmail =
    process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase() || 'admin@vuonquyencuabe.vn';
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || 'Admin123!';
  const adminName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Admin Trường Mầm Non';

  await prisma.$transaction(async (tx) => {
    await tx.questionAttempt.deleteMany({});
    await tx.playSession.deleteMany({});
    await tx.gameAssignment.deleteMany({});
    await tx.question.deleteMany({});
    await tx.questionPack.deleteMany({});
    await tx.childProfile.deleteMany({});
    await tx.classroom.deleteMany({});
    await tx.refreshToken.deleteMany({});
    await tx.user.deleteMany({
      where: { role: { not: UserRole.ADMIN } },
    });

    // Chỉ giữ đúng 3 khung trò chơi cốt lõi
    await tx.game.deleteMany({
      where: { key: { notIn: [...CORE_GAME_KEYS] } },
    });

    for (const g of CORE_GAMES) {
      await tx.game.upsert({
        where: { key: g.key },
        update: g,
        create: g,
      });
    }
  });

  // Đảm bảo có đúng 1 tài khoản ADMIN hoạt động
  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    orderBy: { createdAt: 'asc' },
  });

  if (admins.length === 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        role: UserRole.ADMIN,
        fullName: adminName,
        isActive: true,
      },
    });
  } else if (admins.length > 1) {
    const keepId = admins[0].id;
    await prisma.user.deleteMany({
      where: { role: UserRole.ADMIN, id: { not: keepId } },
    });
  }

  const finalAdmin = await prisma.user.findFirst({ where: { role: UserRole.ADMIN } });
  const finalGames = await prisma.game.findMany({ orderBy: { sortOrder: 'asc' } });

  console.log('Đã dọn sạch toàn bộ dữ liệu & bài giảng thành công:', {
    adminEmail: finalAdmin?.email,
    coreGames: finalGames.map((g) => `${g.key} (${g.name})`),
    classes: await prisma.classroom.count(),
    nonAdminUsers: await prisma.user.count({ where: { role: { not: UserRole.ADMIN } } }),
    questionPacks: await prisma.questionPack.count(),
    questions: await prisma.question.count(),
    assignments: await prisma.gameAssignment.count(),
    playSessions: await prisma.playSession.count(),
  });
}

main()
  .catch((err) => {
    console.error('Reset clean thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
