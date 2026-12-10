// Starts the API: load .env, connect to MongoDB, then open the port.
// Loading .env comes first so every module below sees the variables.
import 'dotenv/config';
import connectDB from './config/db';
import { createApp } from './app';

const PORT = Number(process.env.PORT) || 5000;

async function main() {
  // Wait for the database before accepting requests, so the first
  // customers never hit an API that cannot read the menu yet.
  await connectDB();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

main();
