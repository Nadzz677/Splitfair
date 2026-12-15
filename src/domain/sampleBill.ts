import type { BillState, CurrencyCode } from './types';

export function generateRoomCode(): string {
  return String(Math.floor(100 + Math.random() * 900));
}

export function createSampleBill(now: number = Date.now()): BillState {
  return {
    version: 1,
    roomCode: '842',
    venueName: 'Kopi & Co. Bangsar • Table 04',
    createdAt: now,
    currency: 'MYR',
    receiptTheme: 'classic',
    serviceChargeEnabled: true,
    sstEnabled: true,
    serviceChargeRate: 10,
    sstRate: 6,
    discountEnabled: false,
    discountType: 'percent',
    discountValue: 0,
    paidByDinerId: 'd-nad',
    paymentNote: '',
    remarks: '',
    splitTaxProportionally: true,
    diners: [
      { id: 'd-nad', name: 'Nad', colorIndex: 0, paid: true },
      { id: 'd-daniel', name: 'Daniel', colorIndex: 1, paid: false },
      { id: 'd-syahmi', name: 'Syahmi', colorIndex: 2, paid: false },
    ],
    items: [
      {
        id: 'i-1',
        name: 'Truffle Mushroom Carbonara',
        amountCents: 3200,
        claimedBy: ['d-nad'],
      },
      {
        id: 'i-2',
        name: 'Nasi Lemak Ayam Berempah',
        amountCents: 2400,
        claimedBy: ['d-daniel'],
      },
      {
        id: 'i-3',
        name: 'Charcoal Sourdough & Kaya',
        amountCents: 1800,
        claimedBy: ['d-nad', 'd-daniel'],
      },
      {
        id: 'i-4',
        name: 'Iced Matcha Oat Latte',
        amountCents: 1600,
        claimedBy: ['d-syahmi'],
      },
      {
        id: 'i-5',
        name: 'Burnt Cheesecake Slice',
        amountCents: 2100,
        claimedBy: ['d-nad', 'd-daniel', 'd-syahmi'],
      },
    ],
  };
}

export function createBlankBill(
  currency: CurrencyCode = 'MYR',
  now: number = Date.now(),
): BillState {
  return {
    version: 1,
    roomCode: generateRoomCode(),
    venueName: 'New Table Bill',
    createdAt: now,
    currency,
    receiptTheme: 'classic',
    serviceChargeEnabled: true,
    sstEnabled: true,
    serviceChargeRate: 10,
    sstRate: 6,
    discountEnabled: false,
    discountType: 'percent',
    discountValue: 0,
    paidByDinerId: 'd-host',
    paymentNote: '',
    remarks: '',
    splitTaxProportionally: true,
    diners: [
      { id: 'd-host', name: 'Me', colorIndex: 0, paid: true },
      { id: 'd-friend', name: 'Friend', colorIndex: 1, paid: false },
    ],
    items: [],
  };
}
