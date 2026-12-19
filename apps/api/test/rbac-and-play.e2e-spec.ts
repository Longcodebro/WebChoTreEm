import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ChildPinType, ProgressionType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('WebChoTreEm API — RBAC Matrix, Child Mode Lock & Research Telemetry (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminToken = '';
  let teacher1Token = '';
  let teacher2Token = '';
  let parentToken = '';
  let childToken = '';

  let teacher1Id = '';
  let parentId = '';
  let class1Id = '';
  let class1JoinCode = '';
  let childId = '';
  let childStudentCode = '';
  let assignmentId = '';
  let question1Id = '';
  let game1Id = '';
  let sharedPackId = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    // Chặn tuyệt đối việc xóa nhầm DB phát triển/production khi chạy E2E (chỉ cho phép trên DB test hoặc khi bật cờ ALLOW_E2E_DB_RESET=true)
    const dbUrl = process.env.DATABASE_URL ?? '';
    const isSafeTestDb =
      dbUrl.toLowerCase().includes('test') ||
      dbUrl.includes(':5433/') ||
      process.env.ALLOW_E2E_DB_RESET === 'true';
    if (!isSafeTestDb) {
      throw new Error(
        'Bị chặn để bảo vệ dữ liệu: Hãy chạy E2E trên DB test (docker-compose.test.yml cổng 5433) hoặc đặt ALLOW_E2E_DB_RESET=true.',
      );
    }

    // Dọn dữ liệu bảng theo thứ tự khóa ngoại để test hoàn toàn cô lập
    await prisma.questionAttempt.deleteMany();
    await prisma.playSession.deleteMany();
    await prisma.gameAssignment.deleteMany();
    await prisma.question.deleteMany();
    await prisma.questionPack.deleteMany();
    await prisma.game.deleteMany();
    await prisma.parentChildLink.deleteMany();
    await prisma.childProfile.deleteMany();
    await prisma.classroom.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.user.deleteMany();

    // Tạo Admin gốc + 1 Game + 1 QuestionPack mẫu (2 câu)
    const adminPasswordHash = await bcrypt.hash('AdminTest123!', 10);
    const admin = await prisma.user.create({
      data: {
        email: 'admin@test.vn',
        passwordHash: adminPasswordHash,
        role: UserRole.ADMIN,
        fullName: 'Admin Test',
      },
    });

    const game = await prisma.game.create({
      data: {
        key: 'safe_garden',
        name: 'Vườn an toàn',
        subtitle: 'Giữ mình an toàn',
        iconKey: 'shield',
        progressionType: ProgressionType.LINEAR,
        isComingSoon: false,
        sortOrder: 1,
      },
    });

    const pack = await prisma.questionPack.create({
      data: {
        packKey: 'test_pack_1',
        title: 'Bộ test an toàn',
        topic: 'Bảo vệ',
        createdById: admin.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              promptText: 'Gặp người lạ có đi theo không?',
              optionsJson: [
                { key: 'A', text: 'Có' },
                { key: 'B', text: 'Không' },
                { key: 'C', text: 'Đi nếu có quà' },
              ],
              correctKey: 'B',
            },
            {
              orderIndex: 2,
              promptText: 'Ai chăm sóc con?',
              optionsJson: [
                { key: 'A', text: 'Bố mẹ, thầy cô' },
                { key: 'B', text: 'Người lạ' },
                { key: 'C', text: 'Không ai' },
              ],
              correctKey: 'A',
            },
          ],
        },
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    game1Id = game.id;
    sharedPackId = pack.id;
    question1Id = pack.questions[0].id;

    // Admin đăng nhập
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@test.vn', password: 'AdminTest123!' })
      .expect(200);
    adminToken = loginRes.body.accessToken;

    // Admin tạo 2 giáo viên, 1 phụ huynh, 1 lớp, 1 bé (có PIN + liên kết phụ huynh)
    const t1Res = await request(app.getHttpServer())
      .post('/admin/users/adult')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'gv1@test.vn',
        password: 'Password123!',
        fullName: 'Cô Lan',
        role: UserRole.TEACHER,
        exitPin: '2468',
      })
      .expect(201);
    teacher1Id = t1Res.body.id;

    await request(app.getHttpServer())
      .post('/admin/users/adult')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'gv2@test.vn',
        password: 'Password123!',
        fullName: 'Cô Mai',
        role: UserRole.TEACHER,
      })
      .expect(201);

    const pRes = await request(app.getHttpServer())
      .post('/admin/users/adult')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'ph1@test.vn',
        password: 'Password123!',
        fullName: 'Chị Hoa',
        role: UserRole.PARENT,
        exitPin: '1357',
      })
      .expect(201);
    parentId = pRes.body.id;

    const clsRes = await request(app.getHttpServer())
      .post('/admin/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lớp Lá 1', teacherId: teacher1Id })
      .expect(201);
    class1Id = clsRes.body.id;
    class1JoinCode = clsRes.body.joinCode;

    const childRes = await request(app.getHttpServer())
      .post('/admin/users/child')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Nguyễn Minh An',
        displayName: 'Bé An',
        avatarKey: 'rabbit',
        pinType: ChildPinType.PIN_4,
        pin: '1122',
        classId: class1Id,
        parentIds: [parentId],
      })
      .expect(201);
    childId = childRes.body.id;
    childStudentCode = childRes.body.childProfile.studentCode;

    // Đăng nhập GV1, GV2, PH1
    teacher1Token = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'gv1@test.vn', password: 'Password123!' })
        .expect(200)
    ).body.accessToken;

    teacher2Token = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'gv2@test.vn', password: 'Password123!' })
        .expect(200)
    ).body.accessToken;

    parentToken = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'ph1@test.vn', password: 'Password123!' })
        .expect(200)
    ).body.accessToken;

    // GV1 giao trò chơi cho Lớp Lá 1
    const assignRes = await request(app.getHttpServer())
      .post('/games/assignments')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ gameId: game.id, packId: pack.id, classId: class1Id })
      .expect(201);
    assignmentId = assignRes.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health trả 200 OK và không có endpoint tự đăng ký công khai', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'hacker@test.vn', password: 'Password123!' })
      .expect(404);
  });

  it('Ma trận phân quyền 4 vai trò: chặn tuyệt đối leo thang quyền', async () => {
    // Teacher, Parent không được tạo user trên /admin/*
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(403);

    // GV2 không được giao bài hoặc xuất CSV của Lớp Lá 1 (thuộc GV1)
    await request(app.getHttpServer())
      .get(`/analytics/journey?classId=${class1Id}`)
      .set('Authorization', `Bearer ${teacher2Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/analytics/export.csv?classId=${class1Id}`)
      .set('Authorization', `Bearer ${teacher2Token}`)
      .expect(403);

    // Phụ huynh không được tạo bộ câu hỏi, upload presigned hoặc xuất CSV nghiên cứu
    await request(app.getHttpServer())
      .get('/analytics/export.csv')
      .set('Authorization', `Bearer ${parentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/storage/presign-upload')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        mediaType: 'image',
        contentType: 'image/png',
        fileSizeBytes: 1024,
        fileName: 'a.png',
      })
      .expect(403);

    // ADR-014: ADMIN chỉ quản lý Tài khoản/Lớp và Danh mục Trò chơi — bị chặn 403 trên bài học, câu hỏi, giao bài và thống kê lớp
    await request(app.getHttpServer())
      .get('/questions/packs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/games/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/analytics/export.csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/auth/child-mode/enter')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ childId })
      .expect(403);

    // ADR-015: GIÁO VIÊN cũng không chuyển sang Góc của bé (chỉ Phụ huynh ở nhà dùng)
    await request(app.getHttpServer())
      .post('/auth/child-mode/enter')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ childId })
      .expect(403);

    // ADMIN quản lý được danh mục trò chơi (POST/PATCH /games), còn GIÁO VIÊN bị chặn 403
    const newGameRes = await request(app.getHttpServer())
      .post('/games')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        key: 'music_garden',
        name: 'Vườn âm nhạc',
        subtitle: 'Khám phá giai điệu vui tươi',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/games/${newGameRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isComingSoon: true })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/games/${game1Id}`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ name: 'Không được phép' })
      .expect(403);

    // GIÁO VIÊN nhân bản bộ đề mẫu chung thành bản riêng của lớp và chỉnh sửa được
    const clonedRes = await request(app.getHttpServer())
      .post(`/questions/packs/${sharedPackId}/clone`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ title: 'Vườn an toàn — Bản riêng Lớp Lá 1' })
      .expect(201);
    expect(clonedRes.body.canEdit).toBe(true);
    expect(clonedRes.body._count.questions).toBe(2);
  });

  it('Tra cứu mã lớp chỉ trả biệt danh (không lộ họ tên đầy đủ) và đăng nhập bé bằng PIN', async () => {
    const lookupRes = await request(app.getHttpServer())
      .post('/auth/child/lookup-class')
      .send({ joinCode: class1JoinCode })
      .expect(200);

    expect(lookupRes.body.children).toHaveLength(1);
    expect(lookupRes.body.children[0].displayName).toBe('Bé An');
    expect(lookupRes.body.children[0].fullName).toBeUndefined();
    expect(lookupRes.body.children[0].studentCode).toBeUndefined();

    // Sai PIN bị chặn
    await request(app.getHttpServer())
      .post('/auth/child/login')
      .send({ joinCode: class1JoinCode, childId, pin: '9999' })
      .expect(401);

    // Đúng PIN nhận JWT CHILD
    const childLogin = await request(app.getHttpServer())
      .post('/auth/child/login')
      .send({ joinCode: class1JoinCode, childId, pin: '1122' })
      .expect(200);
    childToken = childLogin.body.accessToken;

    // Trẻ bị chặn truy cập /admin và /analytics/journey
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(403);
  });

  it('Luồng chơi của trẻ: cho chọn lại khi sai, chống ghi đúp (idempotent), resume phiên & xuất CSV ẩn danh', async () => {
    const hub = await request(app.getHttpServer())
      .get('/games/my-play-hub')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    expect(hub.body.gardens[0].assignmentId).toBe(assignmentId);

    const startRes = await request(app.getHttpServer())
      .post('/play/sessions/start')
      .set('Authorization', `Bearer ${childToken}`)
      .send({ assignmentId, deviceType: 'TABLET' })
      .expect(201);

    const sessionId = startRes.body.session.id;
    // Không lộ đáp án đúng xuống client
    expect(startRes.body.questions[0].correctKey).toBeUndefined();

    // Lần 1 chọn SAI (A)
    const attempt1Id = crypto.randomUUID();
    const wrongRes = await request(app.getHttpServer())
      .post(`/play/sessions/${sessionId}/attempts`)
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        clientAttemptId: attempt1Id,
        questionId: question1Id,
        selectedKey: 'A',
        responseTimeMs: 4200,
      })
      .expect(201);
    expect(wrongRes.body.isCorrect).toBe(false);
    expect(wrongRes.body.attemptNumber).toBe(1);

    // Gửi trùng clientAttemptId (mô phỏng double-tap / sync lại) -> idempotentReplay = true
    const dupRes = await request(app.getHttpServer())
      .post(`/play/sessions/${sessionId}/attempts`)
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        clientAttemptId: attempt1Id,
        questionId: question1Id,
        selectedKey: 'A',
        responseTimeMs: 4200,
      })
      .expect(201);
    expect(dupRes.body.idempotentReplay).toBe(true);

    // Lần 2 chọn ĐÚNG (B)
    const rightRes = await request(app.getHttpServer())
      .post(`/play/sessions/${sessionId}/attempts`)
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        clientAttemptId: crypto.randomUUID(),
        questionId: question1Id,
        selectedKey: 'B',
        responseTimeMs: 2500,
      })
      .expect(201);
    expect(rightRes.body.isCorrect).toBe(true);
    expect(rightRes.body.attemptNumber).toBe(2);
    expect(rightRes.body.answeredCount).toBe(1);

    // Tải lại trang -> resume đúng phiên cũ và nhớ câu 1 đã xong
    const resumeRes = await request(app.getHttpServer())
      .post('/play/sessions/start')
      .set('Authorization', `Bearer ${childToken}`)
      .send({ assignmentId })
      .expect(201);
    expect(resumeRes.body.session.id).toBe(sessionId);
    expect(resumeRes.body.session.answeredQuestionIds).toContain(question1Id);

    // Xuất CSV ẩn danh (anonymize=true) -> có studentCode, KHÔNG lộ "Nguyễn Minh An"
    const anonCsv = await request(app.getHttpServer())
      .get('/analytics/export.csv?anonymize=true')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
    expect(anonCsv.text).toContain(childStudentCode);
    expect(anonCsv.text).not.toContain('Nguyễn Minh An');

    // Xuất CSV đầy đủ cho giáo viên (anonymize=false) -> có tên thật
    const namedCsv = await request(app.getHttpServer())
      .get('/analytics/export.csv?anonymize=false')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
    expect(namedCsv.text).toContain('Nguyễn Minh An');

    // ADR-015: Thống kê thành tích & Bảng xếp hạng khen thưởng của Giáo viên
    const teacherJourney = await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
    expect(teacherJourney.body.leaderboard).toHaveLength(1);
    expect(teacherJourney.body.leaderboard[0].childId).toBe(childId);
    expect(teacherJourney.body.leaderboard[0].rank).toBe(1);
    expect(teacherJourney.body.leaderboard[0].totalScore).toBe(5);
    expect(teacherJourney.body.leaderboard[0].rewardBadge).toBe('GOLD');
  });

  it('Giáo viên nhân bản trò chơi, đổi tên, hẹn giờ thi đấu, ẩn/lưu trữ và xóa bản sao', async () => {
    // Nhân bản trò chơi gốc sang bản thi đấu mới kèm bộ câu hỏi riêng
    const dupRes = await request(app.getHttpServer())
      .post(`/games/assignments/${assignmentId}/duplicate`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({
        customTitle: 'Thi đấu An toàn — Tuần 2',
        timeLimitSeconds: 180,
      })
      .expect(201);
    const clonedId = dupRes.body.id;
    expect(dupRes.body.displayTitle).toBe('Thi đấu An toàn — Tuần 2');
    expect(dupRes.body.timeLimitSeconds).toBe(180);
    expect(dupRes.body.pack.canEdit).toBe(true);

    // Màn hình của bé hiển thị cả 2 trò chơi đang mở (chưa tính các khu vườn Sắp mở)
    const hubTwo = await request(app.getHttpServer())
      .get('/games/my-play-hub')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    const activePlayableTwo = hubTwo.body.gardens.filter(
      (g: { isComingSoon: boolean }) => !g.isComingSoon,
    );
    expect(activePlayableTwo).toHaveLength(2);

    // Ẩn bản sao -> biến mất khỏi màn hình bé
    await request(app.getHttpServer())
      .patch(`/games/assignments/${clonedId}`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ status: 'HIDDEN' })
      .expect(200);

    const hubAfterHide = await request(app.getHttpServer())
      .get('/games/my-play-hub')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    const activePlayableAfterHide = hubAfterHide.body.gardens.filter(
      (g: { isComingSoon: boolean }) => !g.isComingSoon,
    );
    expect(activePlayableAfterHide).toHaveLength(1);

    // Chuyển sang lưu trữ rồi xóa vĩnh viễn bản sao
    await request(app.getHttpServer())
      .patch(`/games/assignments/${clonedId}`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ status: 'ARCHIVED' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/games/assignments/${clonedId}`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
  });

  it('Khóa Góc của bé phía server: refresh vẫn khóa, chỉ mở khi nhập đúng PIN người lớn', async () => {
    const enterRes = await request(app.getHttpServer())
      .post('/auth/child-mode/enter')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ childId })
      .expect(200);

    const lockedAccess = enterRes.body.accessToken;
    const lockedRefresh = enterRes.body.refreshToken;
    expect(enterRes.body.user.isChildModeLocked).toBe(true);

    // Đang ở Góc của bé -> bị chặn vào Nhật Ký Hành Trình của người lớn
    await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${lockedAccess}`)
      .expect(403);

    // Refresh token vẫn giữ trạng thái khóa (trẻ tải lại trang không thoát được)
    const refreshed = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: lockedRefresh })
      .expect(200);
    expect(refreshed.body.user.isChildModeLocked).toBe(true);

    await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
      .expect(403);

    // Nhập sai PIN thoát -> 401
    await request(app.getHttpServer())
      .post('/auth/child-mode/exit')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
      .send({ exitPin: '0000' })
      .expect(401);

    // Nhập đúng PIN thoát (1357) -> mở khóa thành công và vào lại Nhật Ký Hành Trình
    const exitRes = await request(app.getHttpServer())
      .post('/auth/child-mode/exit')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
      .send({ exitPin: '1357' })
      .expect(200);
    expect(exitRes.body.user.isChildModeLocked).toBe(false);

    const journey = await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${exitRes.body.accessToken}`)
      .expect(200);
    expect(journey.body.summary.childrenCount).toBe(1);
  });
});
