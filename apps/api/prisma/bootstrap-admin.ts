import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CORE_GAMES, REDUNDANT_GAME_KEYS } from './core-games';

const prisma = new PrismaClient();

/**
 * Tạo tài khoản ADMIN đầu tiên và khởi tạo đúng 3 khung trò chơi cốt lõi một cách idempotent.
 * Cho phép hệ thống hoạt động sạch hoàn toàn mà không cần nạp dữ liệu demo hay bài giảng mẫu.
 */
async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Quản trị viên Hệ thống';

  if (!email || !password || password.length < 8) {
    throw new Error(
      'Thiếu BOOTSTRAP_ADMIN_EMAIL hoặc BOOTSTRAP_ADMIN_PASSWORD (tối thiểu 8 ký tự).',
    );
  }

  // Luôn dọn các trò chơi dư thừa cũ và đảm bảo đủ 3 khung trò chơi cốt lõi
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

  const existingAdmin = await prisma.user.findFirst({
    where: { role: UserRole.ADMIN },
  });

  if (existingAdmin) {
    console.log(
      `Admin đã tồn tại (${existingAdmin.email}) và đã đồng bộ 3 khung trò chơi cốt lõi.`,
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: UserRole.ADMIN,
      fullName,
      isActive: true,
    },
  });

  console.log(
    `Đã tạo tài khoản ADMIN đầu tiên: ${admin.email} (${admin.id}) cùng 3 khung trò chơi cốt lõi.`,
  );
}

main()
  .catch((err) => {
    console.error('Bootstrap admin thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
