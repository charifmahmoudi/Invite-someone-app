import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createApp } from '../app';
import { issueAccessToken } from '../auth';
import { closeDatabase, getCollections } from '../database';
import { resetE2EFixtures } from '../e2e-fixtures';
import { createSaveFailureApp } from './save-failure-app';

describe('MongoDB-backed Invite API', () => {
  let server: Server;
  let baseUrl: string;
  const tokens: Record<string, string> = {};

  const request = async (path: string, options: RequestInit = {}, userId?: string) =>
    fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'content-type': 'application/json' } : {}),
        ...(userId ? { authorization: `Bearer ${tokens[userId]}` } : {}),
        ...options.headers,
      },
    });

  before(async () => {
    for (const userId of ['profile-me', 'profile-maya', 'profile-jonas', 'profile-sofia']) {
      tokens[userId] = await issueAccessToken(userId);
    }
    server = createApp().listen(0);
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test API did not bind to TCP.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(async () => resetE2EFixtures());

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await closeDatabase();
  });

  it('rejects missing and malformed authentication', async () => {
    assert.equal((await request('/v1/data')).status, 401);
    assert.equal(
      (
        await request('/v1/data', {
          headers: { authorization: 'Bearer not-a-valid-token' },
        })
      ).status,
      401,
    );
  });

  it('authenticates the fixture account and keeps private email fields scoped', async () => {
    const login = await request('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'demo@invite.app', password: 'invite-demo' }),
    });
    assert.equal(login.status, 200);
    const session = (await login.json()) as { token: string; userId: string };
    assert.equal(session.userId, 'profile-me');

    const response = await fetch(`${baseUrl}/v1/data`, {
      headers: { authorization: `Bearer ${session.token}` },
    });
    assert.equal(response.status, 200);
    const data = (await response.json()) as { profiles: { email?: string; id: string }[] };
    assert.equal(
      data.profiles.find((profile) => profile.id === 'profile-me')?.email,
      'demo@invite.app',
    );
    assert.ok(
      data.profiles
        .filter((profile) => profile.id !== 'profile-me')
        .every((profile) => !profile.email),
    );
  });

  it('does not disclose invite-only activities to unrelated members', async () => {
    const invited = (await (await request('/v1/data', {}, 'profile-me')).json()) as {
      activities: { id: string }[];
    };
    const unrelated = (await (await request('/v1/data', {}, 'profile-jonas')).json()) as {
      activities: { id: string }[];
    };
    assert.ok(invited.activities.some((activity) => activity.id === 'activity-dumplings'));
    assert.ok(!unrelated.activities.some((activity) => activity.id === 'activity-dumplings'));
  });

  it('US-09 exposes the restricted plan only to its host and attendees', async () => {
    const load = async (userId: string) => {
      const response = await request('/v1/data', {}, userId);
      assert.equal(response.status, 200);
      const data = (await response.json()) as {
        activities: { id: string; hostId: string; attendeeIds: string[] }[];
      };
      return data.activities.find((activity) => activity.id === 'activity-restricted');
    };
    const hosted = await load('profile-maya');
    assert.equal(hosted?.hostId, 'profile-maya');
    assert.deepEqual(hosted?.attendeeIds, ['profile-maya', 'profile-jonas']);
    assert.deepEqual(await load('profile-jonas'), hosted);
    assert.equal(await load('profile-me'), undefined);
    const save = await request(
      '/v1/saved-activities/activity-restricted',
      { method: 'PUT' },
      'profile-me',
    );
    assert.equal(save.status, 403);
  });

  it('US-04 creates a single plan with the authenticated member as its first attendee', async () => {
    const draft = {
      title: 'Neighborhood coffee circle',
      description: 'Meet for a relaxed coffee and a short walk',
      startAt: new Date(Date.now() + 86_400_000).toISOString(),
      location: 'Museum cafe',
      city: 'Berlin',
      category: 'Coffee',
      capacity: 5,
      visibility: 'community',
      vibe: 'Easygoing',
    };
    const response = await request(
      '/v1/activities',
      { method: 'POST', body: JSON.stringify(draft) },
      'profile-me',
    );
    assert.equal(response.status, 201);
    const created = (await response.json()) as { id: string };
    const { activities } = await getCollections();
    const plan = await activities.findOne({ _id: created.id });
    assert.equal(plan?.hostId, 'profile-me');
    assert.deepEqual(plan?.attendeeIds, ['profile-me']);
    assert.equal(plan?.visibility, draft.visibility);
    assert.equal(await activities.countDocuments({ title: draft.title }), 1);
  });

  it('US-05 keeps a single pending invitation with the original note on repeat send', async () => {
    const invitation = {
      activityId: 'activity-games',
      receiverId: 'profile-jonas',
      message: 'Join us for a friendly game',
    };
    const send = (message: string) =>
      request(
        '/v1/invitations',
        { method: 'POST', body: JSON.stringify({ invitations: [{ ...invitation, message }] }) },
        'profile-me',
      );
    assert.equal((await send(invitation.message)).status, 201);
    const repeated = await send('A second note');
    assert.equal(repeated.status, 200);
    assert.deepEqual(await repeated.json(), []);
    const { invitations } = await getCollections();
    const sent = await invitations.find({ activeKey: 'activity-games:profile-jonas' }).toArray();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].senderId, 'profile-me');
    assert.equal(sent[0].message, invitation.message);
    assert.equal(sent[0].status, 'pending');
  });

  it('enforces host and receiver invitation permissions', async () => {
    const unauthorizedInvite = await request(
      '/v1/invitations',
      {
        method: 'POST',
        body: JSON.stringify({
          invitations: [
            { activityId: 'activity-walk', receiverId: 'profile-sofia', message: 'Join us?' },
          ],
        }),
      },
      'profile-me',
    );
    assert.equal(unauthorizedInvite.status, 403);

    const unauthorizedDecision = await request(
      '/v1/invitations/invite-walk-me',
      { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) },
      'profile-jonas',
    );
    assert.equal(unauthorizedDecision.status, 403);
  });

  it('US-06 allows only one of a competing cancellation and decline', async () => {
    const decide = (status: 'cancelled' | 'declined', actor: string) =>
      request(
        '/v1/invitations/invite-walk-me',
        { method: 'PATCH', body: JSON.stringify({ status }) },
        actor,
      );
    assert.equal((await decide('cancelled', 'profile-me')).status, 403);
    assert.equal((await decide('declined', 'profile-maya')).status, 403);
    const [cancel, decline] = await Promise.all([
      decide('cancelled', 'profile-maya'),
      decide('declined', 'profile-me'),
    ]);
    assert.deepEqual([cancel.status, decline.status].sort(), [204, 409]);
    const { invitations, activities } = await getCollections();
    const invitation = await invitations.findOne({ _id: 'invite-walk-me' });
    const activity = await activities.findOne({ _id: 'activity-walk' });
    assert.equal(invitation?.status, cancel.status === 204 ? 'cancelled' : 'declined');
    assert.equal(activity?.attendeeIds.includes('profile-me'), false);
  });

  it('US-13 rejects invitations to the host or an existing attendee', async () => {
    const invite = (receiverId: string) =>
      request(
        '/v1/invitations',
        {
          method: 'POST',
          body: JSON.stringify({
            invitations: [{ activityId: 'activity-games', receiverId, message: 'Join us?' }],
          }),
        },
        'profile-me',
      );
    assert.equal((await invite('profile-me')).status, 400);
    assert.equal((await invite('profile-emma')).status, 409);
  });

  it('accepts an invitation transactionally and only once', async () => {
    const responses = await Promise.all([
      request(
        '/v1/invitations/invite-walk-me',
        { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) },
        'profile-me',
      ),
      request(
        '/v1/invitations/invite-walk-me',
        { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) },
        'profile-me',
      ),
    ]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [204, 409]);

    const { activities, invitations } = await getCollections();
    const activity = await activities.findOne({ _id: 'activity-walk' });
    const invitation = await invitations.findOne({ _id: 'invite-walk-me' });
    assert.equal(activity?.attendeeIds.filter((id) => id === 'profile-me').length, 1);
    assert.equal(invitation?.status, 'accepted');
  });

  it('US-12 exposes only the public area and never the database search point', async () => {
    const { members } = await getCollections();
    const privatePoint: [number, number] = [13.421357, 52.541359];
    await members.updateOne(
      { _id: 'profile-jonas' },
      { $set: { mapPoint: { type: 'Point', coordinates: privatePoint } } },
    );
    for (const url of ['/v1/data', '/v1/profiles?query=Jonas']) {
      const response = await request(url, {}, 'profile-me');
      assert.equal(response.status, 200);
      type Result = { id: string; approximateLocation?: unknown };
      const body = (await response.json()) as Result[] | { profiles: Result[] };
      const people = Array.isArray(body) ? body : body.profiles;
      const jonas = people.find((person) => person.id === 'profile-jonas');
      assert.ok(jonas);
      assert.deepEqual(jonas.approximateLocation, {
        area: 'Prenzlauer Berg',
        coordinates: [13.42, 52.54],
      });
      assert.equal('mapPoint' in jonas, false);
      assert.equal('email' in jonas, false);
      for (const coordinate of privatePoint) {
        assert.equal(JSON.stringify(body).includes(String(coordinate)), false);
      }
    }
  });

  it('US-07 rejects invite-only, past and full joins and never duplicates attendance', async () => {
    const join = (id: string) =>
      request(`/v1/activities/${id}/attendees/me`, { method: 'PUT' }, 'profile-me');
    const { activities } = await getCollections();
    assert.equal((await join('activity-restricted')).status, 403);
    await activities.updateOne(
      { _id: 'activity-run' },
      { $set: { startAt: new Date(0).toISOString() } },
    );
    assert.equal((await join('activity-run')).status, 409);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await activities.updateOne(
      { _id: 'activity-run' },
      { $set: { startAt: future, capacity: 2, attendeeIds: ['profile-luis', 'profile-jonas'] } },
    );
    assert.equal((await join('activity-run')).status, 409);
    await activities.updateOne({ _id: 'activity-run' }, { $set: { capacity: 3 } });
    assert.equal((await join('activity-run')).status, 204);
    assert.equal((await join('activity-run')).status, 204);
    const activity = await activities.findOne({ _id: 'activity-run' });
    assert.deepEqual(activity?.attendeeIds, ['profile-luis', 'profile-jonas', 'profile-me']);
  });

  it('enforces community capacity under concurrent joins', async () => {
    const { activities } = await getCollections();
    await activities.updateOne(
      { _id: 'activity-run' },
      { $set: { capacity: 3, attendeeIds: ['profile-luis', 'profile-jonas'] } },
    );
    const responses = await Promise.all([
      request('/v1/activities/activity-run/attendees/me', { method: 'PUT' }, 'profile-sofia'),
      request('/v1/activities/activity-run/attendees/me', { method: 'PUT' }, 'profile-maya'),
    ]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [204, 409]);
    assert.equal((await activities.findOne({ _id: 'activity-run' }))?.attendeeIds.length, 3);
  });

  it('US-08 leaves the bookmark unchanged on a 503 and saves exactly once on retry', async () => {
    const isolated = createSaveFailureApp().listen(0, '127.0.0.1');
    try {
      await new Promise<void>((resolve, reject) => {
        isolated.once('listening', resolve);
        isolated.once('error', reject);
      });
      const address = isolated.address();
      assert.ok(address && typeof address !== 'string');
      const endpoint = `http://127.0.0.1:${address.port}/v1/saved-activities/activity-games`;
      const save = async () => {
        const response = await fetch(endpoint, {
          method: 'PUT',
          headers: { authorization: `Bearer ${tokens['profile-me']}` },
        });
        await response.text();
        return response.status;
      };
      const { savedActivities } = await getCollections();
      const filter = { userId: 'profile-me', activityId: 'activity-games' };
      assert.equal(await save(), 503);
      assert.equal(await savedActivities.countDocuments(filter), 0);
      assert.equal(await save(), 204);
      assert.equal(await save(), 204);
      assert.equal(await savedActivities.countDocuments(filter), 1);
    } finally {
      await new Promise<void>((resolve) => isolated.close(() => resolve()));
    }
  });

  it('keeps saved activities private to the authenticated member', async () => {
    assert.equal(
      (await request('/v1/saved-activities/activity-run', { method: 'PUT' }, 'profile-me')).status,
      204,
    );
    const mine = (await (await request('/v1/data', {}, 'profile-me')).json()) as {
      savedActivityIds: string[];
    };
    const theirs = (await (await request('/v1/data', {}, 'profile-maya')).json()) as {
      savedActivityIds: string[];
    };
    assert.ok(mine.savedActivityIds.includes('activity-run'));
    assert.ok(!theirs.savedActivityIds.includes('activity-run'));
  });
});
