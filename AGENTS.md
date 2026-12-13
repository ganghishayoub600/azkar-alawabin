---
description: Permanent project rules for أذكار الأوابين (azkar-alawabin)
---

# Project Permanent Rules — أذكار الأوابين

## 1. Context7 Documentation First (إلزامي قبل أي تعديل يعتمد على مكتبة خارجية)
- **Mandatory rule:** Before writing or modifying any code or configuration that
  depends on an external library, framework, or SDK (e.g., React, Vite,
  Tailwind CSS, Capacitor, Lucide, AndroidX/Gradle, or any third-party package),
  **always use Context7 first** to fetch the latest official documentation and
  verify the current official version.
- Follow the complete procedure in the project skill
  [`context7-docs-first`](./.agents/skills/context7-docs-first/SKILL.md)
  (resolve the library ID via Context7, query the official docs for the exact
  APIs/options, and verify against `package.json` / `android/variables.gradle`).
- If Context7 is not connected in the active session, inform the user clearly
  instead of silently guessing external library APIs.
