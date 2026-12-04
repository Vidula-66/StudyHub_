import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createInMemoryAppDeps } from './helpers/inMemoryStore.js';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../../src/app.js');
const { env } = await import('../../src/config/env.js');
const { getLocalIsoDate } = await import('../../src/utils/date.js');

describe('StudyHub REST API Integration', () => {
  let server;
  let baseUrl;
  let deps;
  let tempUploadDir;
  let prevUploadDir;

  before(async () => {
    prevUploadDir = env.uploadDir;
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'studyhub-api-uploads-'));
    env.uploadDir = tempUploadDir;

    deps = createInMemoryAppDeps();
    const app = createApp(deps);
    server = app.listen(0);
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    env.uploadDir = prevUploadDir;
    await fs.rm(tempUploadDir, { recursive: true, force: true });
  });

  async function api(routePath, { method = 'GET', token, body, headers = {} } = {}) {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    let payload = body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${baseUrl}${routePath}`, { method, headers: reqHeaders, body: payload });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, headers: res.headers, data };
  }

  it('serves health endpoint and rejects unauthenticated protected requests', async () => {
    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.success, true);
    assert.equal(health.data.data.status, 'ok');
    assert.equal(health.data.data.database, 'connected');

    const unauth = await api('/groups');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.data.code, 'UNAUTHORIZED');
  });

  it('exercises full auth, profile, groups, tasks, resources, planner, gamification, and admin moderation flows', async () => {
    // 1. Register two students + promote one admin in store
    const regA = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Aarav Sharma', email: 'aarav@campus.edu.in', password: 'password123', $gt: 'ignored' },
    });
    assert.equal(regA.status, 201);
    const tokenA = regA.data.data.token;
    const userA = regA.data.data.user;
    assert.equal(userA.role, 'student');

    const regDup = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Aarav Dup', email: 'aarav@campus.edu.in', password: 'password123' },
    });
    assert.equal(regDup.status, 409);

    const regB = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Priya Nair', email: 'priya@campus.edu.in', password: 'password123' },
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.data.data.token;
    const userB = regB.data.data.user;

    const regAdmin = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Pilot Ops', email: 'ops@studyhub.edu.in', password: 'adminpassword' },
    });
    const tokenAdmin = regAdmin.data.data.token;
    deps.store.users.get(regAdmin.data.data.user.id).role = 'admin';

    // Login, /auth/me, /users/me
    const badLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'aarav@campus.edu.in', password: 'wrongpassword' },
    });
    assert.equal(badLogin.status, 401);

    const meRes = await api('/auth/me', { token: tokenA });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.data.user.email, 'aarav@campus.edu.in');

    const patchProfile = await api('/users/me', {
      method: 'PATCH',
      token: tokenA,
      body: { theme: 'dark' },
    });
    assert.equal(patchProfile.status, 200);
    assert.equal(patchProfile.data.data.user.theme, 'dark');
    assert.equal(patchProfile.data.data.user.onboardingCompleted, false);

    // 2. Groups + private isolation + invites
    const createGroup = await api('/groups', {
      method: 'POST',
      token: tokenA,
      body: { name: 'CS301 Data Structures', courseCode: 'CS-301' },
    });
    assert.equal(createGroup.status, 201);
    const group = createGroup.data.data.group;

    // Non-member blocked from private group
    const nonMemberGet = await api(`/groups/${group.id}`, { token: tokenB });
    assert.equal(nonMemberGet.status, 403);

    // Invalid ObjectId -> 400
    const badId = await api('/groups/not-an-id', { token: tokenA });
    assert.equal(badId.status, 400);

    // Join via invite code + idempotency
    const joinB = await api('/groups/join', {
      method: 'POST',
      token: tokenB,
      body: { inviteCode: group.inviteCode },
    });
    assert.equal(joinB.status, 200);
    assert.equal(joinB.data.data.alreadyMember, false);

    const joinAgain = await api('/groups/join', {
      method: 'POST',
      token: tokenB,
      body: { inviteCode: group.inviteCode },
    });
    assert.equal(joinAgain.status, 200);
    assert.equal(joinAgain.data.data.alreadyMember, true);

    // Non-owner cannot rotate invite
    const nonOwnerRotate = await api(`/groups/${group.id}/invite/rotate`, { method: 'POST', token: tokenB });
    assert.equal(nonOwnerRotate.status, 403);

    // Owner cannot request deletion while group has >1 member
    const blockedDelete = await api('/users/me/deletion-request', { method: 'POST', token: tokenA });
    assert.equal(blockedDelete.status, 409);

    // 3. Tasks + points
    const badAssigneeTask = await api(`/groups/${group.id}/tasks`, {
      method: 'POST',
      token: tokenA,
      body: { title: 'Invalid assignee', assigneeId: regAdmin.data.data.user.id },
    });
    assert.equal(badAssigneeTask.status, 400);

    const createTask = await api(`/groups/${group.id}/tasks`, {
      method: 'POST',
      token: tokenA,
      body: { title: 'Review AVL Trees', assigneeId: userB.id, dueDate: '12 Dec 2026' },
    });
    assert.equal(createTask.status, 201);
    const taskId = createTask.data.data.task.id;

    const assignedB = await api('/tasks/assigned', { token: tokenB });
    assert.equal(assignedB.status, 200);
    assert.equal(assignedB.data.data.tasks.length, 1);

    const toggleTask = await api(`/groups/${group.id}/tasks/${taskId}/toggle`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(toggleTask.status, 200);
    assert.equal(toggleTask.data.data.task.status, 'completed');
    assert.equal(toggleTask.data.data.pointsDelta, 30);

    // Non-creator / non-owner cannot delete task
    const forbidTaskDel = await api(`/groups/${group.id}/tasks/${taskId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(forbidTaskDel.status, 403);

    // 4. Resources (link + multipart upload + download + rejection)
    const linkRes = await api(`/groups/${group.id}/resources`, {
      method: 'POST',
      token: tokenB,
      body: { title: 'MIT OCW Notes', type: 'link', urlOrRef: 'https://ocw.mit.edu/6.006' },
    });
    assert.equal(linkRes.status, 201);

    const form = new FormData();
    form.append('title', 'Lecture 5 Diagram');
    form.append('file', new Blob(['%PDF-1.4\n%test'], { type: 'application/pdf' }), 'lecture5.pdf');
    const uploadRes = await api(`/groups/${group.id}/resources`, {
      method: 'POST',
      token: tokenA,
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadedId = uploadRes.data.data.resource.id;

    const dlRes = await api(`/groups/${group.id}/resources/${uploadedId}/download`, { token: tokenB });
    assert.equal(dlRes.status, 200);
    assert.equal(dlRes.headers.get('x-content-type-options'), 'nosniff');
    assert.match(dlRes.headers.get('content-disposition') || '', /Lecture 5 Diagram\.pdf/);

    const badForm = new FormData();
    badForm.append('title', 'Bad script');
    badForm.append('file', new Blob(['bad'], { type: 'application/x-msdownload' }), 'malware.exe');
    const rejectedUpload = await api(`/groups/${group.id}/resources`, {
      method: 'POST',
      token: tokenA,
      body: badForm,
    });
    assert.equal(rejectedUpload.status, 422);

    // 5. Planner & Gamification
    const createTarget = await api('/planner/targets', {
      method: 'POST',
      token: tokenB,
      body: { subject: 'CS-301', title: 'Practice heaps', plannedMinutes: 40, targetDate: getLocalIsoDate(0) },
    });
    assert.equal(createTarget.status, 201);
    const targetId = createTarget.data.data.target.id;

    // Cross-user target modification blocked
    const forbidTarget = await api(`/planner/targets/${targetId}/toggle`, {
      method: 'POST',
      token: tokenA,
    });
    assert.equal(forbidTarget.status, 403);

    const toggleTarget = await api(`/planner/targets/${targetId}/toggle`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(toggleTarget.status, 200);
    assert.equal(toggleTarget.data.data.pointsDelta, 20);

    const gamSummary = await api('/gamification/summary', { token: tokenB });
    assert.equal(gamSummary.status, 200);
    assert.equal(gamSummary.data.data.totalPoints, 50); // 30 task + 20 target
    assert.equal(gamSummary.data.data.streak.currentStreak, 1);

    // 6. Group activities
    const acts = await api(`/groups/${group.id}/activities`, { token: tokenA });
    assert.equal(acts.status, 200);
    assert.ok(acts.data.data.activities.length >= 4);

    // 7. Reports & Admin Moderation
    const studentOverview = await api('/admin/overview', { token: tokenA });
    assert.equal(studentOverview.status, 403);

    const submitRep = await api('/reports', {
      method: 'POST',
      token: tokenB,
      body: {
        groupId: group.id,
        resourceId: uploadedId,
        title: 'Flagged PDF for review',
        category: 'inappropriate_content',
      },
    });
    assert.equal(submitRep.status, 201);
    const reportId = submitRep.data.data.report.id;

    const overview = await api('/admin/overview', { token: tokenAdmin });
    assert.equal(overview.status, 200);
    assert.equal(overview.data.data.metrics.wasgCount, 1);
    assert.equal(overview.data.data.metrics.openReportsCount, 1);

    const badAction = await api(`/admin/reports/${reportId}/action`, {
      method: 'POST',
      token: tokenAdmin,
      body: { action: 'Remove resource', reason: '' },
    });
    assert.equal(badAction.status, 422);

    const modAction = await api(`/admin/reports/${reportId}/action`, {
      method: 'POST',
      token: tokenAdmin,
      body: { action: 'Remove resource', reason: 'Confirmed policy violation' },
    });
    assert.equal(modAction.status, 200);
    assert.equal(modAction.data.data.report.status, 'resolved');

    // Removed resource is no longer downloadable
    const dlAfterDelete = await api(`/groups/${group.id}/resources/${uploadedId}/download`, { token: tokenA });
    assert.equal(dlAfterDelete.status, 404);
  });
});
