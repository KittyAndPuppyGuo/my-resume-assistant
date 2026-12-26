export interface InterviewQuestion {
  question: string;
  referenceAnswer: string;
}

export interface MatchDimension {
  name: string;
  resumeScore: number;
  requirementScore: number;
}

export interface AnalysisResult {
  matchScore: number;
  matchSummary: string;
  strengths: string[];
  gaps: string[];
  optimizationSuggestions: string[];
  coverLetter: string;
  interviewQuestions: InterviewQuestion[];
  matchDimensions?: MatchDimension[];
}

export type AnalyzeResponse =
  | { ok: true; data: AnalysisResult; analysisId?: string }
  | { ok: false; error: { code: string; message: string } };
