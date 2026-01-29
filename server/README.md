# Phloop Server

A professional Fastify server built with TypeScript following best practices and conventions.

## Features

- **TypeScript** - Full type safety and modern ES2022 syntax
- **Fastify** - Fast and low overhead web framework
- **Structured Architecture** - Clean folder organization and separation of concerns
- **Security** - Helmet, CORS, and rate limiting pre-configured
- **Logging** - Pino logger with pretty printing in development
- **Hot Reload** - tsx watch for development
- **Linting & Formatting** - ESLint and Prettier configured
- **Environment Variables** - Dotenv for configuration management

## Quick Start

### Prerequisites

- Node.js >= 20.0.0
- npm, yarn, or pnpm

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Edit .env with your configuration
```

### Development

```bash
# Run in development mode with hot reload
npm run dev
```

The server will start at `http://localhost:3000`

### Production

```bash
# Build the project
npm run build

# Start production server
npm start
```

### Other Commands

```bash
# Lint code
npm run lint

# Format code
npm run format

# Run tests
npm run test

# Run tests in watch mode
npm run test:watch
```

## Project Structure

```
server/
├── src/
│   ├── config/          # Configuration files
│   ├── plugins/         # Fastify plugins
│   ├── routes/          # Route definitions
│   ├── services/        # Business logic
│   ├── middleware/      # Custom middleware
│   ├── models/          # Data models
│   ├── schemas/         # Validation schemas
│   ├── types/           # TypeScript types
│   ├── utils/           # Utility functions
│   ├── app.ts           # Fastify app setup
│   └── index.ts         # Server entry point
├── tests/
│   ├── unit/            # Unit tests
│   ├── integration/     # Integration tests
│   └── e2e/             # End-to-end tests
├── .env.example         # Environment variables template
├── .gitignore           # Git ignore rules
├── .prettierrc          # Prettier configuration
├── eslint.config.js     # ESLint configuration
├── package.json         # Dependencies and scripts
├── tsconfig.json        # TypeScript configuration
└── README.md            # This file
```

Each folder contains its own README.md explaining its purpose and conventions.

## Folder Conventions

### Routes (`src/routes/`)
- Group related routes by domain
- Each route file exports an async plugin function
- Use route schemas for validation
- Keep handlers thin, delegate to services

### Services (`src/services/`)
- Business logic layer
- Stateless when possible
- Return data, not HTTP responses
- Easy to test in isolation

### Plugins (`src/plugins/`)
- Encapsulate cross-cutting concerns
- Register third-party plugins
- Configure plugin options
- Use fastify-plugin for proper encapsulation

### Config (`src/config/`)
- Environment-specific configuration
- Validate on startup
- Never commit secrets
- Use environment variables

### Types (`src/types/`)
- Shared TypeScript interfaces and types
- Fastify type augmentations
- Domain model types
- API request/response types

### Schemas (`src/schemas/`)
- JSON Schema for validation
- Reusable schema components
- Request/response validation
- OpenAPI documentation

### Utils (`src/utils/`)
- Pure helper functions
- No side effects
- Well-tested
- Reusable across the app

### Middleware (`src/middleware/`)
- Custom request processing
- Authentication/authorization
- Request logging
- Error handling

### Models (`src/models/`)
- Database entity definitions
- ORM/ODM models
- Data access layer

## API Endpoints

### Health Check
```http
GET /health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2026-01-15T03:45:00.000Z",
  "uptime": 123.456,
  "environment": "development"
}
```

### Root
```http
GET /
```

Response:
```json
{
  "message": "Welcome to Phloop Server",
  "version": "1.0.0",
  "endpoints": {
    "health": "/health"
  }
}
```

## Environment Variables

See `.env.example` for all available environment variables and their descriptions.

Key variables:
- `NODE_ENV` - Environment (development/production)
- `PORT` - Server port (default: 3000)
- `HOST` - Server host (default: 0.0.0.0)
- `LOG_LEVEL` - Logging level (default: info)
- `CORS_ORIGIN` - CORS origin (default: http://localhost:5173)

## Adding New Features

### Adding a New Route

1. Create a route file in `src/routes/`:

```typescript
// src/routes/users.ts
import { FastifyInstance } from 'fastify';

export default async function usersRoute(app: FastifyInstance) {
  app.get('/users', async (request, reply) => {
    return { users: [] };
  });
}
```

2. Register in `src/routes/index.ts`:

```typescript
import usersRoute from './users.js';

export async function registerRoutes(app: FastifyInstance) {
  await app.register(usersRoute);
}
```

### Adding a New Plugin

1. Create plugin in `src/plugins/`:

```typescript
// src/plugins/database.ts
import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

async function databasePlugin(fastify: FastifyInstance) {
  // Plugin logic
}

export default fp(databasePlugin);
```

2. Register in `src/plugins/index.ts`:

```typescript
import database from './database.js';

export async function registerPlugins(app: FastifyInstance) {
  await app.register(database);
}
```

### Adding a New Service

1. Create service in `src/services/`:

```typescript
// src/services/user.service.ts
export class UserService {
  async getUser(id: string) {
    // Business logic
  }
}

export const userService = new UserService();
```

2. Use in routes:

```typescript
import { userService } from '../services/user.service.js';

app.get('/users/:id', async (request, reply) => {
  const user = await userService.getUser(request.params.id);
  return user;
});
```

## Best Practices

1. **Separation of Concerns** - Keep routes, services, and data layers separate
2. **Type Safety** - Use TypeScript types everywhere
3. **Validation** - Validate all inputs with schemas
4. **Error Handling** - Use Fastify's built-in error handling
5. **Logging** - Use the Fastify logger, not console.log
6. **Testing** - Write tests for all business logic
7. **Security** - Never commit secrets, use environment variables
8. **Documentation** - Document complex logic and APIs

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test -- users.test.ts
```

## Deployment

1. Build the project: `npm run build`
2. Set environment variables for production
3. Run: `npm start`

Consider using:
- Docker for containerization
- PM2 for process management
- nginx as a reverse proxy
- Environment-specific .env files

## Contributing

1. Follow the existing code style
2. Run linting and formatting before committing
3. Write tests for new features
4. Update documentation as needed

## License

MIT

## Support

For issues and questions, please open an issue in the repository.
