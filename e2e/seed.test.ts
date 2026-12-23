import { test } from 'vitest';
import { hashPassword } from 'better-auth/crypto';
import { prisma } from '@/server/db';
import { updateFeePlan } from '@/server/services/ledger';
import { calculateMonthlyFee } from '@/lib/money';
import { recordExpense } from '@/server/services/expense';
import { recordAudit } from '@/server/services/audit';
import { assertSeedDatabase } from './database-guard';

// The seed config checks this before loading the file; check again in case it is run another way.
assertSeedDatabase();

const PASSWORD = 'password123';

const PEOPLE = [
  ['Mostafa Gaber', 'mostafa.gaber@example.com', 'ADMIN'],
  ['Laila Gaber', 'laila.gaber@example.com', 'RESIDENT'],
  ['Mariam Adel', 'mariam.adel@example.com', 'TREASURER'],
  ['Ahmed Samir', 'ahmed.samir@example.com', 'STAFF'],
  ['Hassan Fathy', 'hassan.fathy.nt@example.com', 'STAFF'],
  ['Karim Mansour', 'karim.mansour@example.com', 'RESIDENT'],
  ['Nour El-Sayed', 'nour.elsayed@example.com', 'RESIDENT'],
  ['Yasmin Farouk', 'yasmin.farouk@example.com', 'RESIDENT'],
  ['Omar Khaled', 'omar.khaled@example.com', 'RESIDENT'],
  ['Salma Ibrahim', 'salma.ibrahim@example.com', 'RESIDENT'],
  ['Mahmoud Abdel Rahman', 'mahmoud.ar@example.com', 'RESIDENT'],
  ['Heba Mostafa', 'heba.mostafa@example.com', 'RESIDENT'],
  ['Tarek Nabil', 'tarek.nabil@example.com', 'RESIDENT'],
  ['Dina Hamdy', 'dina.hamdy@example.com', 'RESIDENT'],
  ['Sherif Lotfy', 'sherif.lotfy@example.com', 'RESIDENT'],
  ['Rania Youssef', 'rania.youssef@example.com', 'RESIDENT'],
] as const;

const UNITS = [
  [
    'A-101',
    'A',
    1,
    140,
    4,
    [
      ['Karim Mansour', 'OWNER', true],
      ['Nour El-Sayed', 'TENANT', false],
    ],
  ],
  ['A-102', 'A', 1, 120, 3, [['Yasmin Farouk', 'OWNER', true]]],
  ['A-201', 'A', 2, 140, 5, [['Omar Khaled', 'OWNER', true]]],
  ['A-202', 'A', 2, 120, 2, [['Salma Ibrahim', 'TENANT', true]]],
  [
    'A-301',
    'A',
    3,
    165,
    4,
    [
      ['Mostafa Gaber', 'OWNER', true],
      ['Laila Gaber', 'OWNER', false],
    ],
  ],
  ['A-302', 'A', 3, 120, 3, [['Mahmoud Abdel Rahman', 'OWNER', true]]],
  ['B-101', 'B', 1, 110, 3, [['Heba Mostafa', 'OWNER', true]]],
  ['B-102', 'B', 1, 95, 2, [['Tarek Nabil', 'OWNER', true]]],
  ['B-201', 'B', 2, 110, 4, [['Mariam Adel', 'OWNER', true]]],
  ['B-202', 'B', 2, 95, 3, [['Dina Hamdy', 'OWNER', true]]],
  ['B-301', 'B', 3, 130, 3, [['Sherif Lotfy', 'OWNER', true]]],
  ['B-302', 'B', 3, 95, 2, [['Rania Youssef', 'OWNER', true]]],
] as const;

const at = (iso: string) => new Date(iso);

test('seed Nile Tower', async () => {
  await prisma.$executeRaw`TRUNCATE TABLE "PushSubscription", "ChatLocation", "ChatMedia", "ChatMessageHidden", "ChatMessageStar", "ChatMessageReaction", "ChatMessage", "ConversationParticipant", "Conversation", "RateLimitBucket", "Notification", "AuditLog", "PaymentReminder", "Vote", "PollOption", "Poll", "Announcement", "Attachment", "CommentReaction", "MaintenanceComment", "MaintenanceRequest", "LedgerEntry", "Expense", "FeePlan", "UnitResident", "Unit", "Building", "Invitation", "Member", "Workspace", "Session", "Account", "Verification", "User" CASCADE`;

  const hash = await hashPassword(PASSWORD);
  const users = new Map<string, string>();
  for (const [name, email] of PEOPLE) {
    const user = await prisma.user.create({
      data: { name, email, emailVerified: true, createdAt: at('2026-03-03T10:00:00Z') },
    });
    await prisma.account.create({
      data: { accountId: user.id, providerId: 'credential', userId: user.id, password: hash },
    });
    users.set(name, user.id);
  }
  const id = (name: string) => users.get(name)!;
  const admin = id('Mostafa Gaber');
  const treasurer = id('Mariam Adel');

  const workspace = await prisma.workspace.create({
    data: {
      name: 'Nile Tower, Zamalek',
      address: '9 Lotus Garden Lane, Zamalek, Cairo',
      createdAt: at('2026-03-03T09:00:00Z'),
    },
  });
  const workspaceId = workspace.id;
  for (const [name, , role] of PEOPLE) {
    await prisma.member.create({
      data: { workspaceId, userId: id(name), role, createdAt: at('2026-03-05T10:00:00Z') },
    });
  }

  const buildingA = await prisma.building.create({
    data: { workspaceId, name: 'Building A', createdAt: at('2026-03-03T09:00:00Z') },
  });
  const buildingB = await prisma.building.create({
    data: { workspaceId, name: 'Building B', createdAt: at('2026-03-03T09:01:00Z') },
  });

  const units = new Map<string, string>();
  for (const [number, building, floor, areaSqm, occupants, residents] of UNITS) {
    const unit = await prisma.unit.create({
      data: {
        workspaceId,
        buildingId: building === 'A' ? buildingA.id : buildingB.id,
        number,
        floor,
        areaSqm,
        occupants,
      },
    });
    units.set(number, unit.id);
    for (const [name, type, isRepresentative] of residents) {
      await prisma.unitResident.create({
        data: {
          unitId: unit.id,
          userId: id(name),
          type,
          isRepresentative,
          startDate: at('2026-03-03T10:00:00Z'),
        },
      });
    }
  }
  const unit = (number: string) => units.get(number)!;

  // Ledger entries can only be inserted (a database trigger refuses updates), so each one is
  // written with its date in place rather than dated afterwards.
  const plan = await updateFeePlan(workspaceId, { method: 'BY_AREA', amountPiasters: 1250 });
  const allUnits = await prisma.unit.findMany({
    where: { workspaceId },
    select: { id: true, areaSqm: true },
  });
  for (const period of ['2026-08', '2026-09', '2026-10', '2026-11']) {
    const [year, month] = period.split('-').map(Number);
    await prisma.ledgerEntry.createMany({
      data: allUnits.map((row) => ({
        workspaceId,
        unitId: row.id,
        type: 'CHARGE' as const,
        amountPiasters: calculateMonthlyFee(plan, row),
        period,
        description: `Monthly fee ${period}`,
        createdById: period === '2026-11' ? admin : null,
        createdAt: new Date(Date.UTC(year, month - 1, 1, 4, 0)),
      })),
    });
  }

  const payments: [string, number, string, string][] = [
    ['A-102', 450_000, 'Payment · cash', '2026-10-30T15:00:00Z'],
    ['A-302', 450_000, 'Payment · InstaPay', '2026-10-28T15:00:00Z'],
    ['A-202', 475_000, 'Payment · cash', '2026-10-29T15:00:00Z'],
    ['B-201', 493_750, 'Payment · cash', '2026-10-30T16:00:00Z'],
    ['B-102', 356_250, 'Payment · cash', '2026-10-20T15:00:00Z'],
    ['B-301', 487_500, 'Payment · InstaPay', '2026-10-21T15:00:00Z'],
    ['A-301', 206_250, 'Payment · cash', '2026-10-31T17:30:00Z'],
    ['A-101', 175_000, 'Payment · cash', '2026-09-12T15:00:00Z'],
    ['A-201', 350_000, 'Payment · cash', '2026-10-07T15:00:00Z'],
  ];
  for (const [number, amountPiasters, description, createdAt] of payments) {
    await prisma.ledgerEntry.create({
      data: {
        workspaceId,
        unitId: unit(number),
        type: 'PAYMENT',
        amountPiasters: -amountPiasters,
        description,
        createdById: treasurer,
        createdAt: at(createdAt),
      },
    });
  }

  const expenses = [
    ['ELEVATOR', 320_000, 'Elevator service — Q4 contract', '2026-10-28', 'NONE'],
    ['SALARIES', 850_000, 'Doorman salary — Hassan Fathy', '2026-10-25', 'NONE'],
    ['SALARIES', 600_000, 'Cleaner salary — October', '2026-10-25', 'NONE'],
    ['ELECTRICITY', 684_230, 'Electricity — common areas', '2026-10-20', 'BY_AREA'],
    ['WATER', 191_040, 'Water bill — shared meter', '2026-10-18', 'BY_OCCUPANTS'],
    ['CLEANING', 215_000, 'Cleaning supplies', '2026-10-12', 'NONE'],
    ['MAINTENANCE', 168_000, 'Water pump repair', '2026-10-09', 'EQUAL'],
    ['OTHER', 42_000, 'Stairwell bulbs, floors 1–3', '2026-10-03', 'NONE'],
    ['ELECTRICITY', 648_000, 'Electricity — common areas, September', '2026-09-20', 'BY_AREA'],
  ] as const;
  for (const [category, amountPiasters, description, spentOn, split] of expenses) {
    await recordExpense(workspaceId, treasurer, {
      category,
      amountPiasters,
      description,
      spentOn,
      splitMethod: split === 'NONE' ? null : split,
    });
  }

  const announcements = [
    [
      'Water cut on Tuesday 3 Nov, 10:00 AM – 2:00 PM',
      'The water company is replacing the main valve on our street. Fill your tanks the night before. The building pump will be off during the cut.',
      admin,
      true,
      '2026-10-31T12:05:00Z',
    ],
    [
      'November fees are due by 10 Nov',
      'Charges for 2026-11 are on every statement. Pay Mariam Adel by cash or InstaPay and keep your receipt. Reminders go out on the 10th.',
      treasurer,
      true,
      '2026-10-31T18:15:00Z',
    ],
    [
      'New garbage collection times',
      'From 1 Nov, Hassan collects from each floor at 9:00 PM. Bags left outside doors after 10:00 PM wait until the next day.',
      admin,
      true,
      '2026-10-27T16:40:00Z',
    ],
    [
      'Elevator service completed',
      'The quarterly service is done and the certificate is posted in the lobby. Thanks for using the stairs this morning.',
      treasurer,
      false,
      '2026-10-28T11:30:00Z',
    ],
    [
      "Please don't park in front of the garage door",
      'Cars blocking the ramp stop residents leaving for work. Hassan will call the owner first, then the traffic police.',
      admin,
      false,
      '2026-10-19T07:05:00Z',
    ],
  ] as const;
  for (const [title, body, createdById, pinned, createdAt] of announcements) {
    await prisma.announcement.create({
      data: { workspaceId, title, body, createdById, pinned, createdAt: at(createdAt) },
    });
  }

  const requests = [
    [
      'Garbage chute door doesn’t close',
      'The chute door on floor 2 of Building B stays open.',
      null,
      'OPEN',
      'NORMAL',
      id('Hassan Fathy'),
      id('Hassan Fathy'),
      '2026-10-31T06:20:00Z',
    ],
    [
      'Elevator stops between floors 2 and 3',
      'It stopped twice this week.',
      null,
      'OPEN',
      'URGENT',
      admin,
      null,
      '2026-10-30T16:45:00Z',
    ],
    [
      'Water leaking from bathroom ceiling',
      'Water is dripping from the bathroom ceiling, near the light fitting. It started last night and gets worse when the unit above uses the shower. We put a bucket under it.',
      'A-301',
      'IN_PROGRESS',
      'URGENT',
      admin,
      id('Ahmed Samir'),
      '2026-10-29T19:14:00Z',
    ],
    [
      'Lobby intercom not working',
      'No sound from the lobby panel.',
      null,
      'OPEN',
      'NORMAL',
      id('Karim Mansour'),
      null,
      '2026-10-27T19:12:00Z',
    ],
    [
      'Stairwell light out on floor 3',
      'Building B, floor 3.',
      null,
      'RESOLVED',
      'LOW',
      id('Sherif Lotfy'),
      id('Hassan Fathy'),
      '2026-10-26T17:30:00Z',
    ],
    [
      'Kitchen sink drain blocked',
      'Water drains very slowly.',
      'B-202',
      'CLOSED',
      'NORMAL',
      id('Dina Hamdy'),
      id('Ahmed Samir'),
      '2026-10-20T11:15:00Z',
    ],
    [
      'Parking gate remote lost',
      'Need a replacement remote.',
      'A-102',
      'CANCELLED',
      'LOW',
      id('Yasmin Farouk'),
      null,
      '2026-10-18T08:02:00Z',
    ],
  ] as const;
  for (const [
    title,
    description,
    unitNumber,
    status,
    priority,
    createdById,
    assignedToId,
    createdAt,
  ] of requests) {
    const request = await prisma.maintenanceRequest.create({
      data: {
        workspaceId,
        unitId: unitNumber ? unit(unitNumber) : null,
        title,
        description,
        status,
        priority,
        createdById,
        assignedToId,
        createdAt: at(createdAt),
        resolvedAt: status === 'RESOLVED' || status === 'CLOSED' ? at(createdAt) : null,
      },
    });
    if (title.startsWith('Water leaking')) {
      await prisma.maintenanceComment.createMany({
        data: [
          {
            requestId: request.id,
            authorId: admin,
            body: 'Assigned to Ahmed Samir',
            createdAt: at('2026-10-29T19:40:00Z'),
          },
          {
            requestId: request.id,
            authorId: id('Ahmed Samir'),
            body: "Started work. The leak comes from the A-401 shower drain seal. I've asked the owner for access tomorrow at 11:00 AM.",
            statusTo: 'IN_PROGRESS',
            createdAt: at('2026-10-30T08:05:00Z'),
          },
          {
            requestId: request.id,
            authorId: id('Laila Gaber'),
            body: 'Thanks. The paint is bubbling near the light. Is it safe to use the bathroom light?',
            createdAt: at('2026-10-30T11:22:00Z'),
          },
          {
            requestId: request.id,
            authorId: id('Ahmed Samir'),
            body: "Keep that light off until I check the wiring. I'll bring a new fitting.",
            createdAt: at('2026-10-30T12:05:00Z'),
          },
        ],
      });
    }
  }

  const poll = async (
    question: string,
    description: string,
    options: string[],
    closesAt: string,
    closedAt: string | null,
    votes: [string, number][],
  ) => {
    const created = await prisma.poll.create({
      data: {
        workspaceId,
        createdById: admin,
        question,
        description,
        closesAt: at(closesAt),
        closedAt: closedAt ? at(closedAt) : null,
        options: { create: options.map((label, position) => ({ label, position })) },
      },
      include: { options: { orderBy: { position: 'asc' } } },
    });
    for (const [number, optionIndex] of votes) {
      const unitId = unit(number);
      const rep = await prisma.unitResident.findFirstOrThrow({
        where: { unitId, isRepresentative: true },
      });
      await prisma.vote.create({
        data: {
          pollId: created.id,
          unitId,
          optionId: created.options[optionIndex].id,
          voterId: rep.userId,
        },
      });
    }
  };
  await poll(
    'Repaint the building façade this winter?',
    'Two contractors quoted for cleaning and repainting the street façade: EGP 186,000.00 and EGP 214,500.00. Painting in December avoids the summer heat but means scaffolding over the entrance for about 3 weeks.',
    ['Yes, this winter', 'Postpone to spring', 'No'],
    '2026-11-15T21:59:00Z',
    null,
    [
      ['A-101', 0],
      ['A-102', 0],
      ['A-201', 1],
      ['A-202', 0],
      ['B-101', 1],
      ['B-102', 0],
      ['B-201', 1],
      ['B-301', 2],
    ],
  );
  await poll(
    'Install solar panels for common-area lighting?',
    '',
    ['Yes', 'No'],
    '2026-11-20T19:00:00Z',
    null,
    [
      ['A-301', 0],
      ['A-102', 0],
      ['B-201', 0],
      ['A-201', 1],
      ['B-102', 1],
    ],
  );
  await poll(
    'Allow pets in the garden?',
    '',
    ['Yes', 'No'],
    '2026-11-01T21:59:00Z',
    '2026-10-28T11:00:00Z',
    [
      ['A-101', 1],
      ['A-102', 1],
      ['A-201', 1],
      ['A-202', 1],
      ['A-301', 1],
      ['A-302', 1],
      ['B-101', 1],
      ['B-102', 0],
      ['B-201', 0],
      ['B-202', 0],
      ['B-301', 0],
    ],
  );

  await prisma.invitation.createMany({
    data: [
      {
        workspaceId,
        email: 'youssef.hany@example.com',
        role: 'RESIDENT',
        token: 'seed-token-1',
        invitedById: admin,
        expiresAt: at('2026-11-07T17:12:00Z'),
        createdAt: at('2026-10-27T17:12:00Z'),
      },
      {
        workspaceId,
        email: 'engy.ramadan@example.com',
        role: 'RESIDENT',
        token: 'seed-token-2',
        invitedById: admin,
        expiresAt: at('2026-10-29T14:30:00Z'),
        createdAt: at('2026-10-22T14:30:00Z'),
      },
    ],
  });

  await recordAudit({
    workspaceId,
    actorId: admin,
    action: 'fees.charges_generated',
    details: { period: '2026-11', created: 12, skipped: 0 },
  });
  await recordAudit({
    workspaceId,
    actorId: treasurer,
    action: 'payment.recorded',
    targetId: unit('A-301'),
    details: { unitId: unit('A-301'), amountPiasters: 206_250 },
  });
  await recordAudit({
    workspaceId,
    actorId: admin,
    action: 'member.role_changed',
    targetId: id('Ahmed Samir'),
    details: { role: 'STAFF' },
  });

  const madinaty = await prisma.workspace.create({
    data: { name: 'Block 14, Madinaty', address: 'Group 14, Madinaty, New Cairo' },
  });
  const madinatyBuilding = await prisma.building.create({
    data: { workspaceId: madinaty.id, name: 'Block 14' },
  });
  const madinatyUnit = await prisma.unit.create({
    data: {
      workspaceId: madinaty.id,
      buildingId: madinatyBuilding.id,
      number: '14-3-B',
      floor: 3,
      areaSqm: 120,
    },
  });
  await prisma.member.create({
    data: { workspaceId: madinaty.id, userId: admin, role: 'RESIDENT' },
  });
  await prisma.unitResident.create({
    data: { unitId: madinatyUnit.id, userId: admin, type: 'OWNER', isRepresentative: true },
  });

  console.log(
    `Seeded workspace ${workspaceId}. Sign in as mostafa.gaber@example.com / ${PASSWORD}`,
  );
}, 120_000);

// After the reset above, so both demo workspaces (DEMO_ENABLED=true in serve.sh) are there for
// demo.spec.ts.
test('seed the demo workspaces', async () => {
  const { refreshDemo } = await import('@/server/demo/refresh');
  await refreshDemo({ create: true, force: true });
}, 240_000);
