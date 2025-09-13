require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const app = express();
app.use(express.json());

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(console.error);

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/sms', require('./routes/smsRoutes'));
app.use('/api/templates', require('./routes/templateRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});
