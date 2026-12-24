const crypto = require('crypto');
const mongoose = require('mongoose');
const app = require('./app');
const config = require('./config/config');
const logger = require('./config/logger');

const User = require('./models/user.model');
let server;

/**
 * Creates the first admin. Set ADMIN_EMAIL and ADMIN_PASSWORD to choose them.
 * Without a password, a random one is made and shown once, so there is never a default that everyone knows.
 */
const seedAdmin = async () => {
  try {
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      const email = process.env.ADMIN_EMAIL || 'admin@example.com';
      const password = process.env.ADMIN_PASSWORD || `${crypto.randomBytes(9).toString('hex')}aA1`;
      await User.create({
        name: 'Admin User',
        email,
        password,
        role: 'admin',
        isEmailVerified: true,
      });
      logger.info(`Created the first admin: ${email}`);
      if (!process.env.ADMIN_PASSWORD) {
        logger.info(`Its password is ${password} (shown only once, write it down)`);
      }
    }
  } catch (error) {
    logger.error('Error seeding admin user:', error);
  }
};

mongoose.connect(config.mongoose.url, config.mongoose.options).then(async () => {
  logger.info('Connected to MongoDB');
  await seedAdmin();
  server = app.listen(config.port, () => {
    logger.info(`Listening to port ${config.port}`);
  });
});

const exitHandler = () => {
  if (server) {
    server.close(() => {
      logger.info('Server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
};

const unexpectedErrorHandler = (error) => {
  logger.error(error);
  exitHandler();
};

process.on('uncaughtException', unexpectedErrorHandler);
process.on('unhandledRejection', unexpectedErrorHandler);

process.on('SIGTERM', () => {
  logger.info('SIGTERM received');
  if (server) {
    server.close();
  }
});
