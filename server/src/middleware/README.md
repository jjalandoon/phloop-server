# Middleware

This folder contains custom middleware functions for request processing.

## Purpose
- Pre-process requests before reaching route handlers
- Authentication and authorization checks
- Request logging and monitoring
- Data transformation and validation
- Error handling middleware

## Conventions
- Each middleware should be a separate file
- Middleware should be composable and reusable
- Use hooks (onRequest, preHandler, onSend, etc.)
- Keep middleware focused on single responsibility
- Handle errors appropriately

## Example Structure
```
middleware/
  ├── index.ts           # Middleware exports
  ├── auth.ts            # Authentication middleware
  ├── error-handler.ts   # Error handling
  ├── logger.ts          # Request logging
  └── validate.ts        # Request validation
```

## Middleware Template
```typescript
import { FastifyRequest, FastifyReply } from 'fastify';

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Middleware logic
  if (!request.headers.authorization) {
    reply.code(401).send({ error: 'Unauthorized' });
  }
}
```
