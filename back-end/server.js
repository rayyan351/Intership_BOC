// Entry point for `npm start` (and `node server.js`, if a host runs that directly).
// tsx lets Node load .ts files; main.ts then connects to MongoDB and starts the API.
require('tsx/cjs');
require('./main.ts');
