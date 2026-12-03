# Publishing the Studio foundation

Studio source lives in `apps/studio`; Vite output in `apps/studio/dist` is ignored
by Git. Publishing the Academy repository without copying that output does not
create `/studio/`. The existing static publisher does not automatically run Vite.

From the AgenticEd repository, run:

```powershell
npm.cmd run prepare:studio
```

This builds Studio and copies only public build files into the tracked `studio/`
directory. Commit the generated folder together with source changes and the
homepage link, then push using the existing Academy deployment process. No new
hosting service, SPA fallback, database or provider key is needed. This command
does not commit, push or deploy. Keep CNAME and the certification publisher intact.
Remote Pages source settings have not been inspected; this packaging targets the
existing repository-root static publishing layout.

After deployment, check `/studio/`, `/studio/conceptlab/`,
`/studio/conceptlab/softmax/`, `/studio/inferencelab/` and `/studio/paper2lab/`.
Refresh each directly and verify the homepage navigation's AI Studio link. Only the
foundation softmax experiment is implemented; remaining lab features are planned.

Validate the actual publishing folder locally:

```powershell
$env:STUDIO_PREVIEW_SOURCE = 'published'
$env:STUDIO_PREVIEW_PORT = '4185'
npm.cmd run test:studio-routes
npm.cmd run test:e2e
```

Re-run preparation after every Studio source change. The copier rejects symlinks
and unexpected file types and preserves previous hashed assets so cached pages
can still load. It never clears unrelated Academy files. For rollback, revert
the source, generated entry pages and homepage changes together; retained assets
are harmless. Public deployment remains a separate maintainer action.
