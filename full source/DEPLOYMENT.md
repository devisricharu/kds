# DevAlgo Deployment Guide
# ============================================================

## Architecture Overview

```
User → Vercel (Next.js Frontend)
            ↓
       Railway (Express Backend + Socket.io)
            ↓
       Supabase (PostgreSQL)
       Redis (Railway / Upstash)
       Cloudinary (Media)
```

---

## 1. Frontend — Vercel

### vercel.json
```json
{
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "outputDirectory": ".next",
  "env": {
    "NEXT_PUBLIC_API_URL": "@api_url",
    "NEXT_PUBLIC_SOCKET_URL": "@socket_url"
  }
}
```

### Steps:
1. Push `frontend/` to GitHub
2. Import to Vercel → set environment variables
3. Deploy → auto-deploys on every push

---

## 2. Backend — Railway

### railway.toml
```toml
[build]
builder = "NIXPACKS"
buildCommand = "npm install && npm run build"

[deploy]
startCommand = "npm start"
healthcheckPath = "/health"
healthcheckTimeout = 30
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

### Steps:
1. Push `backend/` to GitHub
2. New Railway project → Deploy from GitHub
3. Add PostgreSQL + Redis plugins
4. Set environment variables
5. Enable custom domain

---

## 3. Database — Supabase

```bash
# Run migrations
npx prisma migrate deploy

# Or push schema
npx prisma db push
```

### Connection Pooling (recommended for production):
Use Supabase connection pooler URL (port 6543) for `DATABASE_URL`
Use direct URL (port 5432) for `DIRECT_URL` (migrations only)

---

## 4. Docker Setup (Self-hosting)

### docker-compose.yml
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: devalgo
      POSTGRES_USER: devalgo
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD}
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://devalgo:${DB_PASSWORD}@postgres:5432/devalgo
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
    ports:
      - "5000:5000"
    depends_on:
      - postgres
      - redis
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    environment:
      NEXT_PUBLIC_API_URL: http://backend:5000/api/v1
    ports:
      - "3000:3000"
    depends_on:
      - backend
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - frontend
      - backend

volumes:
  postgres_data:
  redis_data:
```

### backend/Dockerfile
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./
ENV NODE_ENV=production
EXPOSE 5000
CMD ["npm", "start"]
```

### frontend/Dockerfile
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## 5. NGINX Config (Production)

```nginx
upstream backend {
    server backend:5000;
}

upstream frontend {
    server frontend:3000;
}

server {
    listen 80;
    server_name devalgo.com www.devalgo.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name devalgo.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    # Socket.io
    location /socket.io/ {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    # API
    location /api/ {
        proxy_pass http://backend;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;
        client_max_body_size 10M;
    }

    # Frontend
    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
    }
}
```

---

## 6. Estimated Costs (Production)

| Service | Plan | Cost/month |
|---------|------|-----------|
| Vercel (Frontend) | Pro | $20 |
| Railway (Backend) | Pro | $20 |
| Supabase (DB) | Pro | $25 |
| Redis (Upstash) | Pay-as-you-go | ~$10 |
| Cloudinary | Free tier | $0 |
| OpenAI API | Pay-as-you-go | ~$50-200 |
| **Total** | | **~$125-275/month** |

---

## 7. Scaling Strategy

- **Frontend**: Vercel handles auto-scaling globally via CDN
- **Backend**: Railway auto-scales; add replicas as traffic grows
- **DB**: Supabase connection pooler (PgBouncer) handles concurrent connections
- **Caching**: Redis for sessions, leaderboards, rate limiting
- **Socket.io**: Use Redis adapter for multi-instance Socket.io
- **AI**: Implement token limits per user, queue for heavy requests
- **Queue**: Add Bull/BullMQ for async tasks (certificates, emails, analytics)
