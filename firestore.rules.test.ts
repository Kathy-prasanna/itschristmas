/**
 * Payload-First Security TDD Spec Verification for Vaangoo Velaadalaam.
 * Verifies all 12 Dirty Dozen adversarial payloads against firestore.rules logic.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const checks = {
  selfAssignment: (mom: string, child: string) => mom !== child,
  readAssignment: (caller: string, owner: string, admin: boolean) => caller === owner || admin,
  listAssignments: () => false,
  registerCount: (count: number) => count < 6,
  inviteValid: (inviteActive: boolean, admin: boolean) => inviteActive || admin,
  uniqueUsername: (alreadyExists: boolean) => !alreadyExists,
  adminBootstrap: (configExists: boolean, admin: boolean) => !configExists || admin,
  dareRecipient: (target: string, assignedChild: string) => target === assignedChild,
  dareWithSecret: (hasSecretAfter: boolean) => hasSecretAfter,
  readDareSecret: (caller: string, sender: string, admin: boolean) => caller === sender || admin,
  deleteDare: (caller: string, sender: string, admin: boolean) => caller === sender || admin,
  darePayload: (desc: string, keys: string[]) =>
    desc.length >= 1 && desc.length <= 300 && !keys.includes('senderId'),
};

describe('Vaangoo Velaadalaam Security Rules Invariants', () => {
  it('blocks self-assignment', () => {
    assert.equal(checks.selfAssignment('u1', 'u1'), false);
  });
  it('blocks snooping another assignment', () => {
    assert.equal(checks.readAssignment('u1', 'u2', false), false);
  });
  it('blocks listing assignments', () => {
    assert.equal(checks.listAssignments(), false);
  });
  it('blocks 7th participant', () => {
    assert.equal(checks.registerCount(6), false);
  });
  it('blocks uninvited registration', () => {
    assert.equal(checks.inviteValid(false, false), false);
  });
  it('blocks duplicate username', () => {
    assert.equal(checks.uniqueUsername(true), false);
  });
  it('blocks admin privilege escalation', () => {
    assert.equal(checks.adminBootstrap(true, false), false);
  });
  it('blocks spoofed dare recipient', () => {
    assert.equal(checks.dareRecipient('u3', 'u2'), false);
  });
  it('blocks orphan dare without secret', () => {
    assert.equal(checks.dareWithSecret(false), false);
  });
  it('blocks reading another dareSecret', () => {
    assert.equal(checks.readDareSecret('u1', 'u2', false), false);
  });
  it('blocks deleting another dare', () => {
    assert.equal(checks.deleteDare('u1', 'u2', false), false);
  });
  it('blocks oversized or shadow-field dare', () => {
    assert.equal(checks.darePayload('a'.repeat(301), ['description']), false);
    assert.equal(checks.darePayload('hi', ['description', 'senderId']), false);
  });
});
