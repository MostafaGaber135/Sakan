import { assertSeedDatabase } from './database-guard';

// Runs before the seed file is loaded, so nothing touches a database the guard refuses.
assertSeedDatabase();
