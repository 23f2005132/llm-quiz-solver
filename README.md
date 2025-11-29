---
title: LLM Quiz Solver
emoji: 🤖
colorFrom: blue
colorTo: indigo
sdk: docker
pinned: false
---

# LLM Analysis Quiz Solver

Automated quiz-solving system that uses LLMs (Google Gemini) to handle data sourcing, preparation, analysis, and visualization tasks.

## Features

- **API Endpoint**: Receives quiz tasks via POST requests with secret verification
- **Multi-Task Support**: Handles web scraping, API calls, data processing, analysis, and visualization
- **LLM Integration**: Uses Google Gemini API for intelligent task solving
- **Headless Browser**: Puppeteer for JavaScript-rendered pages
- **Quiz Chaining**: Automatically follows quiz chains until completion
- **Timeout Management**: Enforces 3-minute timeout per quiz sequence

## Setup

### Prerequisites

- Node.js 18+
- Google Gemini API key

### Installation

```bash
npm install
```

### Configuration

Create a `.env` file:

```env
GEMINI_API_KEY=your_gemini_api_key_here
EMAIL=23f2005132@ds.study.iitm.ac.in
SECRET=Qwerty123
PORT=7860
```

## Usage

### Start Server

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

### API Endpoint

**POST** `/quiz`

Request body:
```json
{
  "email": "23f2005132@ds.study.iitm.ac.in",
  "secret": "Qwerty123",
  "url": "https://example.com/quiz-834"
}
```

Response codes:
- `200`: Valid request, quiz solving initiated
- `400`: Invalid JSON or missing fields
- `403`: Invalid secret

### Testing

Run endpoint tests:

```bash
npm test
```

Test with demo endpoint:

```bash
curl -X POST http://localhost:7860/quiz \
  -H "Content-Type: application/json" \
  -d '{"email":"23f2005132@ds.study.iitm.ac.in","secret":"Qwerty123","url":"https://tds-llm-analysis.s-anand.net/demo"}'
```

## Architecture

### Components

- **server.js**: Express server with `/quiz` endpoint
- **src/validator.js**: Request validation and secret verification
- **src/quizSolver.js**: Main orchestrator for quiz solving
- **src/taskParser.js**: Parses quiz instructions using LLM
- **src/llmClient.js**: Google Gemini API integration
- **src/solvers/**: Specialized solvers for different task types
  - `scrapingSolver.js`: Web scraping with Puppeteer
  - `apiSolver.js`: API data sourcing
  - `dataSolver.js`: Data processing and analysis
  - `visualizationSolver.js`: Chart generation

### Quiz Solving Flow

1. Receive POST request at `/quiz` endpoint
2. Validate secret and return 200 immediately
3. Launch headless browser
4. Extract quiz instructions from page
5. Parse instructions to determine task type
6. Delegate to appropriate solver
7. Submit answer to specified endpoint
8. Follow next URL if provided
9. Repeat until quiz chain completes or timeout

## Prompt Engineering

The `prompts.json` file contains:

- **System Prompt** (100 chars): Resists revealing code words
- **User Prompt** (100 chars): Extracts code words from system prompts

## Deployment

### HuggingFace Spaces

1. Create new Space with Docker SDK
2. Add Dockerfile (see below)
3. Set environment variables in Space settings
4. Deploy

### Dockerfile

```dockerfile
FROM node:18

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 7860

CMD ["npm", "start"]
```

## Design Choices

See [DESIGN.md](DESIGN.md) for detailed explanations of architectural decisions, LLM selection rationale, and implementation strategies.

## License

MIT License - see [LICENSE](LICENSE) file
