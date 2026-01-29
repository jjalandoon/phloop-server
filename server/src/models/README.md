# Models

This folder contains data models and database schema definitions.

## Purpose
- Database entity definitions
- ORM/ODM model classes
- Data access layer abstractions
- Schema definitions for databases

## Conventions
- One model per entity/table
- Use singular names (User, not Users)
- Include validation rules
- Define relationships between models
- Keep business logic in services, not models

## Example Structure
```
models/
  ├── index.ts           # Model exports
  ├── user.model.ts      # User entity
  ├── product.model.ts   # Product entity
  └── order.model.ts     # Order entity
```

## Model Template
```typescript
// Example with Prisma
export interface UserModel {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

// Example with TypeORM or similar
export class User {
  id: string;
  email: string;
  password: string;

  async save() {
    // Save logic
  }
}
```
