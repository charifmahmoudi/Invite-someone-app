import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createPrivateKey } from 'node:crypto';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';

import express from 'express';
import { SignJWT } from 'jose';

import { createApp } from '../app';
import { config } from '../config';
import { closeDatabase, getCollections } from '../database';
import { resetE2EFixtures } from '../e2e-fixtures';
import { identityRouter } from '../identity-router';

// This suite runs in a dedicated process. Only the public certificate response
// is substituted; the real verifier, identity router and MongoDB writes run.
describe('US-01 managed identity API contract', () => {
  const project = 'demo-invite-ci';
  const memberEmail = 'first@invite.invalid';
  const profile = {
    name: 'Test member',
    city: 'Berlin',
    interests: ['Coffee', 'Arts'],
    availability: ['Saturday'],
    connectionGoals: ['New friends'],
  };
  const http = globalThis.fetch;
  let server: Server | undefined;
  let baseUrl: string;
  let issue: (subject: string, email: string, verified: boolean) => Promise<string>;

  before(async () => {
    assert.equal(config.nodeEnv, 'test');
    assert.equal(config.authMode, 'firebase');
    assert.equal(config.firebaseProjectId, project);
    assert.equal(config.databaseName, 'invite_identity_ci_test');
    assert.match(config.mongoUri, /^mongodb:\/\/127\.0\.0\.1:27017\//);
    await resetE2EFixtures();

    // Ephemeral keypair: neither credentials nor key files survive this process.
    const pem = execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', '-',
      '-days', '1', '-subj', '/CN=invite-ci.invalid',
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const certificate = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0];
    assert.ok(certificate);
    const key = createPrivateKey(pem);
    issue = (subject, email, verified) =>
      new SignJWT({ email, email_verified: verified, auth_time: Math.floor(Date.now() / 1000) })
        .setProtectedHeader({ alg: 'RS256', kid: 'ci' })
        .setIssuer(`https://securetoken.google.com/${project}`)
        .setAudience(project)
        .setSubject(subject)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(key);
    globalThis.fetch = async (url) => {
      assert.equal(String(url),
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
      return Response.json({ ci: certificate });
    };

    const app = express();
    app.use(express.json());
    app.use('/v1/auth', identityRouter);
    app.use(createApp());
    const listener = app.listen(0, '127.0.0.1');
    server = listener;
    await new Promise<void>((resolve, reject) => {
      listener.once('listening', resolve);
      listener.once('error', reject);
    });
    const address = listener.address();
    assert.ok(address && typeof address !== 'string');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    globalThis.fetch = http;
    const listener = server;
    if (listener?.listening) {
      await new Promise<void>((resolve, reject) =>
        listener.close((error) => (error ? reject(error) : resolve())),
      );
    }
    await closeDatabase();
  });

  const readBody = async (response: Response) =>
    (await response.json()) as { code?: string; userId?: string };

  const provision = (token: string, body = profile) =>
    http(`${baseUrl}/v1/auth/provision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });

  it('rejects compatibility password routes before creating an orphan account', async () => {
    const email = 'password@invite.invalid';
    for (const route of ['register', 'login']) {
      const response = await http(`${baseUrl}/v1/auth/${route}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...profile, email, password: 'fixture-password' }),
      });
      assert.equal(response.status, 404);
    }
    const { members } = await getCollections();
    assert.equal(await members.countDocuments({ emailNormalized: email }), 0);
  });

  it('rejects invalid sessions, unverified email and duplicate interests without writes', async () => {
    const email = 'invalid@invite.invalid';
    assert.equal((await provision('invalid')).status, 401);
    const unverified = await provision(await issue('incomplete', email, false));
    assert.equal(unverified.status, 400);
    assert.equal((await readBody(unverified)).code, 'VERIFIED_EMAIL_REQUIRED');
    const verified = await issue('incomplete', email, true);
    for (const interests of [['Arts'], ['Arts', 'Arts']]) {
      assert.equal((await provision(verified, { ...profile, interests })).status, 400);
    }
    const { members, userIdentities } = await getCollections();
    assert.equal(await members.countDocuments({ emailNormalized: email }), 0);
    assert.equal(await userIdentities.countDocuments({ providerSubject: 'incomplete' }), 0);
  });

  it('creates one member and one mapping across concurrent and repeated provisioning', async () => {
    const token = await issue('returning', memberEmail, true);
    const responses = await Promise.all([provision(token), provision(token)]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]);
    const [first, second] = await Promise.all(responses.map(readBody));
    assert.ok(first.userId);
    assert.equal(second.userId, first.userId);
    const repeated = await provision(token);
    assert.equal(repeated.status, 200);
    assert.equal((await readBody(repeated)).userId, first.userId);
    const session = await http(`${baseUrl}/v1/session`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(session.status, 200);
    assert.equal((await readBody(session)).userId, first.userId);
    const { members, userIdentities } = await getCollections();
    assert.equal(await members.countDocuments({ emailNormalized: memberEmail }), 1);
    const mappings = await userIdentities.find({ providerSubject: 'returning' }).toArray();
    assert.deepEqual(mappings.map((mapping) => mapping.userId), [first.userId]);
  });

  it('does not link a legacy member by email alone', async () => {
    const token = await issue('unmapped', 'DEMO@invite.app', true);
    const collision = await provision(token);
    assert.equal(collision.status, 409);
    assert.equal((await readBody(collision)).code, 'ACCOUNT_LINK_REQUIRED');
    const { members, userIdentities } = await getCollections();
    assert.equal(await userIdentities.countDocuments({ providerSubject: 'unmapped' }), 0);
    const existing = await members.findOne({ emailNormalized: 'demo@invite.app' });
    assert.equal(existing?._id, 'profile-me');
  });
});
