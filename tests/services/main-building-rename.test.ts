import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { createWorkspace } from '@/server/services/workspace';
import { createUser, resetDatabase } from '../helpers';

const RENAME_SQL = readFileSync(
  'prisma/migrations/20261114130000_arabic_main_building/migration.sql',
  'utf8',
);

beforeEach(async () => {
  await resetDatabase();
});

async function firstBuildingName(workspaceId: string) {
  const building = await prisma.building.findFirstOrThrow({ where: { workspaceId } });
  return building.name;
}

describe('renaming "Main building" in Arabic workspaces', () => {
  it('renames it where the building name is Arabic or an admin reads Arabic, and nowhere else', async () => {
    const arabicReader = await createUser('ar@test.com');
    await prisma.user.update({ where: { id: arabicReader.id }, data: { locale: 'ar' } });
    const englishReader = await createUser('en@test.com');

    const arabicName = await createWorkspace(englishReader.id, { name: 'عمارة الاختبار' });
    const arabicAdmin = await createWorkspace(arabicReader.id, { name: 'Nile Tower' });
    const english = await createWorkspace(englishReader.id, { name: 'Zamalek Court' });

    await prisma.$executeRawUnsafe(RENAME_SQL);

    expect(await firstBuildingName(arabicName.id)).toBe('المبنى الرئيسي');
    expect(await firstBuildingName(arabicAdmin.id)).toBe('المبنى الرئيسي');
    expect(await firstBuildingName(english.id)).toBe('Main building');
  });
});
