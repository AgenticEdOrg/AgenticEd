# PL01 - PDF Parser Evaluation

## Status

Initial parser evaluation completed on 2026-12-19.
Candidate recommended for conditional adoption.
Production ingestion is not enabled.

## Approved Scope

- Text-based PDF uploads and approved arXiv imports.
- Maximum PDF size: 20 MiB.
- Maximum pages: 100.
- Parser timeout target: 60 seconds.
- Maximum processing attempts: three.
- Isolated processing without network or AI credentials.
- No OCR, paid AI calls or production deployment.

## Parser Candidate

- Library: pypdf
- Version: 7.4.2
- License: BSD-3-Clause
- Host Python: 3.13.15
- Container Python: 3.13.18
- Mandatory additional dependencies on Python 3.13: none.
- Preserve required license notices.

## Evaluation Results

| Evaluation | Passed |
|---|---:|
| Synthetic PDF validation | 9/9 |
| Real research paper extraction | 3/3 |
| Process boundary checks | 6/6 |
| Container security checks | 9/9 |
| Isolated research paper extraction | 3/3 |
| Total | 30/30 |

## Research Paper Benchmarks

| Paper | Pages | Characters | Isolated time |
|---|---:|---:|---:|
| Attention Is All You Need | 15 | 39588 | 4.948s |
| BERT | 16 | 64099 | 1.235s |
| Retrieval-Augmented Generation | 19 | 69021 | 0.749s |

All 50 pages contained extractable text.
Maximum observed process peak RSS: 45.14 MiB.
Peak RSS was cumulative within the benchmark process.

## Research Paper Sources

- https://arxiv.org/pdf/1706.03762
- https://arxiv.org/pdf/1810.04805
- https://arxiv.org/pdf/2005.11401

## Proposed Worker Configuration

- Non-root UID and GID: 10001.
- Network: none.
- Read-only root filesystem.
- All Linux capabilities dropped.
- No-new-privileges enabled.
- Memory limit: 256 MiB.
- CPU limit: one CPU.
- Process limit: 32.
- Temporary filesystem: 16 MiB.
- Provisional extracted text limit: 1000000 characters.
- Input document mounted read-only.

Resource limits and extracted text limit remain provisional.

## Evaluated Container

Base image: python:3.13-slim

Observed base digest:

sha256:608ead88b4be5e5f73e861b3fc7cc07076c9565a907051140a252e4d7be36534

Evaluation image identifier:

sha256:891bb733a4d131ecb1e5b86aa23d475328a9f0eb14bf8e817a00ecf1e6fb8ede

The base digest was recorded from the build output.
The Dockerfile did not pin the base image by digest.

## Dependency Security Review

- Audit tool: pip-audit 2.10.1.
- Audited requirement: pypdf==7.4.2.
- No known vulnerabilities reported on evaluation date.
- Host and container dependency checks passed.
- Operating-system vulnerabilities were not audited.
- Dependency hash pinning remains pending.

## Known Limitations

- Text coverage does not establish complete extraction fidelity.
- Multi-column reading order requires further verification.
- Structured equations, tables and figures are not guaranteed.
- Scanned and image-only PDFs are outside initial scope.
- Printed page labels and detailed source anchors require testing.
- The subprocess timeout was tested using a synthetic hanging worker.
- A hard container-level execution deadline remains unverified.
- Container CPU, swap and temporary storage capacity enforcement
  require further verification.
- Memory exhaustion recovery remains unverified.
- Production workers must receive only their assigned document.
- SSRF-safe arXiv ingestion has not been implemented.
- Durable jobs, cancellation and restart recovery are not implemented.

## Outstanding ST03 Prerequisites

- Live saved-run persistence and recovery.
- Populated cross-user isolation checks.
- Restricted deletion-worker database connectivity.
- Trusted storage cleanup credential issuance.
- Physical storage deletion while workspace is deleting.
- Account recovery and deletion lifecycle verification.
- Supabase CLI migration lifecycle and failure recovery.
- Original local stack external IPv6 isolation verification.

## Decision

Recommend pypdf 7.4.2 for the initial text-based PDF scope,
subject to remaining security checks, extraction fidelity
verification and prerequisite resolution.

Do not enable dependent ingestion until required prerequisites
and approvals are satisfied.

No production deployment, paid AI execution or application
dependency changes were performed during evaluation.
