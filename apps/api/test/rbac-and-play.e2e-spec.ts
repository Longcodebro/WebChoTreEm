import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ProgressionType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('WebChoTreEm API — 3-Role RBAC Matrix (ADMIN / TEACHER / CHILD) & Research Telemetry (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminToken = '';
  let teacher1Token = '';
  let teacher2Token = '';
  let childToken = '';

  let teacher1Id = '';
  let class1Id = '';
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

    await prisma.questionAttempt.deleteMany();
    await prisma.playSession.deleteMany();
    await prisma.gameAssignment.deleteMany();
    await prisma.question.deleteMany();
    await prisma.questionPack.deleteMany();
    await prisma.game.deleteMany();
    await prisma.childProfile.deleteMany();
    await prisma.classroom.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.user.deleteMany();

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

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@test.vn', password: 'AdminTest123!' })
      .expect(200);
    adminToken = loginRes.body.accessToken;

    const t1Res = await request(app.getHttpServer())
      .post('/admin/users/adult')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'gv1@test.vn',
        password: 'Password123!',
        fullName: 'Cô Lan',
        role: UserRole.TEACHER,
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

    const clsRes = await request(app.getHttpServer())
      .post('/admin/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lớp Lá 1', teacherId: teacher1Id })
      .expect(201);
    class1Id = clsRes.body.id;

    const childRes = await request(app.getHttpServer())
      .post('/admin/users/child')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'bean@test.vn',
        password: 'ChildPass123!',
        fullName: 'Nguyễn Minh An',
        displayName: 'Bé An',
        avatarKey: 'rabbit',
        classId: class1Id,
      })
      .expect(201);
    childId = childRes.body.id;
    childStudentCode = childRes.body.childProfile.studentCode;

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

    childToken = (
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'bean@test.vn', password: 'ChildPass123!' })
        .expect(200)
    ).body.accessToken;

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

  it('Ma trận phân quyền 3 vai trò (ADMIN, TEACHER, CHILD dùng chung Phụ huynh): chặn tuyệt đối leo thang quyền', async () => {
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/analytics/journey?classId=${class1Id}`)
      .set('Authorization', `Bearer ${teacher2Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/analytics/export.csv?classId=${class1Id}`)
      .set('Authorization', `Bearer ${teacher2Token}`)
      .expect(403);

    // Tài khoản CHILD (bé + phụ huynh dùng chung) xem được Nhật kí hành trình của riêng mình nhưng bị chặn upload/xuất CSV lớp
    const childJourneyBefore = await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    expect(childJourneyBefore.body.children).toHaveLength(1);
    expect(childJourneyBefore.body.gardens).toHaveLength(1);

    await request(app.getHttpServer())
      .get('/analytics/export.csv')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/storage/presign-upload')
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        mediaType: 'image',
        contentType: 'image/png',
        fileSizeBytes: 1024,
        fileName: 'a.png',
      })
      .expect(403);

    // ADMIN chỉ quản lý Tài khoản/Lớp và Danh mục Trò chơi — bị chặn 403 trên bài học, câu hỏi, giao bài và thống kê lớp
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

    const clonedRes = await request(app.getHttpServer())
      .post(`/questions/packs/${sharedPackId}/clone`)
      .set('Authorization', `Bearer ${teacher1Token}`)
      .send({ title: 'Vườn an toàn — Bản riêng Lớp Lá 1' })
      .expect(201);
    expect(clonedRes.body.canEdit).toBe(true);
    expect(clonedRes.body._count.questions).toBe(2);
  });

  it('Luồng chơi của trẻ & Nhật kí hành trình: cho chọn lại khi sai, chống ghi đúp, resume phiên & cập nhật tiến độ', async () => {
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
    expect(startRes.body.questions[0].correctKey).toBeUndefined();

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

    const resumeRes = await request(app.getHttpServer())
      .post('/play/sessions/start')
      .set('Authorization', `Bearer ${childToken}`)
      .send({ assignmentId })
      .expect(201);
    expect(resumeRes.body.session.id).toBe(sessionId);
    expect(resumeRes.body.session.answeredQuestionIds).toContain(question1Id);

    // Nhật kí hành trình của tài khoản CHILD phản ánh chính xác tiến độ 1/2 câu
    const childJourneyAfter = await request(app.getHttpServer())
      .get('/analytics/journey')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    expect(childJourneyAfter.body.gardens[0].completedQuestions).toBe(1);
    expect(childJourneyAfter.body.gardens[0].totalQuestions).toBe(2);

    // Tài khoản CHILD lưu Cài đặt (cỡ chữ, giọng đọc Nam/Nữ, tốc độ, âm lượng, biệt danh) vào DB thành công
    const savedPrefs = await request(app.getHttpServer())
      .patch('/auth/child-settings')
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        displayName: 'Bé An Lớn',
        avatarKey: 'cat',
        settings: {
          fontSizeScale: 'large',
          voiceGender: 'male',
          speechRate: 'slow',
          voiceVolume: 0.85,
          sfxEnabled: false,
          autoReadPrompt: true,
          hoverReadOptions: true,
        },
      })
      .expect(200);
    expect(savedPrefs.body.displayName).toBe('Bé An Lớn');
    expect(savedPrefs.body.settingsJson.voiceGender).toBe('male');
    expect(savedPrefs.body.settingsJson.fontSizeScale).toBe('large');

    const meAfterSettings = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    expect(meAfterSettings.body.childProfile.settingsJson.voiceGender).toBe('male');

    // Chơi lại từ đầu (forceRestart: true) tạo phiên mới trống câu hỏi nhưng vẫn giữ lịch sử phiên cũ
    const restartRes = await request(app.getHttpServer())
      .post('/play/sessions/start')
      .set('Authorization', `Bearer ${childToken}`)
      .send({ assignmentId, forceRestart: true })
      .expect(201);
    expect(restartRes.body.session.id).not.toBe(sessionId);
    expect(restartRes.body.session.answeredQuestionIds).toEqual([]);

    const anonCsv = await request(app.getHttpServer())
      .get('/analytics/export.csv?anonymize=true')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
    expect(anonCsv.text).toContain(childStudentCode);
    expect(anonCsv.text).not.toContain('Nguyễn Minh An');

    const namedCsv = await request(app.getHttpServer())
      .get('/analytics/export.csv?anonymize=false')
      .set('Authorization', `Bearer ${teacher1Token}`)
      .expect(200);
    expect(namedCsv.text).toContain('Nguyễn Minh An');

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

    const hubTwo = await request(app.getHttpServer())
      .get('/games/my-play-hub')
      .set('Authorization', `Bearer ${childToken}`)
      .expect(200);
    const activePlayableTwo = hubTwo.body.gardens.filter(
      (g: { isComingSoon: boolean }) => !g.isComingSoon,
    );
    expect(activePlayableTwo).toHaveLength(2);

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
});
