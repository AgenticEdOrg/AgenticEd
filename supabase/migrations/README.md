# Studio migrations

Future versioned Studio migrations belong here after schema and ownership review.
Existing SQL setup scripts in the parent directory are not moved or rerun.

Use local fixtures to test migrations, authorization and rollback. Keep tenant
policies and grants explicit. Never apply migrations to production or insert
sample production records without explicit approval. No migration is introduced
by the initial structure scaffold.
