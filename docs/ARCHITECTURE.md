# Architecture Specification — JobFit Resume

## 1. System Overview

JobFit Resume is designed following modular monolithic architecture principles, separating concerns into distinct domain modules with loose coupling and strict data scoping.

```mermaid
graph TD
    Client[Browser / SPA Client] -->|REST / JSON| Gateway[Spring Security Filter Chain]
    Gateway --> JwtFilter[JwtAuthenticationFilter]
    JwtFilter --> Controllers

    subgraph Presentation & REST Layer
        Controllers --> AuthCtrl[AuthController]
        Controllers --> ProfileCtrl[UserProfileController]
        Controllers --> JobCtrl[JobController]
        Controllers --> ResumeCtrl[ResumeController]
        Controllers --> AppCtrl[ApplicationController]
    end

    subgraph Core Domain Services
        ProfileCtrl --> ProfileSvc[UserProfileService]
        JobCtrl --> JobSvc[JobService]
        JobCtrl --> MatchSvc[JobMatchingService]
        MatchSvc --> Parser[JobDescriptionParser]
        MatchSvc --> Dict[SkillDictionary]
        ResumeCtrl --> ResumeSvc[ResumeService]
        ResumeSvc --> TailorSvc[ResumeTailoringService]
        ResumeSvc --> PdfEngine[PdfResumeExporter]
        ResumeSvc --> DocxEngine[DocxResumeExporter]
        AppCtrl --> AppSvc[ApplicationService]
    end

    subgraph Persistence Layer
        ProfileSvc --> Repos[Spring Data JPA Repositories]
        JobSvc --> Repos
        ResumeSvc --> Repos
        AppSvc --> Repos
        Repos --> DB[(PostgreSQL / H2 Compatibility Mode)]
    end
```

---

## 2. Technology Stack & Architectural Decisions

| Layer | Component | Version | Decision Rationale |
|---|---|---|---|
| **Language** | Java | 21 LTS | Pattern matching, virtual threads, modern switch expressions, LTS support. |
| **Backend Framework** | Spring Boot | 3.3.4 | Spring Security 6, Jakarta Persistence, robust production ecosystem. |
| **Security** | JJWT | 0.12.6 | Stateless JWT in an HttpOnly cookie, HMAC-SHA256 signing, CSRF protection for writes. |
| **Document Export (PDF)** | OpenHTMLtoPDF | 1.0.10 | Pure Java, pixel-exact HTML/CSS to standard A4 PDF rendering without headless browser dependencies. |
| **Document Export (DOCX)** | Apache POI | 5.3.0 | Native Microsoft Word OOXML document generation. |
| **Database Migrations** | Flyway | 10.x | Deterministic SQL migrations across local, test, staging, and production. |
| **Frontend Framework** | React + Vite | React 19, Vite 8 | Ultra-fast HMR builds, modern hooks, modular routing. |
| **Frontend Styling** | Tailwind CSS | 3.4 | Curated HSL tokens, dark mode, responsive utility classes. |
| **API Communication** | Axios | 1.7 | Centralized cookie credentials, CSRF header, and 401 handling. |

---

## 3. Core Engine Mechanics

### 3.1. Skill Dictionary & Token Parser
The system maintains a canonical catalog of 200+ skills with regex alias recognition (`SkillDictionary`). For example:
- `k8s` -> `kubernetes`
- `postgres`, `psql` -> `postgresql`
- `react.js`, `reactjs` -> `react`
- `spring-boot`, `springboot` -> `spring_boot`

### 3.2. Explainable Weighted Matching Algorithm
When a vacancy description is analyzed:
1. **Skill coverage (50% weight)**: Compares recognized required skills with evidence from saved skills, experience, education/coursework, projects, certifications, and achievements.
2. **Experience threshold (25% weight)**: Compares explicit years requirements with the union of valid work-experience month ranges. Projects never add employment years.
3. **Education level (15% weight)**: Compares explicit degree requirements with saved education records.
4. **Project keywords (10% weight)**: Compares recognized posting skills with skills found in saved project records.

Only dimensions detected in the posting contribute to the normalized score; no score is returned when nothing recognized can be compared. Per-requirement results cite candidate-provided profile records, mark unsupported extracted bullet requirements as `NOT_EVALUATED`, and describe scores as heuristic guidance. The parser and resume assistant are deterministic; they do not call an AI provider or reproduce an employer's ATS.

### 3.3. Deterministic Resume Tailoring
The tailoring engine ranks projects based on technology overlap with the job posting, prioritizes matching skills at the top of the resume, and synthesizes an aligned professional summary. Crucially, the engine is **truth-preserving**: it never fabricates false employment history or degrees.
