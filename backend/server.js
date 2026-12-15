import './src/config/env.js';
import app from './src/app.js';
import { testDatabaseConnection } from './src/config/db.js';
import { startEventStatusScheduler } from './src/services/eventStatusService.js';

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  try {
    const db = await testDatabaseConnection();
    console.log(`Connected to MySQL database "${db.database}".`);
    startEventStatusScheduler();
  } catch (err) {
    console.warn(
      `Warning: Could not connect to MySQL at startup (${err.message}). Check backend/.env credentials.`
    );
  }

  app.listen(PORT, () => {
    console.log(`Event Management API server running at http://localhost:${PORT}`);
  });
}

startServer();
