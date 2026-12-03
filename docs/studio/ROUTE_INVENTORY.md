# Protected route and storage inventory

Baseline Git revision: `548195e34f464bff460c17f00c9efd74cc05167f`. Captured during ST-01 on 2026-12-02.

35 existing HTML routes and 83 public assets are enumerated in
[the machine-readable inventory](../../tests/studio/fixtures/legacy-inventory.json).
This is a preservation inventory, not permission to deploy all repository files.

## Routes

| Existing route | Owner / preservation note |
|---|---|
| `/animations/LLM Inference/Lecture 1/preview.html` | Existing educational animation; preserve nested path and spaces |
| `/animations/RAG/Lecture 1/preview.html` | Existing educational animation; preserve nested path and spaces |
| `/approach.html` | Academy static page |
| `/assessment.html` | Academy static page |
| `/blog/index.html` | Existing blog content and navigation |
| `/blog/prompt-injection-explained.html` | Existing blog content and navigation |
| `/blog/what-is-an-ai-agent.html` | Existing blog content and navigation |
| `/blog/why-we-teach-safety-from-day-one.html` | Existing blog content and navigation |
| `/certificate.html` | Academy static page |
| `/certifications/certificate.html` | Published copy from Certifications repository; retain query-based levels and UUID verification |
| `/certifications/course.html` | Published copy from Certifications repository; retain query-based levels and UUID verification |
| `/certifications/exam.html` | Published copy from Certifications repository; retain query-based levels and UUID verification |
| `/certifications/index.html` | Published copy from Certifications repository; retain query-based levels and UUID verification |
| `/dashboard.html` | Academy static page |
| `/faq.html` | Academy static page |
| `/feedback.html` | Academy static page |
| `/framework.html` | Academy static page |
| `/glossary.html` | Academy static page |
| `/index.html` | Academy static page |
| `/international-advisory-board/index.html` | Academy static page |
| `/learn.html` | Academy static page |
| `/plan.html` | Academy static page |
| `/portfolio.html` | Academy static page |
| `/privacy.html` | Academy static page |
| `/quiz.html` | Academy static page |
| `/research-agent.html` | Academy static page |
| `/rubric.html` | Academy static page |
| `/sessions.html` | Academy static page |
| `/tools.html` | Academy static page |
| `/week1.html` | Foundations lesson; preserve autosave, quiz and progress links |
| `/week2.html` | Foundations lesson; preserve autosave, quiz and progress links |
| `/week3.html` | Foundations lesson; preserve autosave, quiz and progress links |
| `/week4.html` | Foundations lesson; preserve autosave, quiz and progress links |
| `/week5.html` | Foundations lesson; preserve autosave, quiz and progress links |
| `/week6.html` | Foundations lesson; preserve autosave, quiz and progress links |

Directory aliases `/`, `/blog/`, `/certifications/` and
`/international-advisory-board/` resolve to their index.html. Preserve query
parameters such as `week`, `level`, `mode`, `id` and feedback `from`; do not
replace them with a global Studio router.

## Storage contracts

| Key pattern | Scope and consumer |
|---|---|
| `agenticed:current-level` | localStorage |
| `agenticed:current-week` | localStorage |
| `agenticed:visited:week{n}` | localStorage |
| `agenticed:autosave:{page}:{field}` | localStorage |
| `agenticed:quiz:week{n}` | localStorage |
| `agenticed:assessment:{mode}` | localStorage |
| `agenticed_portfolio` | localStorage |
| `agenticed_certs:course:{level}` | localStorage |
| `agenticed_certs:exam:{level}` | localStorage |
| `agenticed_certs:pending:{level}` | sessionStorage |
| `agenticed_certs:mine` | localStorage |
| `agenticed_session_started` | sessionStorage |
| `agenticed:country-recorded:v1` | sessionStorage |
| `agenticed:announce` | localStorage; announcement dismissal |

Do not migrate or clear these keys in Studio. Reserve `agenticed:studio:` for
new local state after schema/version review. No credentials or private paper
content in local persistence by default.

## Protected integrations

- `site.css`, `site.js`, `lesson.css`, `lesson.js`, `progress.js`: styling,
  navigation, autosave and progress.
- `metrics-config.js`, `analytics.js`, `impact-metrics.js`, `page-views.js`:
  public metrics; absence of data is not zero. Country codes are approximate.
- `chatbot/widget/*` and the configured API meta tag: preserve the assistant.
- Supabase certificate lookup and certification source publishing: no production
  migrations or source/generated-copy edits in ST-01.
- `CNAME`, images, notebooks, PDFs, existing animations and source content.

## Current findings (not introduced by Studio)

| ID | Evidence / limitation | Follow-up |
|---|---|
| BASE-01 | Certificate issuance accepts a client-provided passing score; SQL does not prove exam completion. | Separate certification integrity work; never use it as Studio authentication. |
| BASE-02 | Learners is a session count, not unique people; public country submissions can be spoofed. | Preserve metric definitions; avoid learning-outcome claims. |
| BASE-03 | Chatbot has process-local limiting and logs a question excerpt; no private tenant or global budget boundary. | Keep separate from Studio; implement ST-03/ST-04 controls. |
| BASE-04 | Original master brief missing from workspace and local history. | Resolved by labeled reconstruction and old-path pointer; not byte-for-byte recovery. |
| BASE-05 | Pages publication settings and chatbot runtime health are unavailable locally. | Verify before deployment; no publication change here. |
| BASE-06 | Chatbot README/test naming overstates absence of invention; citation existence is insufficient proof. | Use claim-support evaluation for Paper2Lab. |
| BASE-07 | Existing docs refer to older domains/paths and no-account promises. | Targeted reconciliation before accounts or privacy changes launch. |

Static inspection found no missing local file destinations among the `a`,
`script`, `link` and `img` attributes in these 35 pages. This excludes external
URLs, fragment validity, dynamically constructed links and runtime service health.
No legacy site source was changed to hide failures.
