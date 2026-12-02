import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';

import { app } from '../../app';

test('GET /api/projects should return a project list', async () => {
  const response = await request(app).get('/api/projects');

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.ok(response.body.length > 0);

  const firstProject = response.body[0];

  assert.equal(typeof firstProject.id, 'string');
  assert.equal(typeof firstProject.title, 'string');
  assert.equal(typeof firstProject.shortLabel, 'string');
  assert.equal(typeof firstProject.category, 'string');
  assert.equal(typeof firstProject.description, 'string');
  assert.ok(Array.isArray(firstProject.technologies));
  assert.ok(Array.isArray(firstProject.tags));
  assert.ok(firstProject.tags.length > 0);

  const ids = response.body.map((project: { id: string }) => project.id);

  assert.deepEqual(ids, [
    'semver-sage',
    'plano',
    'synapse-auth',
    'synapse-structures',
    'synapse-structures-angular',
    '1'
  ]);

  const structuresProject = response.body.find(
    (project: { id: string }) => project.id === 'synapse-structures'
  );

  assert.equal(structuresProject.category, 'backend');
  assert.ok(structuresProject.description.includes('DFS, BFS'));
  assert.equal(structuresProject.demoUrl, undefined);

  for (const project of response.body as Array<{ sourceUrl?: string; demoUrl?: string }>) {
    for (const url of [project.sourceUrl, project.demoUrl].filter(Boolean)) {
      assert.match(url as string, /^https:\/\//);
    }
  }
});

test('GET /api/projects should return localized projects', async () => {
  const response = await request(app).get('/api/projects?lang=fr');

  assert.equal(response.status, 200);
  assert.equal(
    response.body.find((project: { id: string }) => project.id === '1').description,
    'Application de portfolio personnelle construite avec Angular et Node.js.'
  );
});
