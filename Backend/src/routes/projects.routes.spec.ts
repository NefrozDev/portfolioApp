import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';

import { getGlossaryInfoKey } from '../../../Common/constants/glossary';
import { getAppTranslations } from '../../../Common/i18n';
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
    'ophelie-boulanger',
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
  assert.equal(structuresProject.shortLabel, 'Datastructures');
  assert.ok(structuresProject.description.includes('AVL tree'));
  assert.ok(structuresProject.description.includes('DFS, BFS'));
  assert.equal(structuresProject.demoUrl, undefined);
  assert.equal(
    response.body.find((project: { id: string }) => project.id === 'semver-sage').demoUrl,
    'https://semversage.synapseengineering.dev'
  );

  const photographerProject = response.body.find(
    (project: { id: string }) => project.id === 'ophelie-boulanger'
  );

  assert.equal(photographerProject.category, 'fullstack');
  assert.equal(photographerProject.demoUrl, 'https://ophelieboulanger.com');
  // The client's repository is private: no source link.
  assert.equal(photographerProject.sourceUrl, undefined);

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
    response.body.find((project: { id: string }) => project.id === '1').title,
    'Portfolio'
  );

  // Structure names stay in English in every language.
  for (const name of ['heap', 'AVL tree', 'trie', 'LRU cache', 'union-find', 'graph']) {
    for (const id of ['synapse-structures', 'synapse-structures-angular']) {
      const project = response.body.find((candidate: { id: string }) => candidate.id === id);

      assert.ok(project.description.includes(name), `${name} was translated in ${id}`);
    }
  }

  const portfolioProject = response.body.find((project: { id: string }) => project.id === '1');

  // The accessibility standard is named for people who do not know it.
  assert.ok(portfolioProject.description.includes("norme d'accessibilité WCAG 2.2 AA"));
  assert.doesNotMatch(portfolioProject.description, /Word|docx/i);

  const ssoProject = response.body.find((project: { id: string }) => project.id === 'synapse-auth');

  assert.equal(ssoProject.title, 'SSO Synapse');
  assert.ok(ssoProject.description.includes('(SSO)'));
});

test('GET /api/projects tags each project with glossary terms explained in every language', async () => {
  const response = await request(app).get('/api/projects');
  const technologies = new Set(
    (response.body as Array<{ technologies: string[] }>).flatMap((project) => project.technologies)
  );

  for (const term of [
    'Nx',
    'Vitest',
    'OpenID Connect',
    'SSO',
    'pgvector',
    'Ollama',
    'TypeORM',
    'sharp',
    'Caddy',
    'Cloudflare',
    'SonarQube'
  ]) {
    assert.ok(technologies.has(term), `${term} is not used by any project`);
  }

  for (const technology of technologies) {
    const key = getGlossaryInfoKey(technology);

    if (!key) {
      continue;
    }

    for (const language of ['en', 'fr', 'nl', 'es', 'it', 'de']) {
      const glossary = getAppTranslations(language).app.glossary as Record<string, string>;
      const entry = glossary[key.replace('app.glossary.', '')];

      assert.ok(typeof entry === 'string' && entry.length > 0, `${key} is missing in ${language}`);
    }
  }
});
