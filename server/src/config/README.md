# Config

This folder contains all configuration-related files for the application.

## Purpose
- Environment-specific configuration (development, production, testing)
- Database connection settings
- API keys and secrets management
- Server configuration options
- External service configurations

## Conventions
- Use separate files for different configuration domains (e.g., `database.ts`, `server.ts`)
- Export configuration objects that can be imported throughout the app
- Never commit sensitive data; use environment variables
- Validate configuration on startup

## Example Structure
```
config/
  ├── index.ts           # Main config export
  ├── server.ts          # Server-specific config
  ├── database.ts        # Database config
  └── logger.ts          # Logger config
```
