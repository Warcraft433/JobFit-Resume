import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import type { Achievement, ApiResponse, Certification } from '../types';

export const ResumeBuilderPage: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [skills, setSkills] = useState<any[]>([]);
  const [experiences, setExperiences] = useState<any[]>([]);
  const [educations, setEducations] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('Clean ATS');
  const [paperColor, setPaperColor] = useState<string>('#E10600');
  const [resumeTitle, setResumeTitle] = useState<string>('My Tailored Resume');
  const [targetRole, setTargetRole] = useState<string>('Software Engineer');
  const [resumes, setResumes] = useState<any[]>([]);
  const [activeVersion, setActiveVersion] = useState<any | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingResume, setLoadingResume] = useState(true);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const fetchData = async () => {
      setLoadingResume(true);
      try {
        const results = await Promise.allSettled([
          apiClient.get<ApiResponse<any[]>>('/jobs'),
          apiClient.get<ApiResponse<any[]>>('/resumes'),
          apiClient.get<ApiResponse<any>>('/profile'),
          apiClient.get<ApiResponse<any[]>>('/profile/skills'),
          apiClient.get<ApiResponse<any[]>>('/experience'),
          apiClient.get<ApiResponse<any[]>>('/education'),
          apiClient.get<ApiResponse<any[]>>('/projects'),
        ]);

        const [jobsRes, resumesRes, profRes, skRes, expRes, eduRes, projRes] = results;

        if (profRes.status === 'fulfilled' && profRes.value.data?.success && profRes.value.data.data) {
          setProfile(profRes.value.data.data);
          if (profRes.value.data.data.professionalHeadline) {
            setTargetRole(profRes.value.data.data.professionalHeadline);
          }
        }
        if (skRes.status === 'fulfilled' && skRes.value.data?.success && Array.isArray(skRes.value.data.data)) {
          setSkills(skRes.value.data.data);
        }
        if (expRes.status === 'fulfilled' && expRes.value.data?.success && Array.isArray(expRes.value.data.data)) {
          setExperiences(expRes.value.data.data);
        }
        if (eduRes.status === 'fulfilled' && eduRes.value.data?.success && Array.isArray(eduRes.value.data.data)) {
          setEducations(eduRes.value.data.data);
        }
        if (projRes.status === 'fulfilled' && projRes.value.data?.success && Array.isArray(projRes.value.data.data)) {
          setProjects(projRes.value.data.data);
        }

        if (jobsRes.status === 'fulfilled' && jobsRes.value.data?.success && Array.isArray(jobsRes.value.data.data)) {
          setJobs(jobsRes.value.data.data);
          const queryJobId = searchParams.get('jobId');
          const available = jobsRes.value.data.data;
          const target = queryJobId ? available.find(job => job.id === queryJobId) : available[0];
          setSelectedJobId(target?.id ?? '');
          if (target) setTargetRole(target.jobTitle);
        }

        if (resumesRes.status === 'fulfilled' && resumesRes.value.data?.success && Array.isArray(resumesRes.value.data.data) && resumesRes.value.data.data.length > 0) {
          setResumes(resumesRes.value.data.data);
          const first = resumesRes.value.data.data[0];
          if (first.title) setResumeTitle(first.title);
          const verRes = await apiClient.get<ApiResponse<any[]>>(`/resumes/${first.id}/versions`).catch(() => null);
          if (verRes?.data?.success && verRes.data.data.length > 0) {
            setActiveVersion(verRes.data.data[0]);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingResume(false);
      }
    };
    fetchData();
  }, [searchParams]);

  const handleGenerate = async () => {
    if (!selectedJobId) {
      alert('Select a target job first.');
      return;
    }
    setIsGenerating(true);
    try {
      const templateKey = selectedTemplate === 'Clean ATS' ? 'classic' : selectedTemplate === 'Neon Accent' ? 'technical' : 'modern';
      const res = await apiClient.post<ApiResponse<any>>(`/jobs/${selectedJobId}/generate-resume`, {
        templateKey,
      });
      if (res.data.success && res.data.data) {
        setActiveVersion(res.data.data);
        alert('Resume synthesized and saved successfully.');
      }
    } catch (err: any) {
      alert(err?.response?.data?.error?.details || 'Failed to generate resume');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadHtml = () => {
    const paper = document.getElementById('paper');
    if (!paper) return;
    const content = `<!doctype html><meta charset="utf-8"><title>${resumeTitle}</title><style>body{font-family:Arial;max-width:760px;margin:40px auto;padding:24px;color:#222}h3{font-size:12px}p,li{font-size:12px;line-height:1.6}.line{height:2px;background:${paperColor}}</style>${paper.outerHTML}`;
    const blob = new Blob([content], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${resumeTitle.replace(/[^\w.-]+/g, '_')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = () => {
    const paper = document.getElementById('paper');
    if (!paper) return;
    const w = window.open('', '_blank');
    if (!w) {
      alert('Allow pop-ups to print or save as PDF.');
      return;
    }
    w.document.write(
      `<html><head><title>${resumeTitle}</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:35px auto;padding:25px;color:#222}h2{font-size:24px}h3{font-size:11px;letter-spacing:1px;margin-top:22px}p,li{font-size:12px;line-height:1.6}.line{height:2px;background:${paperColor};margin:15px 0}@media print{body{margin:0}}</style></head><body>${paper.innerHTML}</body></html>`
    );
    w.document.close();
    w.focus();
    w.print();
  };

  const handleDownloadPdf = async () => {
    if (!activeVersion) return;
    setIsDownloading('pdf');
    try {
      const response = await apiClient.get(`/resume-versions/${activeVersion.id}/export/pdf`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${resumeTitle.replace(/[^\w.-]+/g, '_')}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      alert('Failed to download PDF');
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (!activeVersion) return;
    setIsDownloading('docx');
    try {
      const response = await apiClient.get(`/resume-versions/${activeVersion.id}/export/docx`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([response.data], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${resumeTitle.replace(/[^\w.-]+/g, '_')}.docx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      alert('Failed to download DOCX');
    } finally {
      setIsDownloading(null);
    }
  };

  const c = activeVersion?.content?.contact;
  const content = activeVersion?.content;

  const previewName = (
    c?.fullName ||
    user?.fullName ||
    (profile?.contactEmail ? profile.contactEmail.split('@')[0] : 'YOUR NAME')
  ).toUpperCase();

  const previewEmail = c?.email || profile?.contactEmail || user?.email || 'your.email@example.com';
  const previewPhone = c?.phone || profile?.phone || '';
  const previewLocation = c?.location || [profile?.city, profile?.country].filter(Boolean).join(', ') || '';
  const previewContactLine = [
    targetRole,
    previewEmail,
    previewPhone,
    previewLocation,
    profile?.linkedinUrl && 'LinkedIn',
    profile?.githubUrl && 'GitHub',
    profile?.portfolioUrl && 'Portfolio',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div>
      {/* Pagehead */}
      <div className="pagehead">
        <div>
          <div className="eyebrow">STEP 02 · BUILD YOUR DOCUMENT</div>
          <h1>Resume workspace</h1>
          <p>Review the saved resume version, select a template and export the same content to PDF or Word.</p>
        </div>
        <span className="pill red">Saved version</span>
      </div>

      <div className="content-layout">
        {/* Left Section: Live Preview Paper */}
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div>
              <h2>Live resume preview</h2>
              <p className="sub" style={{ marginBottom: 0 }}>This preview reflects the saved version used for exports.</p>
            </div>
            <span className="pill blue">ATS-first</span>
          </div>

          <div style={{ marginTop: '17px' }}>
            <div className="resume-paper" id="paper">
              <h2>
                {previewName}
              </h2>

              <div className="contact">
                {previewContactLine}
              </div>

              <div className="line" style={{ background: paperColor }}></div>

              <h3>PROFESSIONAL SUMMARY</h3>
              <p>
                {content?.professionalSummary ||
                  profile?.professionalSummary ||
                  'Add a professional summary to your profile. Resume content is limited to the details you have saved.'}
              </p>

              <h3>CORE SKILLS</h3>
              <p>
                {content?.primarySkills && content.primarySkills.length > 0
                  ? [...content.primarySkills, ...(content.secondarySkills || [])].join(' · ')
                  : skills.length > 0
                  ? skills.map((s: any) => s.skillName).join(' · ')
                  : 'Add your skills in My Profile to populate this section.'}
              </p>

              <h3>EXPERIENCE</h3>
              {content?.experiences && content.experiences.length > 0 ? (
                content.experiences.map((exp: any, i: number) => (
                  <div key={i} style={{ marginBottom: '12px' }}>
                    <div className="role">
                      {exp.jobTitle} — {exp.employer} <span className="date">{exp.startDate} — {exp.currentRole ? 'Present' : exp.endDate}</span>
                    </div>
                    {exp.bulletPoints && exp.bulletPoints.length > 0 ? (
                      <ul>
                        {exp.bulletPoints.map((bp: string, bi: number) => (
                          <li key={bi}>
                            {bp}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>{exp.description}</p>
                    )}
                  </div>
                ))
              ) : experiences.length > 0 ? (
                experiences.map((exp: any, i: number) => (
                  <div key={i} style={{ marginBottom: '12px' }}>
                    <div className="role">
                      {exp.jobTitle} — {exp.employer} <span className="date">{exp.startDate} — {exp.currentRole ? 'Present' : exp.endDate}</span>
                    </div>
                    <p>{exp.description || 'Key contributor to system development and operational improvements.'}</p>
                  </div>
                ))
              ) : (
                <p style={{ color: 'var(--muted)', fontStyle: 'italic', fontSize: '12px' }}>
                  No work experience records added yet. Add your experience in My Profile to auto-populate here.
                </p>
              )}

              <h3>SELECTED PROJECTS</h3>
              {content?.projects && content.projects.length > 0 ? (
                content.projects.map((p: any, i: number) => (
                  <div key={i} style={{ marginBottom: '10px' }}>
                    <div className="role">
                      {p.name} {p.technicalStack && `· ${p.technicalStack}`}
                    </div>
                    <p>{p.description}</p>
                    {p.responsibilities && <p>{p.responsibilities}</p>}
                    {p.outcomes && <p>Impact: {p.outcomes}</p>}
                  </div>
                ))
              ) : projects.length > 0 ? (
                projects.map((p: any, i: number) => (
                  <div key={i} style={{ marginBottom: '10px' }}>
                    <div className="role">
                      {p.name} {p.technicalStack && `· ${p.technicalStack}`}
                    </div>
                    <p>{p.description}</p>
                  </div>
                ))
              ) : (
                <p style={{ color: 'var(--muted)', fontStyle: 'italic', fontSize: '12px' }}>
                  No projects added yet. Add your key projects in My Profile.
                </p>
              )}

              <h3>EDUCATION & CERTIFICATIONS</h3>
              {content?.educations && content.educations.length > 0 ? (
                content.educations.map((edu: any, i: number) => (
                  <p key={i}>
                    {edu.degree} in {edu.fieldOfStudy} — {edu.institution} ({edu.startDate} — {edu.endDate})
                    {edu.grade && ` · CGPA: ${edu.grade}`}
                    {edu.coursework && ` · Relevant coursework: ${edu.coursework}`}
                  </p>
                ))
              ) : educations.length > 0 ? (
                educations.map((edu: any, i: number) => (
                  <p key={i}>
                    {edu.degree} in {edu.fieldOfStudy} — {edu.institution} ({edu.startDate} — {edu.endDate})
                    {edu.gradeValue && (edu.showGradeOnResume ?? true) && ` · ${edu.gradeType || 'CGPA'}: ${edu.gradeValue}`}
                    {edu.coursework && ` · Relevant coursework: ${edu.coursework}`}
                  </p>
                ))
              ) : (
                <p style={{ color: 'var(--muted)', fontStyle: 'italic', fontSize: '12px' }}>
                  No education records added yet. Add your educational qualifications in My Profile.
                </p>
              )}
              {content?.certifications?.map((cert: Certification, index: number) => (
                <p key={index}>
                  <strong>{cert.name}</strong>{cert.issuer && ` — ${cert.issuer}`}{cert.issueDate && ` (${cert.issueDate})`}
                </p>
              ))}
              {content?.achievements?.length > 0 && <h3>ACHIEVEMENTS</h3>}
              {content?.achievements?.map((item: Achievement, index: number) => (
                <div key={index}>
                  <strong>{item.title}</strong>{item.issuer && ` — ${item.issuer}`}
                  {item.achievementDate && ` (${item.achievementDate})`}
                  {item.description && <p>{item.description}</p>}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap', marginTop: '15px' }}>
            <button className="btn primary" onClick={handleGenerate} disabled={loadingResume || !selectedJobId || isGenerating}>
              {loadingResume ? 'Loading resume…' : isGenerating ? 'Saving…' : 'Save resume'}
            </button>
            {!loadingResume && !selectedJobId && (
              <span role="status">{jobs.length ? 'Select a target vacancy to save.' : 'Analyze a job before saving a resume.'}</span>
            )}
            <button className="btn secondary" onClick={handleDownloadHtml}>
              Download preview
            </button>
            <button className="btn secondary" onClick={handlePrint}>
              Print / Save PDF
            </button>
            {activeVersion && (
              <>
                <button
                  className="btn secondary"
                  onClick={handleDownloadPdf}
                  disabled={isDownloading === 'pdf'}
                >
                  {isDownloading === 'pdf' ? 'Exporting...' : 'A4 PDF Export'}
                </button>
                <button
                  className="btn secondary"
                  onClick={handleDownloadDocx}
                  disabled={isDownloading === 'docx'}
                >
                  {isDownloading === 'docx' ? 'Exporting...' : 'DOCX Export'}
                </button>
              </>
            )}
          </div>

          <p className="hint" style={{ marginTop: '12px' }}>
            PDF and DOCX exports are generated from this saved resume version by the backend.
          </p>
        </section>

        {/* Right Section: Settings & Template style */}
        <aside>
          <div className="card">
            <h2>Resume settings</h2>
            <p className="sub">
              Keep your resume readable, concise and compatible with common applicant tracking systems.
            </p>

            <div className="field">
              <label>Resume title</label>
              <input
                id="resumeTitle"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Target vacancy ({resumes.length} saved)</label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  const found = jobs.find((j) => j.id === e.target.value);
                  if (found) setTargetRole(found.jobTitle);
                }}
              >
                <option value="">-- Select Vacancy --</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.company} — {j.jobTitle}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Target role</label>
              <input
                id="targetRole"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Document layout</label>
              <select id="layoutSelect">
                <option>Single-column ATS-friendly</option>
                <option>Compact professional</option>
                <option>Modern two-column (less ATS-safe)</option>
              </select>
            </div>

            <div className="callout">
              Never include a skill, credential, date or achievement unless it is supported by your actual profile.
            </div>
          </div>

          <div className="card" style={{ marginTop: '17px' }}>
            <h2>Template style</h2>
            <p className="sub">
              Selected design: <b>{selectedTemplate}</b>. Choose a design in Templates or change the document accent.
            </p>

            <div className="chips">
              <button
                type="button"
                className="chip"
                style={{
                  borderColor: paperColor === '#E10600' ? '#E10600' : undefined,
                  fontWeight: paperColor === '#E10600' ? 700 : undefined,
                }}
                onClick={() => {
                  setPaperColor('#E10600');
                  setSelectedTemplate('Modern Professional');
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E10600', display: 'inline-block' }} />
                Signal red (Modern)
              </button>
              <button
                type="button"
                className="chip"
                style={{
                  borderColor: paperColor === '#00BFFF' ? '#00BFFF' : undefined,
                  fontWeight: paperColor === '#00BFFF' ? 700 : undefined,
                }}
                onClick={() => {
                  setPaperColor('#00BFFF');
                  setSelectedTemplate('Neon Accent');
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#00BFFF', display: 'inline-block' }} />
                Neon blue (Accent)
              </button>
              <button
                type="button"
                className="chip"
                style={{
                  borderColor: paperColor === '#25252B' ? '#25252B' : undefined,
                  fontWeight: paperColor === '#25252B' ? 700 : undefined,
                }}
                onClick={() => {
                  setPaperColor('#25252B');
                  setSelectedTemplate('Clean ATS');
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#25252B', display: 'inline-block' }} />
                Classic charcoal (ATS)
              </button>
            </div>

            <button
              className="btn secondary"
              style={{ width: '100%', marginTop: '12px' }}
              onClick={() => navigate('/templates')}
            >
              Browse sample designs →
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
