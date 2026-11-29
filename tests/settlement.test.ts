import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, seedAccounts, makeCashRegister, makeFarmer } from './helpers.js';
import { get, run } from '../server/src/db/connection.js';
import { postTransaction, accountBalanceByCode } from '../server/src/domain/ledger.js';
import { buildSettlement, approveSettlement, paySettlement } from '../server/src/domain/settlement.js';
import { toMinor } from '../shared/money.js';

let cash: number;
let farmer: number;
let allocationId: number;
let userId: number;

const QTY = 1000;
const UNIT = toMinor(50); // 50 DZD/kg
const GROSS = UNIT * QTY; // 5,000,000 minor
const RATE = 0.08;
const COMMISSION = Math.round(GROSS * RATE); // 400,000
const NET = GROSS - COMMISSION; // 4,600,000

beforeAll(() => {
  freshDb();
  seedAccounts();
  cash = makeCashRegister('C1');
  farmer = makeFarmer('AGR-1');
  userId = run(`INSERT INTO users (email, password_hash, account_type, full_name) VALUES ('a@x.dz','h','ADMIN','Admin')`, []).lastInsertRowid;
  const clientId = run(`INSERT INTO clients (reference, name, status) VALUES ('CLI-1', 'Test Client', 'actif')`, []).lastInsertRowid;
  const orderId = run(`INSERT INTO sales_orders (reference, client_id, order_date, model, total_minor, status) VALUES ('CMD-1', ?, '2026-01-01', 'agency', ?, 'cloturee')`, [clientId, GROSS]).lastInsertRowid;
  const itemId = run(`INSERT INTO sales_order_items (order_id, label, quantity, unit, unit_price_minor, line_total_minor) VALUES (?, 'Goods', ?, 'kg', ?, ?)`, [orderId, QTY, UNIT, GROSS]).lastInsertRowid;
  allocationId = run(`INSERT INTO farmer_allocations (order_item_id, order_id, farmer_id, quantity, farmer_price_minor, confirmed, settled) VALUES (?,?,?,?,?,1,0)`, [itemId, orderId, farmer, QTY, UNIT]).lastInsertRowid;

  // Customer pays the company for farmer-owned goods (agency):
  // debit cash, credit COMMISSION_INCOME + FARMER_PAYABLE (net).
  postTransaction({
    origin: 'cash',
    postingDate: '2026-01-02',
    cashRegisterId: cash,
    farmerId: farmer,
    lines: [
      { accountCode: `CASH_C1`, debitMinor: GROSS },
      { accountCode: 'COMMISSION_INCOME', creditMinor: COMMISSION },
      { accountCode: 'FARMER_PAYABLE', creditMinor: NET },
    ],
  });
});

describe('agency settlement (spec §23.8)', () => {
  it('recognises commission income and a farmer payable — NOT gross revenue', () => {
    expect(accountBalanceByCode('COMMISSION_INCOME')).toBe(COMMISSION);
    expect(accountBalanceByCode('SALES_INCOME')).toBe(0);
    expect(accountBalanceByCode('FARMER_PAYABLE')).toBe(NET);
  });

  it('builds a settlement with correct gross/commission/net', () => {
    const id = buildSettlement(farmer, { commissionRate: RATE });
    const s = get<{ gross_minor: number; commission_minor: number; net_payable_minor: number }>(`SELECT gross_minor, commission_minor, net_payable_minor FROM farmer_settlements WHERE id = ?`, [id]);
    expect(s?.gross_minor).toBe(GROSS);
    expect(s?.commission_minor).toBe(COMMISSION);
    expect(s?.net_payable_minor).toBe(NET);
  });

  it('prevents settling the same allocation twice (concurrency-safe UNIQUE)', () => {
    // A second build cannot include the already-pending allocation.
    expect(() => buildSettlement(farmer, { commissionRate: RATE })).toThrow(/No eligible/);
  });

  it('pays the settlement, clearing the farmer payable to zero', () => {
    const id = get<{ id: number }>(`SELECT id FROM farmer_settlements WHERE farmer_id = ? ORDER BY id LIMIT 1`, [farmer])!.id;
    approveSettlement(id, userId);
    paySettlement({ settlementId: id, accountType: 'cash', cashRegisterId: cash, postedBy: userId });

    expect(accountBalanceByCode('FARMER_PAYABLE')).toBe(0); // liability settled
    const alloc = get<{ settled: number }>(`SELECT settled FROM farmer_allocations WHERE id = ?`, [allocationId]);
    expect(alloc?.settled).toBe(1);
  });

  it('refuses to pay an already-paid settlement', () => {
    const id = get<{ id: number }>(`SELECT id FROM farmer_settlements WHERE farmer_id = ? ORDER BY id LIMIT 1`, [farmer])!.id;
    expect(() => paySettlement({ settlementId: id, accountType: 'cash', cashRegisterId: cash, postedBy: userId })).toThrow(/already paid/);
  });
});
