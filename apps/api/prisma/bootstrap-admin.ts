import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Tạo tài khoản ADMIN đầu tiên một cách idempotent cho Production/Staging.
 * Tránh phụ thuộc seed demo vì hệ thống không mở trang tự đăng ký công khai.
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

  const existingAdmin = await prisma.user.findFirst({
    where: { role: UserRole.ADMIN },
  });

  if (existingAdmin) {
    console.log(`Admin đã tồn tại (${existingAdmin.email}), bỏ qua bootstrap.`);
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

  console.log(`Đã tạo tài khoản ADMIN đầu tiên: ${admin.email} (${admin.id})`);
}

main()
  .catch((err) => {
    console.error('Bootstrap admin thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
