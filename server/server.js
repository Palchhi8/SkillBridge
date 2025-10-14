const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const connectDB = require('./config/db');
const errorHandler = require('./middleware/error');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const userSkillRoutes = require('./routes/userSkills');
const jobProfileRoutes = require('./routes/jobProfiles');
const learningRoadmapRoutes = require('./routes/learningRoadmaps');
const learningTaskRoutes = require('./routes/learningTasks');
const mockInterviewRoutes = require('./routes/mockInterviews');

const app = express();
const PORT = process.env.PORT || 8000;

connectDB();

app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.get('/', (req, res) => {
  res.send('API is running...');
});

app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
// app.use('/api/user-skills', userSkillRoutes);
// app.use('/api/job-profiles', jobProfileRoutes);
// app.use('/api/learning-roadmaps', learningRoadmapRoutes);
// app.use('/api/learning-tasks', learningTaskRoutes);
// app.use('/api/mock-interviews', mockInterviewRoutes);

app.use(errorHandler);

app.use('*', (req, res) => res.status(404).json({ message: 'Route not found' }));


app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;
