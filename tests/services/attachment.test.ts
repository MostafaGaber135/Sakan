import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { storeFile } from '@/server/storage';
import {
  attachReceipt,
  attachToRequest,
  getViewableAttachment,
} from '@/server/services/attachment';
import {
  updateMaintenanceStatus,
  createMaintenanceRequest,
  type MaintenanceActor,
} from '@/server/services/maintenance';
import { recordPayment } from '@/server/services/ledger';
import { MAX_IMAGE_BYTES } from '@/lib/files';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

vi.mock('@/server/storage', () => ({
  storeFile: vi.fn(async (pathname: string) => pathname),
  readFile: vi.fn(),
}));

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(storeFile).mockClear();
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngBytes(size = 64) {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_SIGNATURE);
  return bytes;
}

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const unit = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '101',
      floor: 1,
      areaSqm: 120,
    },
  });
  const { user: resident } = await addMember(workspace.id, 'resident@test.com');
  const { user: neighbor } = await addMember(workspace.id, 'neighbor@test.com');
  await prisma.unitResident.create({
    data: { unitId: unit.id, userId: resident.id, type: 'OWNER' },
  });

  const actors = {
    admin: { userId: admin.id, role: 'ADMIN' },
    resident: { userId: resident.id, role: 'RESIDENT' },
    neighbor: { userId: neighbor.id, role: 'RESIDENT' },
  } satisfies Record<string, MaintenanceActor>;

  const request = await createMaintenanceRequest(workspace.id, actors.resident, {
    title: 'Water leak',
    description: 'Dripping from the ceiling.',
    priority: 'NORMAL',
    unitId: unit.id,
  });

  return { workspace, unit, request, actors };
}

describe('attachToRequest', () => {
  it('stores the photo privately under the workspace and records it', async () => {
    const { workspace, request, actors } = await setup();

    const attachment = await attachToRequest(workspace.id, actors.resident, request.id, pngBytes());

    expect(attachment.contentType).toBe('image/png');
    expect(attachment.pathname).toMatch(
      new RegExp(`^workspaces/${workspace.id}/[0-9a-f-]+\\.png$`),
    );
    expect(storeFile).toHaveBeenCalledWith(
      attachment.pathname,
      expect.any(Uint8Array),
      'image/png',
    );
  });

  it('refuses a file that is not an image and never uploads it', async () => {
    const { workspace, request, actors } = await setup();
    const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');

    await expect(attachToRequest(workspace.id, actors.resident, request.id, html)).rejects.toThrow(
      'Only JPEG, PNG and WebP images are allowed.',
    );
    expect(storeFile).not.toHaveBeenCalled();
  });

  it('refuses an image larger than the limit', async () => {
    const { workspace, request, actors } = await setup();

    await expect(
      attachToRequest(workspace.id, actors.resident, request.id, pngBytes(MAX_IMAGE_BYTES + 1)),
    ).rejects.toThrow('The image must be 4 MB or smaller.');
  });

  it('hides the request from a neighbor who tries to add a photo', async () => {
    const { workspace, request, actors } = await setup();

    await expect(
      attachToRequest(workspace.id, actors.neighbor, request.id, pngBytes()),
    ).rejects.toThrow('Request not found.');
  });

  it('refuses photos on a cancelled request', async () => {
    const { workspace, request, actors } = await setup();
    await updateMaintenanceStatus(workspace.id, actors.resident, request.id, 'CANCELLED', '');

    await expect(
      attachToRequest(workspace.id, actors.resident, request.id, pngBytes()),
    ).rejects.toThrow('This request is closed.');
  });
});

describe('attachReceipt', () => {
  it('attaches a receipt to a payment', async () => {
    const { workspace, unit, actors } = await setup();
    const payment = await recordPayment(workspace.id, actors.admin.userId, {
      unitId: unit.id,
      amountPiasters: 20000,
      description: '',
    });

    const attachment = await attachReceipt(workspace.id, actors.admin, payment.id, pngBytes());

    expect(attachment.ledgerEntryId).toBe(payment.id);
  });

  it('refuses a ledger entry that is not a payment', async () => {
    const { workspace, unit, actors } = await setup();
    const charge = await prisma.ledgerEntry.create({
      data: {
        workspaceId: workspace.id,
        unitId: unit.id,
        type: 'CHARGE',
        amountPiasters: 35000,
        period: '2026-11',
        description: 'Fee',
        createdById: actors.admin.userId,
      },
    });

    await expect(attachReceipt(workspace.id, actors.admin, charge.id, pngBytes())).rejects.toThrow(
      'Payment not found.',
    );
  });

  it('refuses a resident adding a receipt', async () => {
    const { workspace, unit, actors } = await setup();
    const payment = await recordPayment(workspace.id, actors.admin.userId, {
      unitId: unit.id,
      amountPiasters: 20000,
      description: '',
    });

    await expect(
      attachReceipt(workspace.id, actors.resident, payment.id, pngBytes()),
    ).rejects.toThrow('Only the treasurer or an admin can add receipts.');
  });
});

describe('getViewableAttachment', () => {
  it('shows a request photo to the resident but not to a neighbor', async () => {
    const { workspace, request, actors } = await setup();
    const photo = await attachToRequest(workspace.id, actors.resident, request.id, pngBytes());

    expect(await getViewableAttachment(workspace.id, actors.resident, photo.id)).not.toBeNull();
    expect(await getViewableAttachment(workspace.id, actors.neighbor, photo.id)).toBeNull();
  });

  it('shows a receipt to the resident of the unit but not to a neighbor', async () => {
    const { workspace, unit, actors } = await setup();
    const payment = await recordPayment(workspace.id, actors.admin.userId, {
      unitId: unit.id,
      amountPiasters: 20000,
      description: '',
    });
    const receipt = await attachReceipt(workspace.id, actors.admin, payment.id, pngBytes());

    expect(await getViewableAttachment(workspace.id, actors.resident, receipt.id)).not.toBeNull();
    expect(await getViewableAttachment(workspace.id, actors.neighbor, receipt.id)).toBeNull();
  });

  it('returns null for an attachment from another workspace', async () => {
    const { workspace, request, actors } = await setup();
    const photo = await attachToRequest(workspace.id, actors.resident, request.id, pngBytes());
    const other = await createWorkspaceWithAdmin('other@test.com');

    const otherAdmin = { userId: other.admin.id, role: 'ADMIN' } satisfies MaintenanceActor;
    expect(await getViewableAttachment(other.workspace.id, otherAdmin, photo.id)).toBeNull();
  });
});
