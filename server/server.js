const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

// Route files
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const userSkillRoutes = require('./routes/userSkills');
const jobProfileRoutes = require('./routes/jobProfiles');
const learningRoadmapRoutes = require('./routes/learningRoadmaps');
const learningTaskRoutes = require('./routes/learningTasks');
const mockInterviewRoutes = require('./routes/mockInterviews');

const app = express();
const PORT = process.env.PORT || 5000;

connectDB();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100, 
  message: 'Too many requests from this IP, please try again later.'
});

app.use(limiter);
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to SkillBridge API',
    status: 'Server is running!',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      skills: '/api/user-skills',
      jobProfiles: '/api/job-profiles',
      roadmaps: '/api/learning-roadmaps',
      tasks: '/api/learning-tasks',
      interviews: '/api/mock-interviews'
    }
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});


app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/user-skills', userSkillRoutes);
app.use('/api/job-profiles', jobProfileRoutes);
app.use('/api/learning-roadmaps', learningRoadmapRoutes);
app.use('/api/learning-tasks', learningTaskRoutes);
app.use('/api/mock-interviews', mockInterviewRoutes);

app.use(errorHandler);


app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 SkillBridge server running on port ${PORT}`);
  console.log(`📚 API Documentation available at http://localhost:${PORT}`);
});

process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  server.close(() => {
    process.exit(1);
  });
});

process.on('uncaughtException', (err) => {
  console.log(`Error: ${err.message}`);
  process.exit(1);
});

module.exports = app;
