/** Shared enums, status vocabularies and DTO types (client + server). */

export type Locale = 'fr' | 'ar';
export type Theme = 'light' | 'dark';

export const ACCOUNT_TYPES = ['ADMIN', 'WORKER', 'FARMER', 'CLIENT'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface SessionUser {
  id: number;
  email: string;
  accountType: AccountType;
  fullName: string;
  locale: Locale;
  theme: Theme;
  employeeId: number | null;
  farmerId: number | null;
  clientId: number | null;
  departmentId: number | null;
  templateId: string | null;
  isActive: boolean;
  /** Effective, already-resolved permission keys (empty for ADMIN = all). */
  permissions?: string[];
}

// --- Status vocabularies (stored as strings; validated app-side) ------------
export const FARMER_STATUSES = [
  'prospect',
  'inscription',
  'etude',
  'actif',
  'suspendu',
  'inactif',
  'archive',
] as const;
export type FarmerStatus = (typeof FARMER_STATUSES)[number];

export const CLIENT_STATUSES = ['prospect', 'actif', 'suspendu', 'inactif', 'archive'] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const CONTRACT_STATUSES = [
  'brouillon',
  'en_validation',
  'approuve',
  'attente_signature',
  'signe',
  'actif',
  'termine',
  'renouvele',
  'resilie',
  'archive',
] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const PROJECT_STATUSES = [
  'planifie',
  'en_attente',
  'en_cours',
  'en_retard',
  'suspendu',
  'en_validation',
  'termine',
  'annule',
  'archive',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = [
  'a_faire',
  'en_cours',
  'en_attente',
  'bloquee',
  'en_verification',
  'terminee',
  'annulee',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const REQUEST_STATUSES = [
  'nouvelle',
  'en_attente',
  'analyse',
  'affectee',
  'traitement',
  'acceptee',
  'refusee',
  'resolue',
  'annulee',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

// --- Finance vocabularies --------------------------------------------------
export const CASH_MOVEMENT_TYPES = [
  'opening',
  'receipt',
  'expense',
  'transfer_in',
  'transfer_out',
  'bank_deposit',
  'bank_withdrawal',
  'adjustment',
] as const;
export type CashMovementType = (typeof CASH_MOVEMENT_TYPES)[number];

export const TRANSACTION_STATUSES = [
  'brouillon',
  'en_validation',
  'validee',
  'comptabilisee',
  'annulee',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const INVOICE_STATUSES = [
  'brouillon',
  'validee',
  'emise',
  'partiellement_payee',
  'payee',
  'en_retard',
  'annulee',
  'avoir',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const SETTLEMENT_STATUSES = [
  'brouillon',
  'approuve',
  'partiellement_paye',
  'paye',
  'annule',
] as const;
export type SettlementStatus = (typeof SETTLEMENT_STATUSES)[number];

/** Standard paginated list response. */
export interface ListResult<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Generic API error payload. */
export interface ApiError {
  error: string;
  message?: string;
  fields?: Record<string, string>;
}
