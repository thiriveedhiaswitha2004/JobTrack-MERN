// Runs before each test file (jest `setupFiles`) so config picks these up.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4'; // fast hashing in tests
