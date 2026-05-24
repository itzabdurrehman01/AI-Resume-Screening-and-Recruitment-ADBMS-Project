-- Run all database scripts in order:
-- psql -U postgres -d recruitment_db -f database/install.sql

\i schema.sql
\i triggers.sql
\i stored_procedures.sql
\i views.sql
\i seed.sql
