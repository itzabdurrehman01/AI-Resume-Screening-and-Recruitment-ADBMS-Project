const axios = require('axios');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

async function parseResume(filePath) {
  const { data } = await axios.post(`${AI_URL}/parse-resume`, { file_path: filePath }, { timeout: 60000 });
  return data;
}

async function rankCandidate(applicationId, jobRequirements, candidateProfile) {
  const { data } = await axios.post(`${AI_URL}/rank-candidate`, {
    application_id: applicationId,
    job_requirements: jobRequirements,
    candidate_profile: candidateProfile,
  }, { timeout: 30000 });
  return data;
}

async function healthCheck() {
  const { data } = await axios.get(`${AI_URL}/health`, { timeout: 5000 });
  return data;
}

module.exports = { parseResume, rankCandidate, healthCheck };
