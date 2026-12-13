---
name: context7-docs-first
description: >-
  ALWAYS activate and follow this permanent project rule before writing,
  modifying, upgrading, or troubleshooting any code or configuration that
  depends on an external library or framework (e.g., React, Vite, Tailwind CSS,
  Capacitor, Lucide, AndroidX/Gradle plugins, or any npm/Maven dependency).
  Requires querying Context7 first to fetch the latest official documentation
  and version details before making code edits.
---

# Context7 Official Documentation First (قاعدة Context7 الدائمة)

## Mandatory Rule
Before writing or modifying **any** code, configuration, or integration that
depends on an external library, SDK, or framework in this project, you **MUST**
use the **Context7** tool first to fetch the latest official documentation and
current official version details.

> **القاعدة الدائمة:** قبل كتابة أو تعديل أي كود يعتمد على مكتبة خارجية، استخدم أداة **Context7** أولاً لجلب أحدث توثيق وإصدار رسمي.

## Required Workflow

1. **Identify External Dependencies**:
   Check `package.json` (and `android/build.gradle` / `android/variables.gradle`
   for Android/Capacitor changes) to determine the exact external libraries and
   installed versions involved (such as `react`, `vite`, `tailwindcss`,
   `@capacitor/*`, `lucide-react`, `@fontsource/*`, or any newly added package).
2. **Resolve Library in Context7**:
   Call Context7's library-resolution tool (e.g., `resolve-library-id`) for
   each relevant external library to obtain its canonical Context7 library ID
   and verify the latest official version.
3. **Fetch Official Docs via Context7**:
   Call Context7's documentation query tool (e.g., `query-docs` or
   `get-library-docs`) targeting the specific APIs, hooks, configuration
   options, migration notes, or breaking changes relevant to the task.
4. **Align Implementation with Verified Docs**:
   Write or edit code strictly according to the fetched official documentation
   and verified APIs — never rely solely on memory for external library
   signatures, options, or version behavior.
5. **If Context7 Is Unavailable**:
   If Context7 MCP tools are not connected in the current session, explicitly
   notify the user that the `context7-docs-first` project rule requires
   Context7 and ask whether to connect Context7 first or approve an
   alternative documentation lookup before editing code.

## Scope
- Applies to all frontend (`src/`, `index.html`, `vite.config.ts`, `package.json`),
  Capacitor (`capacitor.config.ts`), Android (`android/`), and CI/CD
  (`.github/workflows/`) code changes involving external libraries or actions.
- Purely internal edits touching only project-owned logic/data without external
  library API usage do not require a Context7 lookup.
