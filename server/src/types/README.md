# Types

This folder contains TypeScript type definitions and interfaces.

## Purpose
- Shared TypeScript types and interfaces
- Type augmentations for third-party libraries
- Domain model type definitions
- API request/response types

## Conventions
- Use interfaces for object shapes
- Use types for unions, intersections, and utilities
- Group related types in domain-specific files
- Extend Fastify types when adding custom properties
- Use descriptive names

## Example Structure
```
types/
  ├── index.ts           # Type exports
  ├── user.types.ts      # User-related types
  ├── api.types.ts       # API types
  └── fastify.d.ts       # Fastify augmentations
```

## Type Template
```typescript
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

export type CreateUserInput = Omit<User, 'id' | 'createdAt'>;
```
