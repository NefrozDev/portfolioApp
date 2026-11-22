import { timingSafeEqual } from 'node:crypto';
import { Request, Router } from 'express';

import { env } from '../../config/env';
import {
  ContactRepository,
  ContactRepositoryConfigurationError,
  contactRepository
} from '../services/contact-repository';

// The path Vercel Cron calls every day (see vercel.json).
const purgeContactMessagesPath = '/purge-contact-messages';

/**
 * Compares in constant time, so the response time does not reveal how much
 * of the secret a guess got right. Only the length can leak, which is fine.
 */
function isAuthorized(request: Request, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.get('authorization') ?? '');

  return received.length === expected.length && timingSafeEqual(received, expected);
}

interface MaintenanceRouterDependencies {
  repository?: Pick<ContactRepository, 'purgeExpired'>;
  getCronSecret?: () => string | undefined;
}

/**
 * Scheduled jobs, called by Vercel Cron rather than by visitors. Each one is
 * safe to run twice: Vercel may deliver a run more than once, or skip one.
 */
function createMaintenanceRouter(dependencies: MaintenanceRouterDependencies = {}) {
  const maintenanceRouter = Router();
  const repository = dependencies.repository ?? contactRepository;
  const getCronSecret = dependencies.getCronSecret ?? (() => env.cronSecret);

  maintenanceRouter.get(purgeContactMessagesPath, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const secret = getCronSecret();

    if (!secret) {
      console.error(
        'Maintenance route: set CRON_SECRET (16 characters or more) to run the purge.'
      );
      res.status(503).json({ message: 'Maintenance is not configured.' });

      return;
    }

    if (!isAuthorized(req, secret)) {
      res.status(401).json({ message: 'Unauthorized.' });

      return;
    }

    try {
      const deleted = await repository.purgeExpired();

      console.log(`Maintenance route: purged ${deleted} expired contact message(s).`);
      res.status(200).json({ deleted });
    } catch (error) {
      const isConfigurationError = error instanceof ContactRepositoryConfigurationError;

      console.error(
        isConfigurationError
          ? 'Maintenance route: contact storage is not configured.'
          : 'Maintenance route: contact message purge failed.',
        error
      );
      res.status(isConfigurationError ? 503 : 502).json({
        message: 'The purge failed.'
      });
    }
  });

  return maintenanceRouter;
}

export { createMaintenanceRouter, purgeContactMessagesPath };
