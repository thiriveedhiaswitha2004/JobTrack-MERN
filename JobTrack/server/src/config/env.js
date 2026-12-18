require('dotenv').config();

const env = process.env.NODE_ENV || 'development';

const config = {
  env,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobtrack',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
};

if (!config.jwtSecret) {
  if (env === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  // Convenience for local development only.
  config.jwtSecret = 'dev-only-insecure-secret';
}

module.exports = config;
