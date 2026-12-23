import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { MemberRole } from '@/generated/prisma/client';
import { can } from '@/lib/permissions';
import { formatPiasters } from '@/lib/money';
import { isCancelled } from '@/lib/statement';
import { listAnnouncements } from '@/server/services/announcement';
import { getExpenseSummary, getFundBalance, listExpenses } from '@/server/services/expense';
import { getUnitStatement, listBalancesForUnits, listUnitBalances } from '@/server/services/ledger';
import { ACTIVE_STATUSES, listMaintenanceRequests } from '@/server/services/maintenance';
import { listPollSummaries } from '@/server/services/poll';
import { isActiveResident, listUserUnits } from '@/server/services/resident';
import { findUnitsByNumber } from '@/server/services/unit';
import { statementForResident } from '@/server/statement';

/**
 * Always taken from the session, never from the model, so Sakai only sees what this person could
 * see.
 */
export type AssistantViewer = { workspaceId: string; userId: string; role: MemberRole; now: Date };

type ToolSpec<Input extends z.ZodType> = {
  name: string;
  description: string;
  input: Input;
  schema: Anthropic.Beta.Messages.BetaTool['input_schema'];
  run: (viewer: AssistantViewer, input: z.infer<Input>) => Promise<unknown>;
};

/** Keeps one question from flooding the conversation. */
const ROW_LIMIT = 30;
const BODY_PREVIEW_LENGTH = 400;

const NO_ARGUMENTS = {
  type: 'object' as const,
  properties: {},
  required: [],
  additionalProperties: false,
};

function preview(text: string) {
  return text.length > BODY_PREVIEW_LENGTH ? `${text.slice(0, BODY_PREVIEW_LENGTH)}…` : text;
}

function seesAllMoney(role: MemberRole) {
  return can(role, 'payments:record');
}

const myUnits: ToolSpec<z.ZodObject<Record<string, never>>> = {
  name: 'my_units',
  description:
    'The units the person lives in, with each unit\'s balance (positive means they owe money). Use it for questions like "how much do I owe?".',
  input: z.object({}),
  schema: NO_ARGUMENTS,
  run: async ({ workspaceId, userId }) => {
    const units = await listUserUnits(workspaceId, userId);
    const balances = await listBalancesForUnits(
      workspaceId,
      units.map((unit) => unit.id),
    );
    return units.map((unit) => ({
      unit: unit.number,
      building: unit.building.name,
      balance: formatPiasters(balances.get(unit.id) ?? 0),
    }));
  },
};

/** How a resident's summary lines read to the assistant: no details about earlier occupants. */
const SUMMARY_TYPES = {
  carried: 'BALANCE_CARRIED_OVER_AT_MOVE_IN',
  away: 'BALANCE_CHANGE_WHILE_AWAY',
  adjustment: 'ADJUSTMENT',
} as const;

const unitStatement: ToolSpec<z.ZodObject<{ unitNumber: z.ZodString }>> = {
  name: 'unit_statement',
  description:
    "A unit's account: balance and recent charges and payments. Residents can read only their own units, from the day they moved in: anything earlier is one carried-over balance line. The admin and treasurer can read any unit in full.",
  input: z.object({ unitNumber: z.string().min(1).max(20) }),
  schema: {
    type: 'object',
    properties: { unitNumber: { type: 'string', description: 'The unit number, e.g. "A-301".' } },
    required: ['unitNumber'],
    additionalProperties: false,
  },
  run: async ({ workspaceId, userId, role }, { unitNumber }) => {
    const matches = await findUnitsByNumber(workspaceId, unitNumber);
    const readable = [];
    for (const unit of matches) {
      if (seesAllMoney(role) || (await isActiveResident(unit.id, userId))) {
        readable.push(unit);
      }
    }
    if (readable.length === 0) {
      return { denied: 'No unit with that number that this person may see.' };
    }
    return Promise.all(
      readable.map(async (unit) => {
        const all = await getUnitStatement(workspaceId, unit.id);
        const entries = seesAllMoney(role)
          ? all.map((entry) => ({ ...entry, summary: null }))
          : await statementForResident(unit.id, userId, all);
        return {
          unit: unit.number,
          building: unit.building.name,
          balance: formatPiasters(entries.at(-1)?.balanceAfter ?? 0),
          recent: entries.slice(-ROW_LIMIT).map((entry) => ({
            date: entry.createdAt.toISOString().slice(0, 10),
            type: entry.summary ? SUMMARY_TYPES[entry.summary] : entry.type,
            description: entry.summary ? '' : entry.description,
            cancelsPeriod: (!entry.summary && entry.reverses?.period) || undefined,
            amount: formatPiasters(entry.amountPiasters),
            cancelled: isCancelled(entry),
          })),
        };
      }),
    );
  },
};

const unitsOwing: ToolSpec<z.ZodObject<Record<string, never>>> = {
  name: 'units_owing',
  description:
    'Every unit that owes money, largest first. Only for the admin and treasurer; for anyone else it returns an error.',
  input: z.object({}),
  schema: NO_ARGUMENTS,
  run: async ({ workspaceId, role }) => {
    if (!seesAllMoney(role)) {
      return { denied: 'Only the admin and treasurer can see other units balances.' };
    }
    const owing = (await listUnitBalances(workspaceId))
      .filter((unit) => unit.balance > 0)
      .sort((first, second) => second.balance - first.balance);
    return {
      count: owing.length,
      units: owing.slice(0, ROW_LIMIT).map((unit) => ({
        unit: unit.number,
        building: unit.building.name,
        owes: formatPiasters(unit.balance),
      })),
    };
  },
};

const maintenanceRequests: ToolSpec<z.ZodObject<{ onlyOpen: z.ZodBoolean }>> = {
  name: 'maintenance_requests',
  description:
    'Maintenance requests the person can see: residents see their own, staff what is assigned to them, the admin all of them.',
  input: z.object({ onlyOpen: z.boolean() }),
  schema: {
    type: 'object',
    properties: {
      onlyOpen: { type: 'boolean', description: 'True to leave out finished requests.' },
    },
    required: ['onlyOpen'],
    additionalProperties: false,
  },
  run: async ({ workspaceId, userId, role }, { onlyOpen }) => {
    const requests = await listMaintenanceRequests(workspaceId, { userId, role });
    const shown = onlyOpen
      ? requests.filter((request) => ACTIVE_STATUSES.includes(request.status))
      : requests;
    return shown.slice(0, ROW_LIMIT).map((request) => ({
      title: request.title,
      status: request.status,
      priority: request.priority,
      unit: request.unit?.number ?? null,
      reportedBy: request.createdBy.name,
      assignedTo: request.assignedTo?.name ?? null,
      updated: request.updatedAt.toISOString().slice(0, 10),
    }));
  },
};

const announcements: ToolSpec<z.ZodObject<Record<string, never>>> = {
  name: 'announcements',
  description: "The building's announcements, pinned ones first, newest next.",
  input: z.object({}),
  schema: NO_ARGUMENTS,
  run: async ({ workspaceId }) =>
    (await listAnnouncements(workspaceId)).slice(0, ROW_LIMIT).map((announcement) => ({
      title: announcement.title,
      body: preview(announcement.body),
      pinned: announcement.pinned,
      by: announcement.createdBy.name,
      date: announcement.createdAt.toISOString().slice(0, 10),
    })),
};

const polls: ToolSpec<z.ZodObject<Record<string, never>>> = {
  name: 'polls',
  description:
    "The building's polls: whether each is open, the results so far, and whether this person still has to vote.",
  input: z.object({}),
  schema: NO_ARGUMENTS,
  run: async ({ workspaceId, userId, role, now }) => {
    if (role === 'STAFF') {
      return { denied: 'Staff members do not take part in polls.' };
    }
    return (await listPollSummaries(workspaceId, userId, now)).slice(0, ROW_LIMIT).map((poll) => ({
      question: poll.question,
      open: poll.isOpen,
      closes: poll.closesAt.toISOString().slice(0, 10),
      myVote: poll.myVote,
      results: poll.tally,
    }));
  },
};

const expenses: ToolSpec<z.ZodObject<{ month: z.ZodString }>> = {
  name: 'expenses',
  description:
    'What the building spent in a month, by category and item. Every member can see this.',
  input: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }),
  schema: {
    type: 'object',
    properties: {
      month: { type: 'string', description: 'The month as YYYY-MM, e.g. "2026-11".' },
    },
    required: ['month'],
    additionalProperties: false,
  },
  run: async ({ workspaceId }, { month }) => {
    const [summary, items] = await Promise.all([
      getExpenseSummary(workspaceId, month),
      listExpenses(workspaceId, month),
    ]);
    return {
      month,
      total: formatPiasters(summary.totalPiasters),
      byCategory: summary.byCategory.map((row) => ({
        category: row.category,
        total: formatPiasters(row.totalPiasters),
      })),
      items: items
        .filter((item) => item.voidedAt === null)
        .slice(0, ROW_LIMIT)
        .map((item) => ({
          description: item.description,
          category: item.category,
          amount: formatPiasters(item.amountPiasters),
          date: item.spentOn.toISOString().slice(0, 10),
        })),
    };
  },
};

const fundBalance: ToolSpec<z.ZodObject<Record<string, never>>> = {
  name: 'fund_balance',
  description:
    'The building fund today: everything collected from the units minus everything spent. Shown to members on the Expenses page and to the admin and treasurer on the dashboard. Staff do not see it.',
  input: z.object({}),
  schema: NO_ARGUMENTS,
  run: async ({ workspaceId, role }) => {
    if (role === 'STAFF') {
      return { denied: 'Staff members do not see the building fund.' };
    }
    const fund = await getFundBalance(workspaceId);
    return {
      balance: formatPiasters(fund.balancePiasters),
      collected: formatPiasters(fund.collectedPiasters),
      spent: formatPiasters(fund.spentPiasters),
    };
  },
};

// The specs differ only in their input types; the loop validates each input with its own schema.
const TOOLS = [
  myUnits,
  unitStatement,
  unitsOwing,
  maintenanceRequests,
  announcements,
  polls,
  expenses,
  fundBalance,
] as ToolSpec<z.ZodType>[];

/** A fixed list in a fixed order, so it stays cached. */
export const ASSISTANT_TOOLS: Anthropic.Beta.Messages.BetaTool[] = TOOLS.map((tool) => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.schema,
  strict: true,
  eager_input_streaming: true,
}));

export async function runAssistantTool(viewer: AssistantViewer, name: string, input: unknown) {
  const tool = TOOLS.find((candidate) => candidate.name === name);
  if (!tool) {
    return { isError: true, content: `Unknown tool: ${name}` };
  }
  const parsed = tool.input.safeParse(input);
  if (!parsed.success) {
    return { isError: true, content: JSON.stringify({ INVALID_JSON: JSON.stringify(input) }) };
  }
  return { isError: false, content: JSON.stringify(await tool.run(viewer, parsed.data)) };
}
