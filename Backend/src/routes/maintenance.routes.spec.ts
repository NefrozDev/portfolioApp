import assert from 'node:assert/strict';
import test, { TestContext } from 'node:test';
import request from 'supertest';

import { createApp } from '../../app';
import {
  ContactRepository,
  ContactRepositoryConfigurationError
} from '../services/contact-repository';

const PATH = '/api/maintenance/purge-contact-messages';
const SECRET = 'a-cron-secret-of-32-characters!!';

/** A repository that counts purges and fails the test if anything else runs. */
function createRepository(purgeExpired: () => Promise<number> = async () => 0) {
  const calls = { purge: 0 };
  const unexpected = async (): Promise<never> => {
    throw new Error('Only the purge may run.');
  };
  const repository: ContactRepository = {
    create: unexpected,
    markEmailSent: unexpected,
    purgeExpired: async () => {
      calls.purge += 1;
      return purgeExpired();
    }
  };

  return { repository, calls };
}

function createTestApp(
  repository: ContactRepository,
  getCronSecret: () => string | undefined = () => SECRET
) {
  return createApp({
    contactRepository: repository,
    deliverContactMessage: async () => {
      throw new Error('No e-mail may be sent.');
    },
    getCronSecret
  });
}

/** Silences console.error for the test, and returns what it was given. */
function captureErrors(context: TestContext): unknown[][] {
  const errors: unknown[][] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args);
  };
  context.after(() => {
    console.error = originalError;
  });

  return errors;
}

/** Silences console.log for the test, and returns what it was given. */
function silenceLogs(context: TestContext): string[] {
  const logs: string[] = [];
  const originalLog = console.log;
  console.log = (message: string) => {
    logs.push(message);
  };
  context.after(() => {
    console.log = originalLog;
  });

  return logs;
}

test('GET purge-contact-messages deletes expired messages for Vercel Cron', async (context) => {
  const logs = silenceLogs(context);
  const { repository, calls } = createRepository(async () => 4);

  const response = await request(createTestApp(repository))
    .get(PATH)
    .set('Authorization', `Bearer ${SECRET}`);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { deleted: 4 });
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(calls.purge, 1);
  assert.deepEqual(logs, ['Maintenance route: purged 4 expired contact message(s).']);
});

test('GET purge-contact-messages is safe to run again', async (context) => {
  silenceLogs(context);
  const remaining = [2, 0];
  const { repository, calls } = createRepository(async () => remaining.shift() ?? 0);
  const app = createTestApp(repository);

  const first = await request(app).get(PATH).set('Authorization', `Bearer ${SECRET}`);
  const second = await request(app).get(PATH).set('Authorization', `Bearer ${SECRET}`);

  assert.deepEqual(first.body, { deleted: 2 });
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, { deleted: 0 });
  assert.equal(calls.purge, 2);
});

test('GET purge-contact-messages refuses callers without the cron secret', async () => {
  const { repository, calls } = createRepository();
  const app = createTestApp(repository);

  for (const authorization of [
    undefined,
    '',
    SECRET,
    `Basic ${SECRET}`,
    `Bearer ${SECRET.slice(0, -1)}`,
    `Bearer ${SECRET}x`,
    `Bearer ${SECRET.slice(0, -1)}?`,
    `bearer ${SECRET}`
  ]) {
    const call = request(app).get(PATH);
    const response = authorization === undefined
      ? await call
      : await call.set('Authorization', authorization);

    assert.equal(response.status, 401, `Authorization: ${authorization}`);
    assert.deepEqual(response.body, { message: 'Unauthorized.' });
  }
  assert.equal(calls.purge, 0);
});

test('GET purge-contact-messages runs nothing until a cron secret is configured', async (context) => {
  const errors = captureErrors(context);
  const { repository, calls } = createRepository();
  const app = createTestApp(repository, () => undefined);

  // Not even an empty or "undefined" bearer gets through.
  for (const authorization of ['Bearer ', 'Bearer undefined']) {
    const response = await request(app).get(PATH).set('Authorization', authorization);

    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { message: 'Maintenance is not configured.' });
  }
  assert.equal(calls.purge, 0);
  assert.match(String(errors[0]?.[0]), /set CRON_SECRET/);
});

test('GET purge-contact-messages reports a missing database as unavailable', async (context) => {
  const errors = captureErrors(context);
  const { repository } = createRepository(async () => {
    throw new ContactRepositoryConfigurationError('Set DATABASE_URL.');
  });

  const response = await request(createTestApp(repository))
    .get(PATH)
    .set('Authorization', `Bearer ${SECRET}`);

  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { message: 'The purge failed.' });
  assert.match(String(errors[0]?.[0]), /contact storage is not configured/);
});

test('GET purge-contact-messages reports a failed purge without its details', async (context) => {
  const errors = captureErrors(context);
  const { repository } = createRepository(async () => {
    throw new Error('connection to db.internal:5432 lost');
  });

  const response = await request(createTestApp(repository))
    .get(PATH)
    .set('Authorization', `Bearer ${SECRET}`);

  assert.equal(response.status, 502);
  assert.deepEqual(response.body, { message: 'The purge failed.' });
  assert.doesNotMatch(response.text, /db\.internal/);
  assert.match(String(errors[0]?.[0]), /contact message purge failed/);
  assert.match(String(errors[0]?.[1]), /connection to db\.internal/);
});

test('POST purge-contact-messages is not a route', async () => {
  const { repository, calls } = createRepository();

  const response = await request(createTestApp(repository))
    .post(PATH)
    .set('Authorization', `Bearer ${SECRET}`);

  assert.equal(response.status, 404);
  assert.equal(calls.purge, 0);
});
