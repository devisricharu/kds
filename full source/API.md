# DevAlgo API Documentation
Base URL: `https://api.devalgo.com/api/v1`

## Authentication
All protected routes require: `Authorization: Bearer <accessToken>`

---

## AUTH `/auth`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login with email/password |
| POST | `/auth/logout` | Yes | Logout and clear session |
| POST | `/auth/refresh` | No | Refresh access token (via cookie) |
| POST | `/auth/verify-email` | No | Verify email with OTP |
| POST | `/auth/verify-mfa` | No | Verify MFA OTP |
| POST | `/auth/forgot-password` | No | Send reset email |
| POST | `/auth/reset-password` | No | Reset password with token |
| POST | `/auth/resend-otp` | No | Resend OTP |
| POST | `/auth/oauth` | No | OAuth login (Google/GitHub) |

---

## USERS `/users`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/users/me` | Yes | Get current user profile |
| PATCH | `/users/me` | Yes | Update profile |
| GET | `/users/dashboard` | Yes | Dashboard data |
| GET | `/users/stats` | Yes | Gamification stats |
| GET | `/users/achievements` | Yes | User achievements |
| GET | `/users/badges` | Yes | User badges |
| GET | `/users/bookmarks` | Yes | User bookmarks |
| POST | `/users/bookmarks` | Yes | Add bookmark |
| DELETE | `/users/bookmarks/:id` | Yes | Remove bookmark |
| GET | `/users/certificates` | Yes | User certificates |
| POST | `/users/avatar` | Yes | Upload avatar |

---

## QUESTIONS `/questions`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/questions` | Yes | List questions (with filters) |
| GET | `/questions/:id` | Yes | Get question details |
| GET | `/questions/:id/explain` | Yes | AI explanation |
| POST | `/questions/:id/attempt` | Yes | Mark question attempted |
| GET | `/questions/random` | Yes | Random practice question |

**Query Params for GET `/questions`:**
- `category` (APTITUDE, REASONING, DSA, etc.)
- `topic` (string)
- `difficulty` (EASY, MEDIUM, HARD)
- `companyId` (string)
- `type` (MCQ, CODING)
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `search` (string)
- `tags` (comma-separated)

---

## TESTS `/tests`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/tests` | Yes | List tests |
| GET | `/tests/:id` | Yes | Get test details |
| POST | `/tests/:id/start` | Yes | Start/resume test attempt |
| POST | `/tests/attempts/:attemptId/submit` | Yes | Submit test |
| GET | `/tests/attempts/:attemptId/result` | Yes | Get result |
| GET | `/tests/my-attempts` | Yes | My test history |
| GET | `/tests/:id/leaderboard` | Yes | Test leaderboard |

---

## AI `/ai`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/ai/chat` | Yes | AI Tutor chat |
| POST | `/ai/doubt` | Yes | Solve doubt |
| POST | `/ai/generate-questions` | Admin | Generate questions |
| POST | `/ai/review-code` | Yes | AI code review |
| POST | `/ai/resume` | Yes | Analyze resume |
| POST | `/ai/study-plan` | Yes | Generate study plan |
| POST | `/ai/interview` | Yes | Mock interview |
| POST | `/ai/predict` | Yes | Placement prediction |
| GET | `/ai/history` | Yes | Chat history |

---

## PAYMENTS `/payments`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/payments/razorpay/order` | Yes | Create Razorpay order |
| POST | `/payments/razorpay/verify` | Yes | Verify Razorpay payment |
| POST | `/payments/stripe/intent` | Yes | Create Stripe payment intent |
| POST | `/payments/stripe/webhook` | No | Stripe webhook |
| GET | `/payments/subscription` | Yes | Get subscription status |
| GET | `/payments/history` | Yes | Payment history |
| POST | `/payments/coupon/validate` | Yes | Validate coupon code |

---

## COMPANIES `/companies`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/companies` | Yes | List all companies |
| GET | `/companies/:slug` | Yes | Company details + prep material |
| GET | `/companies/:slug/questions` | Yes | Company-specific questions |
| GET | `/companies/:slug/tests` | Yes | Company mock tests |
| GET | `/companies/:slug/experiences` | Yes | Interview experiences |
| POST | `/companies/:slug/experiences` | Yes | Submit experience |

---

## LEADERBOARD `/leaderboard`

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/leaderboard/global` | Yes | Global leaderboard |
| GET | `/leaderboard/weekly` | Yes | Weekly leaderboard |
| GET | `/leaderboard/monthly` | Yes | Monthly leaderboard |
| GET | `/leaderboard/me` | Yes | My rank |

---

## ADMIN `/admin` (ADMIN role required)

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/admin/stats` | Platform statistics |
| GET | `/admin/users` | List all users |
| GET | `/admin/users/:id` | User details |
| POST | `/admin/users/:id/ban` | Ban user |
| POST | `/admin/users/:id/unban` | Unban user |
| PATCH | `/admin/users/:id/role` | Change user role |
| GET | `/admin/analytics/revenue` | Revenue analytics |
| GET | `/admin/analytics/activity` | Activity analytics |
| POST | `/admin/questions` | Create question |
| PUT | `/admin/questions/:id` | Update question |
| DELETE | `/admin/questions/:id` | Delete question |
| POST | `/admin/tests` | Create test |
| PUT | `/admin/tests/:id` | Update test |
| POST | `/admin/notifications/broadcast` | Broadcast notification |
| POST | `/admin/ai/generate-bulk` | Bulk AI question generation |

---

## Standard Response Format

```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 500,
    "pages": 25
  }
}
```

## Error Response

```json
{
  "success": false,
  "message": "Error description",
  "errors": [...]
}
```

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Validation Error |
| 429 | Rate Limited |
| 500 | Server Error |
