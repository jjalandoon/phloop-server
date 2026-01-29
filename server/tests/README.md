# Tests

This folder contains all test files for the application.

## Purpose
- Unit tests for individual functions and classes
- Integration tests for API endpoints
- End-to-end tests for complete workflows
- Test fixtures and mocks

## Structure

### `/unit`
Tests for individual functions, classes, and modules in isolation.
- Test one function or class per file
- Mock external dependencies
- Fast execution

### `/integration`
Tests for API endpoints and multi-component interactions.
- Test route handlers with real dependencies where possible
- Use test database or mocked services
- Verify HTTP responses and status codes

### `/e2e`
End-to-end tests for complete user workflows.
- Test full application flow
- Use real services when possible
- Simulate real user behavior

## Conventions
- Mirror the src folder structure
- Name test files with `.test.ts` or `.spec.ts` suffix
- Use descriptive test names
- Follow AAA pattern (Arrange, Act, Assert)
- Clean up resources after tests

## Example Structure
```
tests/
  ├── unit/
  │   ├── services/
  │   │   └── user.service.test.ts
  │   └── utils/
  │       └── validation.test.ts
  ├── integration/
  │   └── routes/
  │       └── users.test.ts
  └── e2e/
      └── user-registration.test.ts
```
