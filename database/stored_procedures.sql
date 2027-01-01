-- Stored Procedures for candidate ranking and secure operations

-- Calculate and store candidate score for an application
-- Formula: Skill Match 50% + Experience 30% + Education 20%
CREATE OR REPLACE FUNCTION calculate_candidate_score(p_application_id UUID)
RETURNS DECIMAL
LANGUAGE plpgsql
AS $$
DECLARE
    p_overall_score DECIMAL := 0;
    v_job_id UUID;
    v_candidate_id UUID;
    v_required_skills JSONB;
    v_min_experience DECIMAL;
    v_skill_score DECIMAL := 0;
    v_exp_score DECIMAL := 0;
    v_edu_score DECIMAL := 0;
    v_matched_skills INTEGER := 0;
    v_total_required INTEGER := 0;
    v_candidate_exp_years DECIMAL := 0;
    v_education_count INTEGER := 0;
    v_exp_source TEXT := 'none';
BEGIN
    SELECT a.job_id, a.candidate_id, j.required_skills, j.min_experience_years
    INTO v_job_id, v_candidate_id, v_required_skills, v_min_experience
    FROM applications a
    JOIN jobs j ON j.job_id = a.job_id
    WHERE a.application_id = p_application_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Application not found: %', p_application_id;
    END IF;

    -- Skill match score (50%)
    SELECT COUNT(*) INTO v_total_required
    FROM jsonb_array_elements_text(COALESCE(v_required_skills, '[]'::jsonb));

    IF v_total_required > 0 THEN
        SELECT COUNT(*) INTO v_matched_skills
        FROM candidate_skills cs
        JOIN skills s ON s.skill_id = cs.skill_id
        WHERE cs.candidate_id = v_candidate_id
          AND LOWER(s.skill_name) IN (
              SELECT LOWER(value::text)
              FROM jsonb_array_elements_text(v_required_skills) AS value
          );
        v_skill_score := LEAST(100, (v_matched_skills::DECIMAL / v_total_required) * 100);
    ELSE
        v_skill_score := 50;
    END IF;

    -- Experience score (30%)
    -- Count the different months worked, so short jobs count and overlapping jobs count once.
    -- A job without an end date only runs until today when the resume says it is current.
    SELECT COUNT(DISTINCT m.month) / 12.0 INTO v_candidate_exp_years
    FROM experience e
    CROSS JOIN LATERAL generate_series(
        date_trunc('month', e.start_date::timestamp),
        LEAST(e.end_date, CURRENT_DATE)::timestamp - INTERVAL '1 day',
        INTERVAL '1 month'
    ) AS m(month)
    WHERE e.candidate_id = v_candidate_id
      AND e.start_date IS NOT NULL
      AND (e.end_date IS NOT NULL OR e.is_current);

    IF v_candidate_exp_years > 0 THEN
        v_exp_source := 'job dates';
    ELSE
        -- No job dates: use the number of years the resume itself states, if any.
        SELECT (r.parsed_content->>'stated_years')::DECIMAL INTO v_candidate_exp_years
        FROM applications a
        JOIN resumes r ON r.resume_id = a.resume_id
        WHERE a.application_id = p_application_id
          AND jsonb_typeof(r.parsed_content->'stated_years') = 'number';
        v_candidate_exp_years := COALESCE(v_candidate_exp_years, 0);
        IF v_candidate_exp_years > 0 THEN
            v_exp_source := 'stated in resume';
        END IF;
    END IF;

    IF v_min_experience > 0 THEN
        v_exp_score := LEAST(100, (v_candidate_exp_years / v_min_experience) * 100);
    ELSE
        v_exp_score := CASE WHEN v_candidate_exp_years > 0 THEN 80 ELSE 50 END;
    END IF;

    -- Education score (20%)
    SELECT COUNT(*) INTO v_education_count
    FROM education ed WHERE ed.candidate_id = v_candidate_id;
    v_edu_score := LEAST(100, v_education_count * 33.33);

    p_overall_score := ROUND(
        (v_skill_score * 0.50) + (v_exp_score * 0.30) + (v_edu_score * 0.20),
        2
    );

    INSERT INTO candidate_scores (
        application_id, skill_match_score, experience_score,
        education_score, overall_score, ranking_details
    ) VALUES (
        p_application_id, v_skill_score, v_exp_score, v_edu_score, p_overall_score,
        jsonb_build_object(
            'matched_skills', v_matched_skills,
            'required_skills', v_total_required,
            'experience_years', ROUND(v_candidate_exp_years, 2),
            'experience_source', v_exp_source,
            'education_records', v_education_count
        )
    )
    ON CONFLICT (application_id) DO UPDATE SET
        skill_match_score = EXCLUDED.skill_match_score,
        experience_score = EXCLUDED.experience_score,
        education_score = EXCLUDED.education_score,
        overall_score = EXCLUDED.overall_score,
        ranking_details = EXCLUDED.ranking_details,
        calculated_at = NOW();

    RETURN p_overall_score;
END;
$$;

-- Secure application submission (returns new application id)
CREATE OR REPLACE FUNCTION submit_application(
    p_job_id UUID,
    p_candidate_id UUID,
    p_resume_id UUID,
    p_cover_letter TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_job_status VARCHAR;
    v_application_id UUID;
BEGIN
    SELECT status INTO v_job_status FROM jobs WHERE job_id = p_job_id FOR UPDATE;

    IF v_job_status != 'open' THEN
        RAISE EXCEPTION 'Job is not open for applications';
    END IF;

    IF EXISTS (
        SELECT 1 FROM applications
        WHERE job_id = p_job_id AND candidate_id = p_candidate_id
    ) THEN
        RAISE EXCEPTION 'Already applied to this job';
    END IF;

    INSERT INTO applications (job_id, candidate_id, resume_id, cover_letter, status)
    VALUES (p_job_id, p_candidate_id, p_resume_id, p_cover_letter, 'pending')
    RETURNING application_id INTO v_application_id;

    RETURN v_application_id;
END;
$$;

-- Full-text search resumes
CREATE OR REPLACE FUNCTION search_resumes(
    p_query TEXT,
    p_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
    resume_id UUID,
    candidate_id UUID,
    file_name VARCHAR,
    rank REAL,
    snippet TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.resume_id,
        r.candidate_id,
        r.file_name,
        ts_rank(r.search_vector, plainto_tsquery('english', p_query)) AS rank,
        ts_headline('english', COALESCE(r.parsed_content::text, r.file_name),
                    plainto_tsquery('english', p_query)) AS snippet
    FROM resumes r
    WHERE r.search_vector @@ plainto_tsquery('english', p_query)
      AND r.is_active = TRUE
    ORDER BY rank DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Full-text search jobs
CREATE OR REPLACE FUNCTION search_jobs(
    p_query TEXT,
    p_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
    job_id UUID,
    title VARCHAR,
    department VARCHAR,
    rank REAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        j.job_id,
        j.title,
        j.department,
        ts_rank(j.search_vector, plainto_tsquery('english', p_query)) AS rank
    FROM jobs j
    WHERE j.search_vector @@ plainto_tsquery('english', p_query)
      AND j.status = 'open'
    ORDER BY rank DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;
