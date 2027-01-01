---
name: huy-coding-convention
description: This user's code-writing conventions - when to write a comment and when not to, naming that makes code self-documenting, avoiding cryptic shorthand (ASI-guard semicolons and the like), and em dashes and co-author lines in human-facing writing. Use whenever writing, reviewing, or substantially editing code, commit messages, or Markdown docs (README, AGENTS.md/CLAUDE.md, specs) in any language.
---

# Huy's Coding Convention

## Self-Documenting Code

Code must explain itself through clear naming and structure. Do NOT add comments that merely narrate what the code does.

### Comments: When NOT to Use

```typescript
// ❌ BAD: obvious, redundant comments
// Get the user
const user = getUser(id);

// Check if user exists
if (!user) {
  // Throw an error
  throw new NotFoundError("User not found");
}

// Calculate the total
const total = items.reduce((sum, item) => sum + item.price, 0);
```

### Comments: When to Use

Reserve comments for complex business logic, non-obvious intent, trade-offs, or constraints.

```typescript
// ✅ GOOD: explains WHY, not WHAT
// Retry up to 3 times because the payment gateway occasionally
// returns transient 503s during settlement windows (6pm-7pm UTC)
const result = await retryWithBackoff(() => chargeCard(payment), 3);

// ✅ GOOD: documents a business rule that isn't obvious from code
// Tax-exempt orgs skip sales tax but still incur processing fees per IRS Rev. Proc. 2015-27
const fee = org.isTaxExempt ? processingFeeOnly(amount) : fullTax(amount);

// ✅ GOOD: warns about a non-obvious constraint
// Order matters: middleware must run before auth check due to session hydration dependency
app.use(sessionMiddleware);
app.use(authGuard);
```

### Rules

- Name variables, functions, and classes so their purpose is immediately clear
- If you need a comment to explain WHAT code does, refactor the code instead
- Only comment to explain WHY: business logic, trade-offs, workarounds, or external constraints
- Never leave commented-out code in production
- Never write cryptic shorthand purely to save keystrokes or dodge a linter, when a plain
  statement reads the same to the language but is immediately clear to a human. A leading `;`
  used only as an ASI guard before a destructuring assignment is the canonical bad example:

  ```typescript
  // ❌ BAD: an ASI-guard semicolon bolted onto a destructuring assignment reads as a typo
  ;[a, b] = await Promise.all([fetchA(), fetchB()])

  // ✅ GOOD: a normal declaration, one extra line, zero ambiguity
  const [a, b] = await Promise.all([fetchA(), fetchB()])
  ```

  If avoiding a leading-token ASI hazard forces the shorthand, restructure the statement (add a
  preceding semicolon on its own is not restructuring; declare the variables at their own
  `const`/`let` statement instead) rather than accepting unreadable syntax.
- Never use em dashes (—) in human-facing writing, use - is ok.
- Never auto-add your agent name as a co-author in commit messages.
- When making technical decisions, do not give much weight to development cost. Instead, prefer quality, simplicity, robustness, scalability, and long term maintainability.
- When writing or substantially editing long Markdown files, put each full sentence on its own line.
  Preserve normal Markdown structure: headings, table rows, and a bold run-in label followed by its sentence (`- **Burst cap.** A fixed window...`) stay on one line.
  Inside a list item, put each further full sentence on its own line indented to the item's text (two spaces under `- `, three under `1. `), so it still renders as part of the same item.

Which tier a piece of documentation belongs in (code comment / agent guide / spec): the `huy-documentor` skill.
