import type { Item } from './types.ts';

/**
 * Two fictional residents for a fresh AppTable.
 * The first was imported from the society's 2024 sheet: it has no `vehicles` attribute and never expires.
 */
export const SEED_ITEMS: readonly Item[] = [
  {
    pk: 'USER#u_00000000000000a4',
    sk: 'PROFILE',
    userId: 'u_00000000000000a4',
    name: 'सुनीता देवी',
    flat: 'D-100',
    phone: '+91 98765 43210',
    importedFrom: 'sheet-2024',
    createdAt: '2024-03-01T00:00:00.000Z',
  },
  {
    pk: 'USER#u_00000000000000a1',
    sk: 'PROFILE',
    userId: 'u_00000000000000a1',
    name: 'Asha Menon',
    flat: 'D-100',
    vehicles: [{ type: 'car', slot: 'B-12' }],
    createdAt: '2024-03-01T00:00:00.000Z',
  },
];
