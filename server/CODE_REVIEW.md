# Code Review Report - Phloop Server

**Date**: 2026-01-25
**Reviewer**: Claude Code
**Severity Levels**: 🔴 Critical | 🟡 Medium | 🔵 Minor

---

## 🔴 CRITICAL ISSUES

### 1. **SECURITY VULNERABILITY: Hardcoded API Key**
**File**: `src/services/google-map.service.ts:37`
**Issue**: Google Maps API key is hardcoded in the source code
```typescript
src="https://www.google.com/maps/embed/v1/streetview?key=AIzaSyDCtEp7VdUt2AJTTSjqoAT2KWv4GWZklu4&location=..."
```
**Risk**: API key exposed in version control, can be exploited for unauthorized usage
**Fix**: Use environment variable from config

---

### 2. **BUG: Off-by-One Error in Winner Determination**
**File**: `src/services/vote.service.ts:23`
**Issue**: Loop condition `i < voteValues.length - 1` skips last element
```typescript
for (let i = 0; i < voteValues.length - 1; i++) {  // ❌ Misses last vote
```
**Impact**: Last direction can never win, even with most votes
**Fix**: Change to `i < voteValues.length`

---

### 3. **BUG: Incorrect Tie-Breaking Logic**
**File**: `src/services/vote.service.ts:30-34`
**Issue**: Tie-breaker uses wrong logic and random range
```typescript
if (max === voteValues[i] && winner !== null) {
  max = voteValues[i];
  winner = Math.floor(Math.random() * i);  // ❌ Wrong! Can pick index with fewer votes
}
```
**Impact**: Ties may not be broken fairly; can select non-tied options
**Fix**: Collect all tied indices, then randomly select from them

---

### 4. **MISSING ERROR HANDLING: Puppeteer Operations**
**File**: `src/services/google-map.service.ts`
**Issue**: No try-catch blocks around Puppeteer operations in `setDirections()` and `moveDirection()`
**Impact**: Unhandled promise rejections can crash the server
**Fix**: Add try-catch with proper error handling and logging

---

### 5. **PERFORMANCE/SECURITY: Browser Running in Non-Headless Mode**
**File**: `src/services/google-map.service.ts:46-48`
**Issue**: `headless: false` hardcoded
```typescript
this.browser = await puppeteer.launch({
  headless: false,  // ❌ Should be configurable
});
```
**Impact**: Wastes resources in production, potential security risk
**Fix**: Make headless mode configurable via environment variable

---

## 🟡 MEDIUM ISSUES

### 6. **BAD PRACTICE: Inconsistent Logging**
**Files**: `src/services/vote.service.ts`, `src/services/google-map.service.ts`
**Issue**: Mixed use of `console.log()` and `this.fastify.log`
- Lines 38, 40, 41, 48, 56, 63, 117: Use `console.log`
- Other places use proper logger

**Fix**: Use Fastify logger consistently for proper log levels and formatting

---

### 7. **BAD PRACTICE: Misleading Function Name**
**File**: `src/services/vote.service.ts:122`
**Issue**: Export function named `userService` but creates `VoteService`
```typescript
export const userService = (fastify: FastifyInstance) => {  // ❌ Wrong name
  return new VoteService(fastify);
};
```
**Fix**: Rename to `voteService` for consistency

---

### 8. **UNUSED CODE: Obsolete HTTP Vote Endpoint**
**File**: `src/routes/vote.ts:12-36`
**Issue**: POST `/votes/:pano` endpoint is obsolete after WebSocket implementation
**Fix**: Remove or deprecate with clear documentation

---

### 9. **TYPE SAFETY: Using `any` Type**
**File**: `src/services/google-map.service.ts:104`
**Issue**: Using `any` type in evaluate callback
```typescript
return await path.evaluate((el: any) => ({  // ❌ any type
```
**Fix**: Use proper Element or HTMLElement type

---

### 10. **UNUSED UTILITIES**
**File**: `src/utils/index.ts`
**Issue**: All utility functions are unused in the codebase
**Fix**: Remove unused functions or document their purpose

---

### 11. **MISSING: Vote Cycle Error Handling**
**File**: `src/index.ts:13`
**Issue**: No try-catch around `startCycle()` at server startup
```typescript
app.voteService.startCycle();  // ❌ No error handling
```
**Fix**: Wrap in try-catch and log errors

---

### 12. **MISSING: Redis Connection Error Handling**
**File**: `src/plugins/index.ts:29-34`
**Issue**: No connection error handler for Redis client
**Fix**: Add error event listener

---

## 🔵 MINOR ISSUES

### 13. **CODE CLARITY: Unused Parameters**
**File**: `src/services/google-map.service.ts:24`
**Issue**: Parameters `pano`, `lat`, `long` are defined but never used
```typescript
private generateHtml(pano?: string, lat?: number, long?: number) {
```
**Fix**: Remove unused parameters or implement dynamic URL generation

---

### 14. **NAMING: Vague Variable Name**
**File**: `src/types/index.ts:12`
**Issue**: `votedClients` could be more descriptive
**Suggestion**: Consider `votedClientsThisCycle` for clarity

---

### 15. **INCONSISTENCY: Mixed Quote Styles**
**Files**: Various
**Issue**: Mix of single and double quotes
**Fix**: Run Prettier formatter

---

### 16. **MISSING: Input Validation Schema**
**File**: `src/routes/index.ts:23`
**Issue**: WebSocket message validation is basic, no schema validation
**Suggestion**: Add JSON schema validation for vote messages

---

### 17. **DEAD CODE: Unused Schemas**
**File**: `src/schemas/index.ts`
**Issue**: Exported schemas are never used
**Fix**: Use schemas in routes or remove

---

## Summary

**Total Issues Found**: 17
- 🔴 Critical: 5
- 🟡 Medium: 7
- 🔵 Minor: 5

**Priority Fixes**:
1. Remove hardcoded API key (SECURITY)
2. Fix winner determination bug (FUNCTIONAL)
3. Add error handling to Puppeteer operations (STABILITY)
4. Make browser headless configurable (PERFORMANCE)
5. Fix inconsistent logging (MAINTAINABILITY)
