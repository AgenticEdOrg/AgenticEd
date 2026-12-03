# AI Studio implementation tracker

## Homepage metrics merge repair

The completed merge omitted the impact-metrics.js script from index.html while
retaining its counter elements. Restored the script alongside the chatbot script.
No database writes or counter resets. Verify both integrations remain present
when resolving future script-tag conflicts.

## 2026-12-02: Homepage impact strip

- Replaced No signup and certification tiers with Learners, Visits,
  Certificates issued and four available courses (Foundations plus three prep courses).
- Learners retains the existing session total with a definition tooltip; it is
  not a deduplicated person count. Certificates likewise count issued records.
- Countries represented is optional and hidden until its aggregate RPC returns
  a positive count. learning_reach.sql is prepared but has not been applied.
- Country labels come from learner feedback, not visitor geolocation. Free-text
  spelling variants can overcount; canonical country codes are future work.
- No production data or deployment changes. Live database and browser checks pending.

## 2026-12-02: Public page views

User authorized adapting the DeepAgentLabs Hits.sh pattern. Implemented a shared
script and badges on the six existing lesson pages; Studio routes do not yet exist.
The broader Studio implementation remains pending architecture approval.

- Production hosts: agenticedacademy.com and www.agenticedacademy.com.
- Only allowlisted lesson loads request the incrementing Hits.sh image.
- Badge reads use Shields dynamic JSON, not an incrementing badge image.
- Counts are page loads, not unique learners; no invented starting totals.
- Empty snapshot file is intentional. No scheduled snapshot updater is configured;
  a future updater must read statistics without requesting incrementing images.
- Unavailable counts remain hidden. Existing Supabase analytics remain separate.
- Privacy text describes the third-party requests.
- Add approved Studio paths to the shared allowlist when those pages exist.
- Not deployed. Live service behavior and visual browser checks remain unverified.

## Browsing-country tracking update

Supersedes feedback-country notes above. Production pages use Country.is and submit only an ISO country code to Supabase. Countries are deduplicated globally and successful submissions skipped for the rest of the tab session. Preview hosts are excluded. Homepage waits for recording before reading totals. Privacy updated. SQL prepared, not applied; not deployed. No historical backfill. Public client analytics can be spoofed and service outages affect coverage.
