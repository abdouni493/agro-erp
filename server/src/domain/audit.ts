import { run } from '../db/connection.js';

export interface AuditInput {
  actorId?: number | null;
  actorName?: string | null;
  action: string;
  module?: string;
  entity?: string;
  entityId?: number | null;
  reference?: string | null;
  summary?: string;
  metadata?: unknown;
}

/** Append an immutable audit record. Credentials/tokens must never be passed. */
export async function audit(input: AuditInput): Promise<void> {
  await run(
    `INSERT INTO audit_log (actor_id, actor_name, action, module, entity, entity_id, reference, summary, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.actorId ?? null,
      input.actorName ?? null,
      input.action,
      input.module ?? null,
      input.entity ?? null,
      input.entityId ?? null,
      input.reference ?? null,
      input.summary ?? null,
      input.metadata ? JSON.stringify(input.metadata) : null,
    ],
  );
}
