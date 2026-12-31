import express from 'express';

import { createApp } from '../app';
import { authenticatedUserId, requireAuthentication } from '../auth';
import { config } from '../config';
import { e2eRouter } from '../e2e-router';

// Test entry point only. Never mount this middleware in the production server.
export function createSaveFailureApp() {
  if (config.nodeEnv !== 'test' || !/(^|[_-])(e2e|test)([_-]|$)/i.test(config.databaseName)) {
    throw new Error('Save failure tests require a disposable test database.');
  }
  const app = express();
  let failNextSave = true;
  app.post('/v1/e2e/reset', (_request, response, next) => {
    response.once('finish', () => {
      if (response.statusCode === 200) failNextSave = true;
    });
    next();
  });
  app.use('/v1/e2e', express.json({ limit: '256kb' }), e2eRouter);
  app.put(
    '/v1/saved-activities/activity-games',
    requireAuthentication,
    (_request, response, next) => {
      if (!failNextSave || authenticatedUserId(response) !== 'profile-me') {
        next();
        return;
      }
      failNextSave = false;
      response.status(503).json({ message: 'Saving is temporarily unavailable.' });
    },
  );
  app.use(createApp());
  return app;
}
