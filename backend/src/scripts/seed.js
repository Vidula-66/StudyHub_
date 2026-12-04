import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { ActivityEvent } from '../models/ActivityEvent.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { Membership } from '../models/Membership.js';
import { ModerationReport } from '../models/ModerationReport.js';
import { PointEvent } from '../models/PointEvent.js';
import { Resource } from '../models/Resource.js';
import { StudyGroup } from '../models/StudyGroup.js';
import { StudyTarget } from '../models/StudyTarget.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { formatDisplayDate, getLocalIsoDate } from '../utils/date.js';

async function upsertUser({ name, email, password, academicContext, role = 'student', status = 'active' }) {
  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      academicContext,
      role,
      status,
      onboardingCompleted: true,
      theme: 'light',
    });
  }
  return user;
}

async function upsertGroup({ courseCode, name, description, inviteCode, ownerId, coverImage }) {
  let group = await StudyGroup.findOne({ inviteCode: inviteCode.toUpperCase() });
  if (!group) {
    group = await StudyGroup.create({
      courseCode,
      name,
      description,
      isPrivate: true,
      inviteCode: inviteCode.toUpperCase(),
      inviteRevoked: false,
      ownerId,
      status: 'active',
      coverImage,
    });
  }
  return group;
}

async function ensureMembership(groupId, userId, role) {
  await Membership.findOneAndUpdate(
    { groupId, userId },
    { $setOnInsert: { groupId, userId, role } },
    { upsert: true, new: true }
  );
}

async function seed() {
  await connectDatabase();

  const [aarav, priya, rohan, opsAdmin] = await Promise.all([
    upsertUser({
      name: 'Aarav Sharma',
      email: 'aarav.sharma@campus.edu.in',
      password: 'password123',
      academicContext: 'B.Tech Computer Science · Semester 5',
    }),
    upsertUser({
      name: 'Priya Nair',
      email: 'priya.nair@campus.edu.in',
      password: 'password123',
      academicContext: 'B.Tech Computer Science · Semester 5',
    }),
    upsertUser({
      name: 'Rohan Verma',
      email: 'rohan.verma@campus.edu.in',
      password: 'password123',
      academicContext: 'B.Tech Computer Science · Semester 5',
    }),
    upsertUser({
      name: 'Pilot Operations',
      email: 'ops@studyhub.edu.in',
      password: 'adminpassword',
      academicContext: 'Campus Pilot Administrator',
      role: 'admin',
    }),
  ]);

  const dsaGroup = await upsertGroup({
    courseCode: 'CS-301',
    name: 'CS301 Data Structures',
    description: 'Weekly problem-set reviews, AVL & Red-Black tree notes, and midsem lab coordination.',
    inviteCode: 'CS301-AVL9',
    ownerId: aarav._id,
    coverImage: '/images/group-cover-dsa.svg',
  });

  const dbmsGroup = await upsertGroup({
    courseCode: 'CS-304',
    name: 'DBMS Lab Group 4',
    description: 'ER-diagram drafts, BCNF normalization sheets, and SQL query practice.',
    inviteCode: 'CS304-DBM4',
    ownerId: priya._id,
    coverImage: '/images/group-cover-dbms.jpg',
  });

  await Promise.all([
    ensureMembership(dsaGroup._id, aarav._id, 'owner'),
    ensureMembership(dsaGroup._id, priya._id, 'member'),
    ensureMembership(dsaGroup._id, rohan._id, 'member'),
    ensureMembership(dbmsGroup._id, priya._id, 'owner'),
    ensureMembership(dbmsGroup._id, aarav._id, 'member'),
  ]);

  const todayIso = getLocalIsoDate(0);
  const yesterdayIso = getLocalIsoDate(-1);

  if ((await Task.countDocuments({ groupId: dsaGroup._id })) === 0) {
    const completedTask = await Task.create({
      groupId: dsaGroup._id,
      title: 'Annotate AVL tree double-rotation examples',
      description: 'Add LR and RL step diagrams for Thursday revision.',
      assigneeId: aarav._id,
      creatorId: aarav._id,
      dueDate: formatDisplayDate(),
      status: 'completed',
      completedAt: formatDisplayDate(),
    });

    await Task.create({
      groupId: dsaGroup._id,
      title: 'Solve Graph BFS/DFS tutorial sheet 4',
      description: 'Compare adjacency list vs matrix complexity.',
      assigneeId: priya._id,
      creatorId: aarav._id,
      dueDate: '10 Dec 2026',
      status: 'in_progress',
    });

    await PointEvent.findOneAndUpdate(
      { userId: aarav._id, sourceId: `task:${completedTask._id}` },
      {
        $setOnInsert: {
          userId: aarav._id,
          sourceId: `task:${completedTask._id}`,
          kind: 'group_task',
          title: completedTask.title,
          points: 30,
          isoDate: todayIso,
          earnedAt: formatDisplayDate(),
        },
      },
      { upsert: true }
    );
  }

  if ((await Resource.countDocuments({ groupId: dsaGroup._id })) === 0) {
    await Resource.create({
      groupId: dsaGroup._id,
      title: 'MIT OCW 6.006 Balanced Search Trees Notes',
      type: 'link',
      urlOrRef: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
      fileSizeLabel: 'External link',
      creatorId: priya._id,
      pinned: true,
    });
  }

  if ((await ActivityEvent.countDocuments({ groupId: dsaGroup._id })) === 0) {
    await ActivityEvent.create([
      {
        groupId: dsaGroup._id,
        actorId: aarav._id,
        actorName: aarav.name,
        actionType: 'member_joined',
        summary: 'created study group',
        targetName: dsaGroup.name,
      },
      {
        groupId: dsaGroup._id,
        actorId: priya._id,
        actorName: priya.name,
        actionType: 'resource_shared',
        summary: 'shared',
        targetName: 'MIT OCW 6.006 Balanced Search Trees Notes',
      },
    ]);
  }

  if ((await StudyTarget.countDocuments({ userId: aarav._id })) === 0) {
    const doneTarget = await StudyTarget.create({
      userId: aarav._id,
      subject: 'CS-301 Data Structures',
      title: 'Revise Red-Black tree insertion invariants',
      plannedMinutes: 45,
      targetDate: yesterdayIso,
      completed: true,
      completedAt: yesterdayIso,
    });

    await StudyTarget.create({
      userId: aarav._id,
      subject: 'CS-304 DBMS',
      title: 'Practice BCNF decomposition problems',
      plannedMinutes: 60,
      targetDate: todayIso,
      completed: false,
    });

    await PointEvent.findOneAndUpdate(
      { userId: aarav._id, sourceId: `target:${doneTarget._id}` },
      {
        $setOnInsert: {
          userId: aarav._id,
          sourceId: `target:${doneTarget._id}`,
          kind: 'study_target',
          title: doneTarget.title,
          points: 20,
          isoDate: yesterdayIso,
          earnedAt: formatDisplayDate(),
        },
      },
      { upsert: true }
    );
  }

  await ModerationReport.findOneAndUpdate(
    { code: 'RPT-104' },
    {
      $setOnInsert: {
        code: 'RPT-104',
        reporterId: rohan._id,
        reporterName: rohan.name,
        groupId: dbmsGroup._id,
        title: 'Broken external SQL cheatsheet mirror link',
        category: 'broken_link',
        status: 'open',
      },
    },
    { upsert: true }
  );

  if ((await AuditEvent.countDocuments()) === 0) {
    await AuditEvent.create({
      actorId: opsAdmin._id,
      actorLabel: `Admin (${opsAdmin.email})`,
      action: 'Seeded pilot moderation baseline',
      target: 'SYSTEM',
      reason: 'Initial campus pilot setup',
    });
  }

  logger.info('Database seed completed', {
    users: 4,
    groups: 2,
  });
}

seed()
  .catch((err) => {
    logger.error('Database seed failed', { errorName: err?.name, errorMessage: err?.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
