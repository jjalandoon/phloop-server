# Services

This folder contains business logic and service layer implementations.

## Purpose
- Encapsulate business logic separate from routes
- Handle data processing and transformation
- Interact with external APIs or services
- Coordinate between multiple data sources
- Implement domain-specific operations

## Conventions
- One service per domain or resource
- Services should be classes or object literals with methods
- Keep services stateless when possible
- Return data; let routes handle HTTP responses
- Use dependency injection for testability

## Example Structure
```
services/
  ├── index.ts           # Service exports
  ├── user.service.ts    # User business logic
  ├── auth.service.ts    # Authentication logic
  └── email.service.ts   # Email operations
```

## Service Template
```typescript
export class UserService {
  async getUser(id: string) {
    // Business logic here
  }

  async createUser(data: any) {
    // Business logic here
  }
}

export const userService = new UserService();
```
