---
title: React Testing Patterns
impact: HIGH
impactDescription: reliable component/hook tests with Testing Library, Vitest, and MSW
tags: testing, testing-library, vitest, msw, hooks, accessibility
---

## React Testing Patterns

Test behavior, not implementation. Prefer Testing Library + Vitest/Jest. Use MSW for API mocks.

### Query priority

1. `getByRole` -- accessible role
2. `getByLabelText` -- labeled form controls
3. `getByPlaceholderText`
4. `getByText`
5. `getByDisplayValue`
6. `getByAltText`
7. `getByTestId` -- last resort

### userEvent over fireEvent

**Incorrect:**

```tsx
fireEvent.click(button)
```

**Correct:**

```tsx
const user = userEvent.setup()
await user.click(button)
await user.type(input, "hello")
```

### Prefer findBy for async UI

**Incorrect:**

```tsx
await waitFor(() => {
  expect(screen.getByText("Alice")).toBeInTheDocument()
})
```

**Correct:**

```tsx
expect(await screen.findByRole("heading", { name: "Alice" })).toBeInTheDocument()
```

### What not to assert

- Internal `useState` values
- CSS classes or styles
- Which hooks were called
- Snapshots of dynamic content
- Third-party library internals

### MSW and providers

- Mock HTTP with MSW (`setupServer` + `server.use` per test)
- Wrap with a custom `renderWithProviders` (QueryClient, Router, auth)
- Add jest-axe `toHaveNoViolations` on component suites

### Detailed references

- [Full guide](../references/react-testing-patterns.md) -- async, MSW, hooks, a11y, edge cases
- [Component test template](../references/component-test-template.tsx)
- [Hook test template](../references/hook-test-template.tsx)
- [MSW handler examples](../references/msw-handler-examples.ts)
