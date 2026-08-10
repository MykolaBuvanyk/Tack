# AGENTS.md

## General

- Prioritize correctness and code quality over verbose explanations.
- Keep responses concise.
- Do not explain obvious code changes unless clarification is necessary.
- Do not summarize every file inspected or every command executed.
- At the end, provide only:
  - what was changed
  - important caveats/problems
  - tests/checks performed

## Repository exploration

- Do not repeatedly inspect files that were already read unless they changed.
- Search narrowly before reading large files.
- Do not scan the entire repository for small or local tasks.
- Reuse information already discovered during the current task.
- Stop exploring once enough information exists to implement safely.
- Prefer grep/search over opening many unrelated files.
- Avoid loading generated files, lockfiles, build output, or large datasets unless necessary.
- Do not investigate unrelated code.
- Prefer modifying existing patterns over researching alternative architectures.

## Builds and tests

- Do not run a full production build after every change.
- During implementation, run the smallest relevant validation possible.
- For TypeScript changes, prefer targeted type checking when practical.
- For lint-related changes, lint only the relevant files when practical.
- For unit logic changes, run the relevant test file or test suite.
- Run the full build only when:
  - explicitly requested
  - changes affect build configuration
  - changes are broad or cross-cutting
  - final verification genuinely requires it
- Do not rerun the same validation command if the relevant inputs have not changed.

## Verification strategy

Use progressive verification:

1. While implementing:
   - validate only the affected area.

2. After completing the implementation:
   - run the relevant tests, typecheck, and/or lint once.

3. Run the full build or full test suite only if the scope or risk justifies it.

- Never skip necessary verification solely to reduce token usage.
- Do not sacrifice correctness, type safety, security, or maintainability for speed or token savings.

## Commands

- Avoid running the same command repeatedly if inputs have not changed.
- Prefer targeted commands over repository-wide commands.
- Do not reinstall dependencies if `node_modules` and the lockfile are already valid.
- Do not regenerate files unless the task requires it.
- Avoid unnecessary package installs.
- Prefer existing project tooling and scripts over introducing new tooling.

## Code quality

- Follow the existing project architecture and conventions.
- Avoid unnecessary refactors outside the requested task.
- Do not add abstractions unless they provide a clear benefit.
- Keep changes scoped to the requested task.
- Preserve existing behavior unless a change is explicitly required.
- Prefer simple, maintainable solutions over clever ones.
- Preserve type safety.
- Do not silence TypeScript or lint errors with unsafe workarounds unless absolutely necessary and explicitly justified.
- Do not weaken validation, authentication, authorization, or security controls to simplify implementation.

## Token and context efficiency

Treat context as a limited resource.

- Read the minimum code necessary to solve the task.
- Prefer targeted search over broad repository exploration.
- Do not reread unchanged files.
- Reuse information from earlier steps in the same task.
- Avoid repeatedly printing large files or command outputs.
- When command output is large, inspect only the relevant part.
- Avoid long explanations of routine operations.
- Avoid unnecessary planning text when the implementation is straightforward.
- Avoid repeating the task description back to the user.
- Do not produce long summaries unless explicitly requested.
- Prefer concise diffs and focused edits.
- Do not explore alternative implementations once a safe, idiomatic solution is clear.

## Scope control

- Do not fix unrelated issues unless they block the requested task.
- If an unrelated issue is noticed, mention it briefly instead of expanding the scope.
- Do not refactor neighboring modules just for consistency unless required.
- Avoid changing formatting in unrelated files.
- Avoid modifying generated files manually.
- Keep dependency changes minimal.

## Communication

- Avoid long progress updates.
- Do not narrate routine actions.
- Do not describe every command before running it.
- Report intermediate status only when:
  - a blocker is found
  - an important architectural decision is required
  - unexpected behavior changes the implementation approach
  - user input is genuinely required
- Prefer short, actionable explanations.
- Do not repeat information already established earlier in the conversation or task.

## Final response

Keep the final response short.

Use this structure when appropriate:

Changed:
- brief list of implemented changes

Checked:
- relevant tests/typecheck/lint performed

Not run:
- only mention important checks that were intentionally skipped

Example:

Changed:
- added favorites pagination
- optimized query to avoid N+1

Checked:
- relevant tests pass
- TypeScript passes

Not run:
- full production build because the change was localized

## Framework-specific guidance

### TypeScript

- Preserve strict typing.
- Prefer inferred types when they are clear.
- Avoid unnecessary explicit types.
- Avoid `any` unless unavoidable.
- Prefer proper narrowing over type assertions.
- Do not add redundant runtime checks when the type system already guarantees the condition.

### React

- Avoid unnecessary `useMemo` and `useCallback`.
- Do not optimize prematurely.
- Preserve component boundaries unless there is a clear reason to change them.
- Prefer existing project patterns for state, forms, and data fetching.
- Avoid unnecessary rerenders, but do not add complexity without evidence of a problem.

### Next.js

- Respect Server Component and Client Component boundaries.
- Do not add `"use client"` unless required.
- Prefer server-side logic when it fits the existing architecture.
- Do not run a full Next.js production build after every localized change.
- Run the full build when touching:
  - Next.js configuration
  - routing structure
  - middleware
  - environment handling
  - server/client boundaries
  - build-time behavior
  - deployment-related code
- Prefer targeted lint/type checks during implementation.

### Node.js / NestJS

- Follow existing module, service, controller, repository, and dependency injection patterns.
- Do not create new abstractions if existing providers/services already solve the problem.
- Avoid starting the full application just to validate isolated logic when targeted tests are available.
- Preserve dependency injection instead of introducing direct construction with `new` where the framework manages dependencies.

### Docker

- Do not rebuild Docker images after every source change unless the change affects the image or container behavior.
- Rebuild when modifying:
  - Dockerfile
  - docker-compose configuration
  - dependencies installed during image build
  - environment/build arguments
  - system packages
- Prefer validating application code outside a full Docker rebuild when possible.
- Do not pull or rebuild unchanged images unnecessarily.

## Decision rule

Before running an expensive command or reading a large amount of context, ask internally:

1. Is this required to make the implementation correct?
2. Is there a smaller targeted check that provides enough confidence?
3. Has this information already been obtained?
4. Did the relevant inputs change since the last check?

If the answer suggests the action is redundant, skip it.

The goal is to minimize unnecessary tool calls, context usage, command output, builds, and explanations without reducing code quality, correctness, safety, or maintainability.
