import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CONTACT_RETENTION_YEARS,
  ContactRepositoryConfigurationError,
  createContactRepository
} from './contact-repository';

/** A database that records every query and answers with the given rows. */
function recordingClient(answer: (query: string) => unknown[] = () => []) {
  const queries: Array<{ query: string; parameters?: unknown[] }> = [];

  return {
    queries,
    client: {
      query: async (query: string, parameters?: unknown[]) => {
        queries.push({ query, parameters });
        return answer(query);
      }
    }
  };
}

test('contact repository prepares its schema and stores contact details', async () => {
  const queries: Array<{ query: string; parameters?: unknown[] }> = [];
  const repository = createContactRepository(() => ({
    query: async (query, parameters) => {
      queries.push({ query, parameters });
      return query.includes('RETURNING id') ? [{ id: 'stored-id' }] : [];
    }
  }));

  const id = await repository.create({
    contact: {
      name: 'Test User',
      email: 'test@example.com',
      message: 'Hello from test.'
    },
    ipHash: 'a'.repeat(64)
  });

  assert.equal(typeof id, 'string');
  assert.match(queries[0].query, /CREATE TABLE IF NOT EXISTS contact_messages/);
  assert.match(queries[1].query, /CREATE INDEX IF NOT EXISTS/);
  assert.match(queries[2].query, /INSERT INTO contact_messages/);
  assert.match(queries[2].query, /\$6::CHAR\(64\) IS NULL/);
  assert.match(queries[2].query, /ip_hash = \$6::CHAR\(64\)/);
  assert.equal(queries[2].parameters?.[1], 'Test User');
  assert.equal(queries[2].parameters?.[5], 'a'.repeat(64));
});

test('contact repository rejects a submission when the database limit is reached', async () => {
  const repository = createContactRepository(() => ({
    query: async (query) => query.includes('RETURNING id') ? [] : []
  }));

  await assert.rejects(
    repository.create({
      contact: { name: 'Test User', message: 'Hello from test.' },
      ipHash: 'b'.repeat(64)
    }),
    /rate limit exceeded/
  );
});

test('contact repository marks successful email delivery', async () => {
  const queries: string[] = [];
  const repository = createContactRepository(() => ({
    query: async (query) => {
      queries.push(query);
      return [];
    }
  }));

  await repository.markEmailSent('19d719d6-14b4-4a20-a087-1046242e2430');

  assert.match(queries[2], /email_sent_at = NOW\(\)/);
});

test('contact repository keeps contact messages three years, as the privacy policy says', () => {
  assert.equal(CONTACT_RETENTION_YEARS, 3);
});

test('contact repository purges the messages older than the retention period', async () => {
  const { client, queries } = recordingClient((query) => (
    query.includes('DELETE FROM') ? [{ id: 'old-1' }, { id: 'old-2' }] : []
  ));
  const repository = createContactRepository(() => client);

  const deleted = await repository.purgeExpired();

  assert.equal(deleted, 2);
  assert.equal(queries.length, 3);
  assert.match(queries[0].query, /CREATE TABLE IF NOT EXISTS contact_messages/);
  assert.match(queries[1].query, /CREATE INDEX IF NOT EXISTS/);
  assert.match(queries[2].query, /DELETE FROM contact_messages/);
  assert.match(
    queries[2].query,
    /WHERE created_at < NOW\(\) - \(\$1 \* INTERVAL '1 year'\)/
  );
  assert.deepEqual(queries[2].parameters, [3]);
});

test('contact repository reports zero when no message has expired', async () => {
  const { client, queries } = recordingClient();
  const repository = createContactRepository(() => client);

  assert.equal(await repository.purgeExpired(), 0);
  // Deleting is all it does: nothing is inserted or changed.
  assert.equal(
    queries.filter(({ query }) => /INSERT|UPDATE/.test(query)).length,
    0
  );
});

test('contact repository prepares the schema once for submissions and purges', async () => {
  const { client, queries } = recordingClient((query) => (
    query.includes('RETURNING id') && query.includes('INSERT') ? [{ id: 'stored-id' }] : []
  ));
  const repository = createContactRepository(() => client);

  await repository.create({ contact: { name: 'Test User', message: 'Hello.' } });
  await repository.purgeExpired();
  await repository.purgeExpired();

  assert.equal(
    queries.filter(({ query }) => query.includes('CREATE TABLE')).length,
    1
  );
  assert.equal(
    queries.filter(({ query }) => query.includes('DELETE FROM')).length,
    2
  );
});

test('contact repository lets a failed purge reach its caller', async () => {
  const repository = createContactRepository(() => ({
    query: async (query) => {
      if (query.includes('DELETE FROM')) {
        throw new Error('connection lost');
      }
      return [];
    }
  }));

  await assert.rejects(repository.purgeExpired(), /connection lost/);
});

test('contact repository refuses to purge without a configured database', async () => {
  const originalDatabaseUrl = process.env['DATABASE_URL'];
  delete process.env['DATABASE_URL'];

  try {
    await assert.rejects(
      createContactRepository().purgeExpired(),
      ContactRepositoryConfigurationError
    );
  } finally {
    if (originalDatabaseUrl !== undefined) {
      process.env['DATABASE_URL'] = originalDatabaseUrl;
    }
  }
});
