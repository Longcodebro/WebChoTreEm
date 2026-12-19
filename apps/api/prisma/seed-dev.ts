import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/**
 * Nạp dữ liệu mẫu 3 vai trò (ADMIN, TEACHER, CHILD dùng chung với Phụ huynh) phục vụ phát triển cục bộ.
 * Chặn chạy trên môi trường production để bảo đảm an toàn dữ liệu thật.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Không được chạy seed:dev trên môi trường production!');
  }

  const hash = (plain: string) => bcrypt.hash(plain, 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@vuonquyencuabe.vn' },
    update: {},
    create: {
      email: 'admin@vuonquyencuabe.vn',
      passwordHash: await hash('Admin123!'),
      role: UserRole.ADMIN,
      fullName: 'Admin Trường Mầm Non',
    },
  });

  const teacher = await prisma.user.upsert({
    where: { email: 'giaovien@vuonquyencuabe.vn' },
    update: {},
    create: {
      email: 'giaovien@vuonquyencuabe.vn',
      passwordHash: await hash('Teacher123!'),
      role: UserRole.TEACHER,
      fullName: 'Cô Minh Anh',
    },
  });

  const classroom = await prisma.classroom.upsert({
    where: { joinCode: 'LA8K2M' },
    update: { teacherId: teacher.id },
    create: {
      name: 'Lớp Lá 1',
      joinCode: 'LA8K2M',
      teacherId: teacher.id,
    },
  });

  let childProfile = await prisma.childProfile.findUnique({
    where: { studentCode: 'HS-001' },
    include: { user: true },
  });

  if (!childProfile) {
    const childUser = await prisma.user.create({
      data: {
        email: 'bena@vuonquyencuabe.vn',
        passwordHash: await hash('Child123!'),
        role: UserRole.CHILD,
        fullName: 'Nguyễn Ngọc Na',
        childProfile: {
          create: {
            studentCode: 'HS-001',
            displayName: 'Bé Na',
            avatarKey: 'rabbit',
            ageGroup: '4-8',
            classId: classroom.id,
          },
        },
      },
      include: { childProfile: true },
    });
    childProfile = await prisma.childProfile.findUnique({
      where: { userId: childUser.id },
      include: { user: true },
    });
  } else {
    childProfile = await prisma.childProfile.update({
      where: { userId: childProfile.userId },
      data: {
        displayName: 'Bé Na',
        classId: classroom.id,
      },
      include: { user: true },
    });
  }

  // Gán sẵn 3 trò chơi chuẩn cho Lớp Lá 1 nếu bộ câu hỏi đã được nạp
  const gameToPack: Array<[string, string]> = [
    ['safe_garden', 'pack_safe_garden_v1'],
    ['egg_picker', 'pack_egg_picker_v1'],
    ['care_garden', 'pack_care_garden_v1'],
  ];

  for (const [gameKey, packKey] of gameToPack) {
    const game = await prisma.game.findUnique({ where: { key: gameKey } });
    const pack = await prisma.questionPack.findUnique({ where: { packKey } });
    if (!game || !pack) continue;

    const existing = await prisma.gameAssignment.findFirst({
      where: { gameId: game.id, packId: pack.id, classId: classroom.id },
    });
    if (!existing) {
      await prisma.gameAssignment.create({
        data: {
          gameId: game.id,
          packId: pack.id,
          classId: classroom.id,
          assignedById: teacher.id,
          isActive: true,
        },
      });
    }
  }

  console.log('Seed dev hoàn tất:', {
    admin: admin.email,
    teacher: teacher.email,
    child: childProfile?.user.email,
    className: classroom.name,
  });
}

main()
  .catch((err) => {
    console.error('Seed dev thất bại:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
