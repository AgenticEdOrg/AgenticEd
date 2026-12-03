# Shared Studio packages

Three private npm workspaces now provide source TypeScript/TSX exports:

- experiment-core: Zod parameter/result/metadata schemas and pure softmax math.
- experiment-registry: one validated experiment and truthful lab readiness data.
- visualization: NumberControl, DataTable, EvidenceBadge and ReferencePanel.

Labs consume packages; packages do not import lab UI. React is needed only by
visualization. Core math has no DOM, browser state or provider/network dependency.
The api-client directory remains reserved for future backend contracts and is not
a runtime workspace yet. Exact dependency versions are in the root lockfile.
