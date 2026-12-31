import { config } from '../config';
import { assertSafeE2EFixtureConfig } from '../e2e-fixtures';
import { createSaveFailureApp } from './save-failure-app';

assertSafeE2EFixtureConfig({
  databaseName: config.databaseName,
  enabled: config.e2eFixturesEnabled,
  token: config.e2eFixturesToken,
});
createSaveFailureApp().listen(config.port, '127.0.0.1', () => {
  console.log('US-08: isolated API ready with one transient bookmark failure per reset.');
});
