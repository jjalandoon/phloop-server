# Schemas

This folder contains JSON Schema definitions for request/response validation.

## Purpose
- Define API request body schemas
- Define response schemas for documentation
- Validation schemas for data structures
- Shared schema components
- OpenAPI/Swagger schema generation

## Conventions
- Use JSON Schema format or TypeBox for type-safe schemas
- Group schemas by domain or route
- Reuse common schema components
- Export schemas for use in routes
- Include descriptions for auto-generated documentation

## Example Structure
```
schemas/
  ├── index.ts           # Schema exports
  ├── user.schema.ts     # User validation schemas
  ├── common.schema.ts   # Shared schemas
  └── errors.schema.ts   # Error response schemas
```

## Schema Template
```typescript
import { Type, Static } from '@sinclair/typebox';

export const UserSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  email: Type.String({ format: 'email' }),
  name: Type.String({ minLength: 1, maxLength: 100 }),
});

export type UserType = Static<typeof UserSchema>;

// Or with plain JSON Schema
export const createUserSchema = {
  body: {
    type: 'object',
    required: ['email', 'name'],
    properties: {
      email: { type: 'string', format: 'email' },
      name: { type: 'string', minLength: 1 }
    }
  }
};
```
