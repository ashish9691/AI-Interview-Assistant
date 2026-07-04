# AI Interview Assistant

AI Interview Assistant is a full-stack web application that helps candidates prepare for technical interviews. Users can upload a resume, generate interview questions with AI, and practice through a guided interview workflow.

## Features

- Resume upload and parsing
- AI-generated interview questions
- Candidate authentication flow
- Interview practice pages
- Result and history views
- React frontend with a Node.js and Express backend
- MongoDB database integration

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, React Router, Axios
- Backend: Node.js, Express.js, MongoDB, Mongoose
- AI: Groq SDK
- Other tools: Multer, pdf-parse, dotenv

## Project Structure

```text
AI-Interview-Assistant/
  client/     Frontend React application
  server/     Backend Express API
  README.md
  .gitignore
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB connection string
- Groq API key

### Backend Setup

```bash
cd server
npm install
cp .env.example .env
npm start
```

Update `server/.env` with your local values:

```env
PORT=5001
MONGO_URI=your_mongodb_connection_string
GROQ_API_KEY=your_groq_api_key
```

### Frontend Setup

```bash
cd client
npm install
npm run dev
```

## Environment Variables

The backend uses:

- `PORT`: Port for the Express server
- `MONGO_URI`: MongoDB connection string
- `GROQ_API_KEY`: API key for Groq AI services

Do not commit the real `.env` file. Use `.env.example` as the template.

## Repository

GitHub: https://github.com/ashish9691/AI-Interview-Assistant
