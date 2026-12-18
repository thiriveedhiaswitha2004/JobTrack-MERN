// Creates a demo account with sample applications: `npm run seed`
// Login: demo@jobtrack.dev / Demo1234
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');
const Application = require('./models/Application');

const day = 24 * 60 * 60 * 1000;
const ago = (n) => new Date(Date.now() - n * day);

async function seed() {
  await connectDB();
  await User.deleteOne({ email: 'demo@jobtrack.dev' });
  const user = await User.create({ name: 'Demo User', email: 'demo@jobtrack.dev', password: 'Demo1234' });
  await Application.deleteMany({ user: user._id });

  await Application.insertMany(
    [
      { company: 'Acme Corp', role: 'Junior Python Engineer', status: 'interview', location: 'Remote', appliedDate: ago(9), followUpDate: ago(1), notes: 'Technical round on Friday.' },
      { company: 'Globex', role: 'MERN Stack Developer', status: 'applied', location: 'Hyderabad', appliedDate: ago(5), followUpDate: ago(-2) },
      { company: 'Initech', role: 'Backend Intern', status: 'offer', location: 'Bengaluru', appliedDate: ago(21), notes: 'Offer expires in 10 days.' },
      { company: 'Umbrella Labs', role: 'Full Stack Engineer', status: 'rejected', location: 'Remote', appliedDate: ago(30) },
      { company: 'Hooli', role: 'Software Engineer I', status: 'wishlist', location: 'Pune', jobUrl: 'https://example.com/jobs/123' },
      { company: 'Stark Industries', role: 'Node.js Developer', status: 'applied', location: 'Chennai', appliedDate: ago(2) },
    ].map((a) => ({ ...a, user: user._id }))
  );

  console.log('Seeded demo user demo@jobtrack.dev / Demo1234'); // eslint-disable-line no-console
  await disconnectDB();
}

seed().catch((err) => {
  console.error(err); // eslint-disable-line no-console
  process.exit(1);
});
