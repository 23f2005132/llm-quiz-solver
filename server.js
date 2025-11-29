require('dotenv').config();
const express = require('express');
const { validateRequest } = require('./src/validator');
const { solveQuiz } = require('./src/quizSolver');

const app = express();
const PORT = process.env.PORT || 7860;

// Middleware
app.use(express.json());

// Handle JSON parsing errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  next(err);
});

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'LLM Analysis Quiz Server Running',
    email: process.env.EMAIL,
    timestamp: new Date().toISOString()
  });
});

// Main quiz endpoint
app.post('/quiz', async (req, res) => {
  try {
    // Validate JSON payload
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }

    // Validate request
    const validation = validateRequest(req.body);

    if (!validation.valid) {
      const statusCode = validation.error === 'Invalid secret' ? 403 : 400;
      return res.status(statusCode).json({ error: validation.error });
    }

    // Respond immediately with 200
    res.status(200).json({
      message: 'Quiz solving initiated',
      url: req.body.url
    });

    // Solve quiz asynchronously (don't await)
    solveQuiz(req.body.url, req.body.email, req.body.secret)
      .catch(error => {
        console.error('Quiz solving error:', error);
      });

  } catch (error) {
    console.error('Server error:', error);
    res.status(400).json({ error: 'Invalid request' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Email: ${process.env.EMAIL}`);
  console.log(`Ready to receive quiz requests at /quiz endpoint`);
});
