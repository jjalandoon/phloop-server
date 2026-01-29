# Utils

This folder contains utility functions and helpers used throughout the application.

## Purpose
- Reusable helper functions
- Common operations (formatting, parsing, validation)
- Pure functions without side effects
- Generic utilities not tied to specific domains

## Conventions
- Small, focused functions with single responsibility
- Pure functions whenever possible
- Well-documented with JSDoc comments
- Fully unit tested
- Export individual functions or grouped utilities

## Example Structure
```
utils/
  ├── index.ts           # Utility exports
  ├── date.ts            # Date formatting/parsing
  ├── validation.ts      # Common validators
  ├── crypto.ts          # Encryption/hashing
  └── string.ts          # String manipulation
```

## Utility Template
```typescript
/**
 * Formats a date to ISO string
 */
export function formatDate(date: Date): string {
  return date.toISOString();
}
```
