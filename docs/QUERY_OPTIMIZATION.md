# Query Optimization (EXPLAIN ANALYZE)

Run these in PostgreSQL to demonstrate optimization for ADBMS evaluation.

## 1. Full-Text Resume Search (Indexed GIN)

```sql
EXPLAIN ANALYZE
SELECT resume_id, candidate_id, file_name,
       ts_rank(search_vector, plainto_tsquery('english', 'Python React'))
FROM resumes
WHERE search_vector @@ plainto_tsquery('english', 'Python React')
  AND is_active = TRUE
ORDER BY ts_rank DESC
LIMIT 20;
```

**Expected:** Bitmap Index Scan on `idx_resumes_search` (GIN index).

## 2. Candidate Rankings View

```sql
EXPLAIN ANALYZE
SELECT * FROM v_candidate_rankings
WHERE job_id = 'your-job-uuid-here'
ORDER BY rank_position
LIMIT 50;
```

## 3. Application Analytics (Aggregated)

```sql
EXPLAIN ANALYZE
SELECT job_id, COUNT(*), AVG(overall_score)
FROM applications a
JOIN candidate_scores cs ON cs.application_id = a.application_id
GROUP BY job_id;
```

Compare with materialized view:

```sql
EXPLAIN ANALYZE SELECT * FROM mv_dashboard_stats;
```

## 4. Skill Search with Index

```sql
EXPLAIN ANALYZE
SELECT * FROM skills WHERE skill_name ILIKE '%python%';
-- Uses idx_skill_search for exact/prefix matches
```

## Optimization Techniques Applied

1. **B-tree indexes** on foreign keys and filter columns (status, email)
2. **GIN indexes** on `tsvector` columns for full-text search
3. **GIN index** on `parsed_content` JSONB for skill queries
4. **Materialized view** `mv_dashboard_stats` for dashboard (avoid repeated aggregations)
5. **Views** pre-join common HR queries (`v_candidate_rankings`)
6. **Stored functions** reduce round-trips for ranking logic

## Before/After Example

```sql
-- Without index (sequential scan) - for demo only, do not drop in production
EXPLAIN ANALYZE SELECT * FROM resumes WHERE parsed_content::text LIKE '%Python%';

-- With full-text index
EXPLAIN ANALYZE SELECT * FROM search_resumes('Python developer', 20);
```

Document the `cost`, `rows`, and `execution time` from EXPLAIN ANALYZE output in your project report.
