# Shared Studio shell

App.tsx implements the overview, catalog, lab entry views, navigation, theme
preference and Academy return links. studio.css scopes the design tokens/styles.
All routes have static entry files; there is no client-side SPA fallback router.

Dark/light preference uses `agenticed:studio:theme:v1`; blocked storage falls back
to an in-memory theme. Reduced motion, skip navigation and mobile layouts are
covered by browser tests. Keep calculations and experiment-specific interactions
in their lab/core modules. Planned capabilities are not presented as functional.
