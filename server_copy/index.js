const express = require('express');
const mongoose = require('mongoose');
const matchRouter = require('./routes/match');
const Skill = require('./models/Skill');
const skillsData = require('./data/skills.json');
// Prevent Mongoose from buffering queries indefinitely when MongoDB is unreachable.
mongoose.set('bufferCommands', false);
const app = express();
app.use(express.json({ limit: '1mb' }));
// Return 400 on malformed JSON request bodies.
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON in request body.' });
  }
  return next(err);
});
app.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return res.status(200).json({
    status: 'ok',
    db: dbConnected ? 'connected' : 'disconnected',
  });
});
app.use('/api/match', matchRouter);
/**
 * Connects to MongoDB if available. If MongoDB is down, logs a warning and leaves the engine running.
 */
async function connectDB(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resume-matcher') {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
    });
    console.log('Connected to MongoDB');
    // Sync skill dictionary into MongoDB when connected.
    await seedSkills();
    return true;
  } catch (err) {
    console.warn('MongoDB unavailable; continuing without persistence:', err.message);
    return false;
  }
}
async function seedSkills() {
  if (mongoose.connection.readyState !== 1) return;
  try {
    const ops = skillsData.map((s) => ({
      updateOne: {
        filter: { name: s.name.toLowerCase() },
        update: { $set: { name: s.name.toLowerCase(), category: s.category.toLowerCase(), aliases: s.aliases || [] } },
        upsert: true,
      },
    }));
    if (ops.length > 0) {
      await Skill.bulkWrite(ops);
    }
  } catch (err) {
    console.warn('Failed to seed skills collection:', err.message);
  }
}
async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  await connectDB();
  return app.listen(port, () => {
    console.log(`Resume-Job Match Checker listening on port ${port}`);
  });
}
if (require.main === module) {
  startServer();
}
module.exports = {
  app,
  connectDB,
  seedSkills,
  startServer,
};
