# Routes

This folder contains all HTTP route definitions for the API.

## Purpose
- Define API endpoints and their handlers
- Organize routes by domain or resource
- Configure route-specific middleware and validation
- Handle HTTP request/response logic

## Conventions
- Group related routes in domain-specific files (e.g., `users.ts`, `products.ts`)
- Use RESTful conventions where appropriate
- Each route file should export a plugin function
- Keep route handlers thin; delegate business logic to services
- Use schemas for request/response validation

## Example Structure
```
routes/
  ├── index.ts           # Route registration
  ├── health.ts          # Health check endpoints
  ├── users/
  │   ├── index.ts       # User routes
  │   └── schemas.ts     # User validation schemas
  └── api/
      └── v1/
          └── index.ts   # Versioned API routes
```

## Route Template
```typescript
import { FastifyInstance } from 'fastify';

export default async function (fastify: FastifyInstance) {
  fastify.get('/resource', async (request, reply) => {
    return { message: 'success' };
  });
}
```
