const express = require('express');
const { MongoClient } = require('mongodb');
const outcomes = ['Successful', 'Follow-up required', 'Not interested', 'Shop closed', 'Other'];

function createApi(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ status: 'ok', backend: 'mongodb' });
  });
  app.put('/visits/:id', async (req, res) => {
    const id = req.params.id;
    const { shopName, outcome, note, createdAt } = req.body ?? {};
    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id) ||
      typeof shopName !== 'string' ||
      !shopName.trim() ||
      shopName.length > 160 ||
      !outcomes.includes(outcome) ||
      typeof note !== 'string' ||
      note.length > 4000 ||
      typeof createdAt !== 'string' ||
      !Number.isFinite(Date.parse(createdAt))
    ) {
      return res.status(400).json({ error: 'Invalid visit' });
    }
    const visit = { _id: id, shopName, outcome, note, createdAt: new Date(createdAt) };
    // A changed payload with an existing UUID fails the unique _id constraint.
    const result = await db
      .collection('visits')
      .updateOne(
        visit,
        { $setOnInsert: { syncedAt: new Date() } },
        { upsert: true, writeConcern: { w: 1, j: true } },
      );
    if (!result.acknowledged) return res.sendStatus(503);
    res.json({ id, acknowledged: true });
  });
  app.use((error, req, res, next) => {
    const status =
      error.code === 11000
        ? 409
        : error.status === 400 || error.status === 413
          ? error.status
          : 503;
    res
      .status(status)
      .json({ error: status === 503 ? 'MongoDB unavailable' : 'Invalid or conflicting visit' });
  });
  return app;
}

if (require.main === module) {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    serverSelectionTimeoutMS: 4000,
  });
  const db = client.db('fieldsync');
  const server = createApi(db).listen(4100, '127.0.0.1', async () => {
    console.log('FieldSync API listening at http://127.0.0.1:4100/health');
    try {
      await db.command({ ping: 1 });
      console.log('MongoDB connected · fieldsync.visits');
    } catch {
      console.error(
        'MongoDB unavailable. Check the MongoDB service and MONGODB_URI. The API will retry on request.',
      );
    }
  });
  server.on('error', (err) => {
    console.error(
      err.code === 'EADDRINUSE'
        ? 'Port 4100 is already in use. Check the existing server.'
        : 'Cannot start the local API.',
    );
    process.exitCode = 1;
  });
  const stop = () => {
    server.close();
    void client.close();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
module.exports = { createApi };
