# Deployment Guide

This application is separated into a **Node.js + Express (`sql.js`) backend** and a **React + Vite static frontend**.

## 1. Backend Production Setup

1. Install dependencies inside `backend/`:
   ```bash
   cd backend
   npm ci --omit=dev
   ```
2. Configure production environment variables (never commit `.env` files to Git):
   ```env
   NODE_ENV=production
   PORT=5000
   DATABASE_PATH=/var/data/database.sqlite
   JWT_SECRET=<generate-at-least-32-random-bytes>
   JWT_EXPIRES_IN=7d
   CORS_ORIGIN=https://your-frontend-domain.com
   ADMIN_NAME=System Admin
   ADMIN_EMAIL=admin@your-domain.com
   ADMIN_PASSWORD=<strong-admin-password>
   ```
3. **Persistent Storage Note:** Point `DATABASE_PATH` to a persistent disk/volume (for example, a Render persistent disk or Railway volume) so `database.sqlite` survives container restarts and redeploys.
4. Start the backend server:
   ```bash
   npm start
   ```
   > **Security checks enforced at startup:** In `NODE_ENV=production`, the backend refuses to start if `JWT_SECRET` is missing, uses a placeholder value, or is shorter than 32 characters, or if `CORS_ORIGIN` is missing or `*`. Note that authentication endpoints (`/api/auth/login`, `/api/auth/register`) do not include built-in rate limiting; configure rate limiting at your reverse proxy or via `express-rate-limit` before public launch.
5. Verify health check:
   ```text
   GET https://your-backend-domain.com/api/health
   ```
   Expected response: `200 OK` with `{"status":"ok","message":"Event Ticket Booking API is running"}`.

## 2. Frontend Production Build & Hosting

1. Set the backend URL in `frontend/.env.production` (or in your hosting platform's build environment variables):
   ```env
   VITE_API_URL=https://your-backend-domain.com
   ```
2. Build static assets:
   ```bash
   cd frontend
   npm ci
   npm run build
   ```
3. Deploy the generated `frontend/dist/` folder to any static host (Vercel, Netlify, Cloudflare Pages, Nginx, etc.) with SPA fallback routing (`/* -> /index.html`).
4. Ensure the frontend's public URL matches `CORS_ORIGIN` on the backend.

## 3. Continuous Integration

A GitHub Actions workflow is included at `.github/workflows/ci.yml` to automatically run:
- Backend Vitest + Supertest suite (`backend/`)
- Frontend Vitest + React Testing Library suite (`frontend/`)
- Frontend production build (`vite build`)
