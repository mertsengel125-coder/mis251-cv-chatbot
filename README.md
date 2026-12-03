# MIS251 — Personal CV & AI Career Assistant

A minimalist, responsive personal CV webpage and Gemini-powered AI Career Assistant built for **Arif Mert Şengel** (Boğaziçi University — International Trade & Management Information Systems Double Major Program).

## Features

- **Structured Personal CV**: Displays Profile, Work Experience (reverse chronological order), Education, Extracurricular Activities, Technical Skills, and Languages from a single source of truth (`data/cv-data.json`).
- **AI Career Assistant**: Interactive chatbot backed by the Google AI Studio Gemini API (`@google/genai`), grounded strictly in public CV data with conversation memory, suggested questions, input validation, and per-IP rate limiting.
- **Navy & Cream Editorial Design**: Styled with Deep Navy (`#14263D`) and Warm Cream (`#F5F0E6`), responsive desktop split layout, mobile chat drawer, and print-friendly CV stylesheet.
- **Server-Side Secret Isolation**: All API keys stay strictly in server environment variables and are never exposed in frontend assets or Git history.

## Technology Stack

- **Backend**: Node.js, Express
- **AI Integration**: Google Gen AI SDK (`@google/genai`)
- **Frontend**: Vanilla HTML5, CSS3, ES Modules
- **Hosting**: Render Web Service (Frankfurt, Free plan)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file based on `.env.example` and configure the required environment variables:
   - `GEMINI_API_KEY` — Google AI Studio API key
   - `GEMINI_PROJECT_NAME` — Google AI Studio project name
   - `GEMINI_MODEL` — Optional Gemini model override (defaults to `gemini-3.5-flash-lite`)
   - `PORT` — Optional local server port (defaults to `3000`)
3. Run tests:
   ```bash
   npm test
   ```
4. Start the local server:
   ```bash
   npm start
   ```
   Open `http://localhost:3000`.

## Deployment

Configured for Render via `render.yaml` (`npm install` build command, `npm start` start command, `/healthz` health check, `NODE_ENV=production`, and `GEMINI_API_KEY` / `GEMINI_PROJECT_NAME` configured as Render environment variables).
