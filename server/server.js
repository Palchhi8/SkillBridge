const express = require('express');
require('dotenv').config();
const connectDB = require('./config/db');

const app = express();
const PORT = process.env.PORT || 5000;

connectDB();
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to SkillBridge API',
    status: 'Server is running!'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString()
  });
});
app.listen(PORT, () => {
  console.log(`🚀 SkillBridge server running on port ${PORT}`);
});
