import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAllowedOrigins,
  getCronSecret,
  getTrustProxyHops,
  minimumCronSecretLength,
  productionOrigins,
} from '../../config/env';

test('allows both Synapse Engineering production origins by default', () => {
  assert.deepEqual(getAllowedOrigins(), productionOrigins);
});

test('adds configured origins and removes duplicates', () => {
  assert.deepEqual(
    getAllowedOrigins(
      ' http://localhost:4200, https://synapseengineering.dev, '
    ),
    [...productionOrigins, 'http://localhost:4200']
  );
});

test('trusts one proxy on Vercel and none elsewhere by default', () => {
  assert.equal(getTrustProxyHops(undefined, true), 1);
  assert.equal(getTrustProxyHops(undefined, false), 0);
  assert.equal(getTrustProxyHops('not-a-number', false), 0);
});

test('uses the configured number of trusted proxies', () => {
  assert.equal(getTrustProxyHops('2', false), 2);
  assert.equal(getTrustProxyHops('0', true), 0);
});

test('keeps a cron secret long enough not to be guessed, without spaces around it', () => {
  const secret = 'x'.repeat(minimumCronSecretLength);

  assert.equal(minimumCronSecretLength, 16);
  assert.equal(getCronSecret(secret), secret);
  assert.equal(getCronSecret(`  ${secret}\n`), secret);
});

test('treats a missing, blank or short cron secret as not configured', () => {
  assert.equal(getCronSecret(), undefined);
  assert.equal(getCronSecret('   '), undefined);
  assert.equal(getCronSecret('x'.repeat(minimumCronSecretLength - 1)), undefined);
  // Spaces do not count towards the length.
  assert.equal(getCronSecret(` ${'x'.repeat(minimumCronSecretLength - 1)} `), undefined);
});
