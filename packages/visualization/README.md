# Shared visualizations

src/index.tsx exports accessible NumberControl, DataTable, EvidenceBadge and
ReferencePanel. Computation stays in experiment-core; components accept validated
data. Styling is scoped under the Studio root in the shell stylesheet.

Controls have labels, bounds and validation hints; the table has a caption,
column/row headers and a keyboard-scrollable overflow region. Evidence labels
separate illustrative, simulated and measured data. No provider calls, credentials
or private document persistence. Add additional visualizations when tasks need them.
