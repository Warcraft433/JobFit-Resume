import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import type { ApiResponse } from '../types';

const SAMPLE_JOBS = {
  frontend: `We are seeking a Frontend Developer to build responsive web applications using React, JavaScript, TypeScript, HTML, CSS, REST APIs, accessibility best practices, and automated testing. The ideal candidate collaborates with designers and backend engineers, writes maintainable components, and improves web performance.`,
  designer: `We are looking for a Product Designer experienced in user research, wireframing, prototyping, design systems, Figma, accessibility, usability testing, and cross-functional collaboration. You will turn complex workflows into clear, intuitive product experiences.`,
  data: `We are seeking a Data Analyst with SQL, spreadsheets, dashboarding, data visualization, Python, statistical analysis, and stakeholder communication skills. Responsibilities include cleaning datasets, identifying trends, and presenting evidence-based recommendations.`,
};

export const JobAnalyzerPage: React.FC = () => {
  const [jobText, setJobText] = useState<string>(SAMPLE_JOBS.frontend);
  const [jobTitle, setJobTitle] = useState<string>('Frontend Developer');
  const [company, setCompany] = useState<string>('TechCorp');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);

  const navigate = useNavigate();

  const fetchJobs = async () => {
    try {
      const res = await apiClient.get<ApiResponse<any[]>>('/jobs');
      if (res.data.success) {
        setJobs(res.data.data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const wordCount = jobText.trim() ? jobText.trim().split(/\s+/).length : 0;

  const handleAnalyze = async () => {
    if (!jobText.trim()) {
      alert('Paste a job description first.');
      return;
    }
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysis(null);
    try {
      // 1. Create or save vacancy in backend
      const createRes = await apiClient.post<ApiResponse<any>>('/jobs', {
        jobTitle: jobTitle || 'Target Vacancy',
        company: company || 'Company',
        jobDescription: jobText,
        location: 'Remote',
      });

      if (createRes.data.success && createRes.data.data) {
        const jobId = createRes.data.data.id;
        // 2. Run analysis
        const anRes = await apiClient.post<ApiResponse<any>>(`/jobs/${jobId}/analyze`);
        if (anRes.data.success) setAnalysis(anRes.data.data);
        fetchJobs();
      }
    } catch (error: any) {
      setAnalysisError(error?.response?.data?.message || 'The job could not be analyzed. Check the connection and try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const matchedList: string[] = analysis?.matchedSkills || [];
  const missingList: string[] = analysis?.missingSkills || [];

  return (
    <div>
      {/* Pagehead */}
      <div className="pagehead">
        <div>
          <div className="eyebrow">STEP 01 · UNDERSTAND THE ROLE</div>
          <h1>Job description analyzer</h1>
          <p>Paste a job posting to identify relevant skills and requirements against your existing profile.</p>
        </div>
        <span className="pill blue">Profile connected · {jobs.length} Vacancies</span>
      </div>

      <div className="content-layout">
        {/* Left Card: Input Job */}
        <section className="card">
          <h2>Paste the job description</h2>
          <p className="sub">
            Include the responsibilities, required skills and preferred qualifications for the most useful analysis.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Target Job Title</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Frontend Developer"
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Company</label>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Acme Corp"
              />
            </div>
          </div>

          <div className="field">
            <label>Job description</label>
            <textarea
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
              placeholder="Example: We are looking for a Frontend Developer with React, TypeScript, accessibility and API integration experience..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="hint">
              <span>{wordCount}</span> words · Your input stays private in this workspace
            </span>
            <button className="btn primary" onClick={handleAnalyze} disabled={isAnalyzing}>
              {isAnalyzing ? 'Analyzing...' : '✦ Analyze requirements'}
            </button>
          </div>

          <div className="section-head">
            <h2>Try sample job descriptions</h2>
          </div>

          <div className="chips">
            <button
              type="button"
              className="chip"
              onClick={() => {
                setJobText(SAMPLE_JOBS.frontend);
                setJobTitle('Frontend Developer');
                setCompany('TechCorp');
              }}
            >
              Frontend Developer
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setJobText(SAMPLE_JOBS.designer);
                setJobTitle('Product Designer');
                setCompany('DesignStudio');
              }}
            >
              Product Designer
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setJobText(SAMPLE_JOBS.data);
                setJobTitle('Data Analyst');
                setCompany('AnalyticsLab');
              }}
            >
              Data Analyst
            </button>
          </div>
        </section>

        {/* Right Card: Analysis Results */}
        <aside className="card">
          <h2>What the analysis reveals</h2>
          <p className="sub">A clear comparison, not a promise of ATS scores or interview outcomes.</p>

          {analysisError && <div className="callout" role="alert">{analysisError}</div>}

          {analysis && (
            <div className="resultbox" aria-live="polite">
              {analysis.legacyResult && <p className="hint">Legacy analysis: the saved result predates evidence mapping. Analyze this role again for a current comparison.</p>}
              <h3>{analysis.matchScore == null ? 'No comparable score yet' : `Heuristic fit · ${analysis.matchScore}%`}</h3>
              {analysis.coverage && <p className="hint">Recognized requirements: {analysis.coverage.recognizedRequirements ?? 0} · Not classified: {analysis.coverage.unclassifiedRequirements ?? 0}</p>}
              <p className="hint">{analysis.scoreDisclaimer || 'Guidance only; profile details are user-provided and not independently verified.'}</p>
            </div>
          )}

          <div className="resultbox">
            <h3>✓ Matched skills</h3>
            <div className="chips">
              {matchedList.map((s: string, idx: number) => (
                <span key={idx} className="chip match">
                  {s}
                </span>
              ))}
              {analysis && matchedList.length === 0 && <span className="hint">No matching skills were detected.</span>}
            </div>
          </div>

          {analysis && !analysis.legacyResult && Array.isArray(analysis.requirements) && (
            <div className="resultbox">
              <h3>Requirement evidence</h3>
              {analysis.requirements.length === 0 && <p className="hint">No catalogued skill requirements were detected. Review the unclassified items below.</p>}
              {analysis.requirements.map((requirement: any, idx: number) => (
                <div key={requirement.id || `${requirement.requirementText}-${idx}`} style={{ padding: '10px 0', borderBottom: '1px solid var(--border, #e5e7eb)' }}>
                  <b>{requirement.requirementText}</b>
                  <span className={`pill ${requirement.matchStatus === 'MATCHED' ? 'green' : 'red'}`} style={{ marginLeft: 8 }}>{requirement.matchStatus || (requirement.matched ? 'MATCHED' : 'GAP')}</span>
                  {requirement.evidenceSources?.length ? requirement.evidenceSources.map((source: any, sourceIndex: number) => (
                    <p className="hint" key={`${source.recordId || source.label}-${sourceIndex}`}><b>{source.recordType}</b> · {source.label}: {source.excerpt}</p>
                  )) : <p className="hint">No supporting profile record found.</p>}
                </div>
              ))}
              {!!analysis.unclassifiedRequirements?.length && <><h4>Not classified by the current catalog</h4><ul>{analysis.unclassifiedRequirements.map((text: string, i: number) => <li key={`${text}-${i}`}>{text}</li>)}</ul></>}
            </div>
          )}

          <div className="resultbox">
            <h3>⌕ Requirements to verify</h3>
            <div className="chips">
              {missingList.map((s: string, idx: number) => (
                <span key={idx} className="chip missing">
                  {s}
                </span>
              ))}
              {analysis && missingList.length === 0 && <span className="hint">No missing skills were detected.</span>}
            </div>
            <p className="hint" style={{ margin: '10px 0 0' }}>
              These are requirements detected from the posting. Resume generation only uses information in your profile.
            </p>
          </div>

          <div className="callout">
            The rule-based resume generator prioritizes documented skills and relevant experience, while clearly flagging gaps.
          </div>

          {analysis && (
            <button
              className="btn primary"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={() => navigate(analysis?.jobId ? `/resumes?jobId=${analysis.jobId}` : '/resumes')}
            >
              Generate tailored resume →
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};
