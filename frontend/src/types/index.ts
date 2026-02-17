// ─── Auth ───
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'hr_manager' | 'hr_executive' | 'viewer';
  is_active: boolean;
  created_at: string;
}
export interface LoginRequest { email: string; password: string }
export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

// ─── Candidate ───
export interface CandidateListItem {
  id: string;
  session_id: string;
  role_applied: string;
  status: string;
  overall_score: number | null;
  rank: number | null;
  application_date: string;
  full_name: string | null;
  email: string | null;
}
export interface CandidateListResponse {
  data: CandidateListItem[];
  total: number;
  page: number;
  per_page: number;
}
export interface PersonalInfo {
  full_name: string; email: string; phone: string;
  city: string; state: string; date_of_birth: string;
  age: number | null; linkedin_url: string | null;
}
export interface Education {
  qualification_level: string; field_of_study: string;
  institution: string; graduation_year: number | null;
  grade_percentage: number | null; certifications: string[];
}
export interface WorkExperience {
  job_title: string; company_name: string;
  start_date: string | null; end_date: string;
  responsibilities: string; reason_for_leaving: string;
  employment_type: string;
}
export interface Compensation {
  last_ctc_annual: number | null; last_salary_monthly: number | null;
  expected_ctc: number | null; notice_period_days: number | null;
  salary_hike_percentage: number | null;
}
export interface Assessment {
  typing_wpm: number | null; typing_accuracy: number | null;
  communication_score: number | null; role_fit_score: number | null;
  stability_score: number | null; experience_score: number | null;
  skills_score: number | null; ai_summary: string | null;
}
export interface InterviewResponse {
  question_id: string; question_text: string;
  answer_text: string; phase: string | null;
}
export interface AIObservation {
  category: string; observation_text: string;
  confidence_score: number;
}
export interface CandidateProfile {
  id: string; session_id: string; role_applied: string;
  status: string; overall_score: number | null; rank: number | null;
  application_date: string;
  personal_info: PersonalInfo | null;
  education: Education[];
  work_experience: WorkExperience[];
  compensation: Compensation | null;
  assessment: Assessment | null;
  interview_responses: InterviewResponse[];
  ai_observations: AIObservation[];
}

// ─── Dashboard ───
export interface DashboardStats {
  total_candidates: number;
  by_status: Record<string, number>;
  by_role: Record<string, number>;
  avg_scores: Record<string, number>;
  completion_rate: number;
  this_month: number; this_week: number; today: number;
}
export interface FunnelStage { stage: string; count: number }
export interface ScoreDistribution {
  distribution: Record<string, number>;
  total_scored: number; avg_score: number;
  min_score: number; max_score: number;
}

// ─── Scoring ───
export interface ScoredCandidate {
  candidate_id: string; full_name: string | null;
  role_applied: string; overall_score: number | null;
  rank: number | null; status: string;
  experience_score: number | null; skills_score: number | null;
  stability_score: number | null; communication_score: number | null;
  role_fit_score: number | null;
}

// ─── Scheduling ───
export interface InterviewSlot {
  id: string; start_time: string; end_time: string;
  interviewer_name: string; role: string | null;
}
export interface ScheduledInterview {
  booking_id: string; candidate_id: string;
  candidate_name: string | null; status: string;
  start_time: string | null; end_time: string | null;
  interviewer: string | null;
}
