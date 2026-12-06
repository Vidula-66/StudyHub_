import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { stripDollarKeys, validateObjectIdParams, validateQuery } from '../../src/middlewares/validate.js';
import { validateLogin, validateRegister } from '../../src/validators/auth.validator.js';
import { validateCreateGroup, validateJoinGroup, validateTransferOwnership } from '../../src/validators/group.validator.js';
import {
  validateCreateReport,
  validateListAuditEventsQuery,
  validateListGroupsQuery,
  validateListReportsQuery,
  validateListUsersQuery,
  validateModerationAction,
  validateUpdateGroupInvite,
  validateUpdateUserStatus,
} from '../../src/validators/moderation.validator.js';
import { validateCreateStudyTarget, validateUpdateStudyTarget } from '../../src/validators/planner.validator.js';
import { validateCreateLinkResource, validateUpdateResource } from '../../src/validators/resource.validator.js';
import { validateCreateTask, validateUpdateTask } from '../../src/validators/task.validator.js';
import { validateUpdateProfile } from '../../src/validators/user.validator.js';

describe('Validators & Input Middleware', () => {
  it('validates registration and login payloads', () => {
    assert.equal(
      validateRegister({ name: 'Aarav Sharma', email: 'aarav@campus.edu.in', password: 'password123' }).length,
      0
    );
    const badReg = validateRegister({ name: 'A', email: 'invalid', password: 'short' });
    assert.equal(badReg.length, 3);

    assert.equal(validateLogin({ email: 'aarav@campus.edu.in', password: 'secret' }).length, 0);
    assert.equal(validateLogin({ email: 'bad', password: '123' }).length, 2);
  });

  it('validates user profile, group, task, resource, planner, and moderation inputs', () => {
    assert.equal(validateUpdateProfile({ theme: 'dark', onboardingCompleted: true }).length, 0);
    assert.equal(validateUpdateProfile({ theme: 'neon', onboardingCompleted: 'yes' }).length, 2);

    assert.equal(validateCreateGroup({ name: 'CS301 Algorithms', courseCode: 'CS301' }).length, 0);
    assert.equal(validateCreateGroup({ name: 'ab' }).length, 1);
    assert.equal(validateJoinGroup({ inviteCode: 'CS301-AVL9' }).length, 0);
    assert.equal(validateJoinGroup({ inviteCode: 'ab' }).length, 1);
    assert.equal(validateTransferOwnership({ newOwnerId: '507f1f77bcf86cd799439011' }).length, 0);
    assert.equal(validateTransferOwnership({ newOwnerId: 'bad-id' }).length, 1);

    assert.equal(validateCreateTask({ title: 'Revise trees', dueDate: '10 Dec 2026' }).length, 0);
    assert.equal(validateCreateTask({ title: '', assigneeId: 'bad-id' }).length, 2);
    assert.equal(validateUpdateTask({ status: 'completed', dueDate: '12 Dec 2026' }).length, 0);
    assert.equal(validateUpdateTask({ status: 'done', dueDate: '' }).length, 2);

    assert.equal(validateCreateLinkResource({ title: 'Notes', urlOrRef: 'https://example.com/notes' }, false).length, 0);
    assert.equal(validateCreateLinkResource({ title: 'Notes', urlOrRef: 'ftp://example.com' }, false).length, 1);
    assert.equal(validateUpdateResource({ urlOrRef: 'javascript:alert(1)' }).length, 1);

    assert.equal(
      validateCreateStudyTarget({
        subject: 'DBMS',
        title: 'BCNF sheet',
        plannedMinutes: 45,
        targetDate: '2026-12-04',
      }).length,
      0
    );
    assert.equal(
      validateCreateStudyTarget({
        subject: '',
        title: 'BCNF',
        plannedMinutes: 45.5,
        targetDate: '04-12-2026',
      }).length,
      3
    );
    assert.equal(validateUpdateStudyTarget({ plannedMinutes: 3, completed: 'true' }).length, 2);

    assert.equal(
      validateCreateReport({
        title: 'Broken link in DBMS folder',
        category: 'broken_link',
        groupId: '507f1f77bcf86cd799439011',
      }).length,
      0
    );
    assert.equal(validateModerationAction({ action: 'Revoke invite', reason: 'Leaked code' }).length, 0);
    assert.equal(validateModerationAction({ action: 'Delete everything', reason: 'x' }).length, 2);

    assert.equal(
      validateListReportsQuery({ status: 'open', category: 'broken_link', q: 'RPT-105', page: '2', limit: '25' })
        .length,
      0
    );
    assert.equal(
      validateListReportsQuery({ status: 'archived', category: 'spam', page: '0', limit: '200', q: 'x'.repeat(101) })
        .length,
      5
    );
    assert.equal(validateListAuditEventsQuery({ range: '30d', q: 'ops@studyhub', page: '1', limit: '10' }).length, 0);
    assert.equal(validateListAuditEventsQuery({ range: '1y', page: 'abc', limit: '-5' }).length, 3);

    assert.equal(
      validateListUsersQuery({ status: 'pending_deletion', role: 'student', q: 'priya', page: '1', limit: '10' }).length,
      0
    );
    assert.equal(validateListUsersQuery({ status: 'deleted', role: 'superadmin', page: '0' }).length, 3);
    assert.equal(validateUpdateUserStatus({ status: 'suspended', reason: 'Repeated spam uploads' }).length, 0);
    assert.equal(validateUpdateUserStatus({ status: 'pending_deletion', reason: 'x' }).length, 2);

    assert.equal(
      validateListGroupsQuery({ status: 'active', inviteRevoked: 'false', q: 'CS301', page: '1', limit: '10' }).length,
      0
    );
    assert.equal(validateListGroupsQuery({ status: 'deleted', inviteRevoked: 'maybe', page: '0' }).length, 3);
    assert.equal(validateUpdateGroupInvite({ inviteRevoked: true, reason: 'Leaked invite on public chat' }).length, 0);
    assert.equal(validateUpdateGroupInvite({ inviteRevoked: 'yes', reason: 'x' }).length, 2);
  });

  it('validates ObjectId params, query middleware, and strips $-prefixed keys', () => {
    let queryErr = null;
    validateQuery(validateListReportsQuery)({ query: { status: 'bogus' } }, {}, (err) => {
      queryErr = err;
    });
    assert.equal(queryErr.statusCode, 422);
    assert.equal(queryErr.code, 'VALIDATION_ERROR');
    let forwardedErr = null;
    const badReq = { params: { groupId: 'not-an-object-id' } };
    validateObjectIdParams('groupId')(badReq, {}, (err) => {
      forwardedErr = err;
    });
    assert.equal(forwardedErr.statusCode, 400);
    assert.equal(forwardedErr.code, 'BAD_REQUEST');

    const req = {
      body: { email: 'user@campus.edu.in', $gt: '', nested: { $ne: 'x', ok: 1 } },
      query: { $where: '1===1', q: 'notes' },
    };
    stripDollarKeys(req, {}, () => {});
    assert.deepEqual(req.body, { email: 'user@campus.edu.in', nested: { ok: 1 } });
    assert.deepEqual(req.query, { q: 'notes' });
  });
});
