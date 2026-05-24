-- Triggers for audit logging and automatic updates

-- Update search vector on resume insert/update
CREATE OR REPLACE FUNCTION update_resume_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.file_name, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.parsed_content::text, '')), 'B');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_resume_search_vector
    BEFORE INSERT OR UPDATE OF parsed_content, file_name ON resumes
    FOR EACH ROW EXECUTE PROCEDURE update_resume_search_vector();

-- Update job search vector
CREATE OR REPLACE FUNCTION update_job_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(NEW.department, '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_job_search_vector
    BEFORE INSERT OR UPDATE OF title, description, department ON jobs
    FOR EACH ROW EXECUTE PROCEDURE update_job_search_vector();

-- Auto-update users.updated_at
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE PROCEDURE update_timestamp();

CREATE TRIGGER trg_candidates_updated
    BEFORE UPDATE ON candidates
    FOR EACH ROW EXECUTE PROCEDURE update_timestamp();

CREATE TRIGGER trg_jobs_updated
    BEFORE UPDATE ON jobs
    FOR EACH ROW EXECUTE PROCEDURE update_timestamp();

CREATE TRIGGER trg_applications_updated
    BEFORE UPDATE ON applications
    FOR EACH ROW EXECUTE PROCEDURE update_timestamp();

-- Audit log on application insert
CREATE OR REPLACE FUNCTION audit_application_insert()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
    SELECT c.user_id, 'APPLICATION_SUBMITTED', 'application', NEW.application_id::text,
           jsonb_build_object('job_id', NEW.job_id, 'status', NEW.status)
    FROM candidates c WHERE c.candidate_id = NEW.candidate_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_application_insert
    AFTER INSERT ON applications
    FOR EACH ROW EXECUTE PROCEDURE audit_application_insert();

-- Audit log on resume upload
CREATE OR REPLACE FUNCTION audit_resume_upload()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
    SELECT c.user_id, 'RESUME_UPLOADED', 'resume', NEW.resume_id::text,
           jsonb_build_object('file_name', NEW.file_name, 'file_size', NEW.file_size)
    FROM candidates c WHERE c.candidate_id = NEW.candidate_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_resume_upload
    AFTER INSERT ON resumes
    FOR EACH ROW EXECUTE PROCEDURE audit_resume_upload();

-- Notify candidate on application status change
CREATE OR REPLACE FUNCTION notify_application_status()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO notifications (user_id, title, message, type)
        SELECT c.user_id,
               'Application Status Updated',
               'Your application status changed to: ' || NEW.status,
               'application'
        FROM candidates c WHERE c.candidate_id = NEW.candidate_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_notify_application_status
    AFTER UPDATE OF status ON applications
    FOR EACH ROW EXECUTE PROCEDURE notify_application_status();

-- Audit login (called from application layer, helper function)
CREATE OR REPLACE FUNCTION log_audit_event(
    p_user_id UUID,
    p_action VARCHAR,
    p_entity_type VARCHAR DEFAULT NULL,
    p_entity_id VARCHAR DEFAULT NULL,
    p_details JSONB DEFAULT NULL,
    p_ip_address INET DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
    VALUES (p_user_id, p_action, p_entity_type, p_entity_id, p_details, p_ip_address);
END;
$$ LANGUAGE plpgsql;
