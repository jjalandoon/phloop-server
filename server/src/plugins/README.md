# Plugins

This folder contains Fastify plugins that extend the server's functionality.

## Purpose
- Register third-party Fastify plugins
- Create custom reusable plugins
- Encapsulate cross-cutting concerns (auth, validation, etc.)
- Configure plugin-specific options

## Conventions
- Each plugin should be in its own file
- Plugins should be async functions that accept `fastify` instance
- Use TypeScript for type safety
- Export as default or named export
- Register plugins in order of dependency

## Example Structure
```
plugins/
  ├── index.ts           # Plugin registration orchestrator
  ├── cors.ts            # CORS plugin configuration
  ├── helmet.ts          # Security headers
  ├── rate-limit.ts      # Rate limiting
  └── database.ts        # Database connection plugin
```

## Plugin Template
```typescript
import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

async function myPlugin(fastify: FastifyInstance) {
  // Plugin logic here
}

export default fp(myPlugin);
```
