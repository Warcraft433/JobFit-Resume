package com.jobfitresume.job;

import com.jobfitresume.education.Education;
import com.jobfitresume.education.EducationRepository;
import com.jobfitresume.certification.Certification;
import com.jobfitresume.certification.CertificationRepository;
import com.jobfitresume.achievement.Achievement;
import com.jobfitresume.achievement.AchievementRepository;
import com.jobfitresume.experience.Experience;
import com.jobfitresume.experience.ExperienceRepository;
import com.jobfitresume.job.dto.JobAnalysisResponse;
import com.jobfitresume.job.dto.JobRequirementDto;
import com.jobfitresume.job.dto.EvidenceSourceDto;
import com.jobfitresume.job.dto.LearningRecommendationDto;
import com.jobfitresume.job.dto.SkillsGapResponse;
import com.jobfitresume.job.parser.JobDescriptionParser;
import com.jobfitresume.job.parser.SkillDictionary;
import com.jobfitresume.project.Project;
import com.jobfitresume.project.ProjectRepository;
import com.jobfitresume.skill.Skill;
import com.jobfitresume.skill.SkillRepository;
import com.jobfitresume.skill.UserSkill;
import com.jobfitresume.skill.UserSkillRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class JobMatchingService {
    private static final com.fasterxml.jackson.databind.ObjectMapper SNAPSHOT_MAPPER = new com.fasterxml.jackson.databind.ObjectMapper();

    private final JobDescriptionParser jobDescriptionParser;
    private final SkillDictionary skillDictionary;
    private final UserSkillRepository userSkillRepository;
    private final ExperienceRepository experienceRepository;
    private final EducationRepository educationRepository;
    private final ProjectRepository projectRepository;
    private final SkillRepository skillRepository;
    private final CertificationRepository certificationRepository;
    private final AchievementRepository achievementRepository;

    public JobMatchingService(
            JobDescriptionParser jobDescriptionParser,
            SkillDictionary skillDictionary,
            UserSkillRepository userSkillRepository,
            ExperienceRepository experienceRepository,
            EducationRepository educationRepository,
            ProjectRepository projectRepository,
            SkillRepository skillRepository,
            CertificationRepository certificationRepository,
            AchievementRepository achievementRepository) {
        this.jobDescriptionParser = jobDescriptionParser;
        this.skillDictionary = skillDictionary;
        this.userSkillRepository = userSkillRepository;
        this.experienceRepository = experienceRepository;
        this.educationRepository = educationRepository;
        this.projectRepository = projectRepository;
        this.skillRepository = skillRepository;
        this.certificationRepository = certificationRepository;
        this.achievementRepository = achievementRepository;
    }

    public static class MatchingResult {
        public Double overallScore;
        public Map<String, Double> breakdown;
        public List<JobRequirement> requirementsToPersist = new ArrayList<>();
        public List<JobRequirementDto> requirementDtos = new ArrayList<>();
        public List<String> matchedSkills = new ArrayList<>();
        public List<String> missingSkills = new ArrayList<>();
        public List<String> missingPreferredSkills = new ArrayList<>();
        public String experienceAssessment;
        public String educationAssessment;
        public List<String> responsibilities;
        public List<LearningRecommendationDto> recommendations = new ArrayList<>();
        public Map<String, Integer> coverage = new LinkedHashMap<>();
        public List<String> unclassifiedRequirements = new ArrayList<>();
    }

    public MatchingResult evaluate(UUID userId, Job job) {
        JobDescriptionParser.ParsedJobData parsed = jobDescriptionParser.parse(job.getJobDescription());

        // 1. Fetch user data
        List<UserSkill> userSkills = userSkillRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<Experience> userExperiences = experienceRepository.findByUserIdOrderByDisplayOrderAscCreatedAtDesc(userId);
        List<Education> userEducations = educationRepository.findByUserIdOrderByDisplayOrderAscCreatedAtDesc(userId);
        List<Project> userProjects = projectRepository.findByUserIdOrderByDisplayOrderAscCreatedAtDesc(userId);
        List<Certification> certifications = certificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<Achievement> achievements = achievementRepository.findByUserIdOrderByCreatedAtDesc(userId);

        // Normalize candidate's skills set
        Set<String> candidateSkillCanonicalNames = new HashSet<>();
        Map<String, List<EvidenceSourceDto>> evidenceBySkill = new HashMap<>();
        for (UserSkill us : userSkills) {
            if (us.getSkillId() != null) {
                skillRepository.findById(us.getSkillId())
                        .ifPresent(s -> {
                            String label = s.getName();
                            addEvidence(evidenceBySkill, s.getCanonicalName(), new EvidenceSourceDto("SKILL", us.getId(), label, label));
                        });
            }
            if (us.getCustomSkillName() != null) {
                skillDictionary.findByAliasOrName(us.getCustomSkillName())
                        .ifPresent(meta -> {
                            String label = us.getCustomSkillName();
                            addEvidence(evidenceBySkill, meta.getCanonicalName(), new EvidenceSourceDto("SKILL", us.getId(), label, label));
                        });
            }
        }
        addTextEvidence(userExperiences, e -> e.getJobTitle(), e -> String.join(" ", nullToEmpty(e.getJobTitle()), nullToEmpty(e.getDescription()), nullToEmpty(e.getTechnologies()), nullToEmpty(e.getAchievements())), "EXPERIENCE", evidenceBySkill);
        addTextEvidence(userEducations, e -> String.join(" — ", nullToEmpty(e.getDegree()), nullToEmpty(e.getFieldOfStudy())), e -> String.join(" ", nullToEmpty(e.getDegree()), nullToEmpty(e.getFieldOfStudy()), nullToEmpty(e.getCoursework()), nullToEmpty(e.getDescription())), "EDUCATION", evidenceBySkill);
        addTextEvidence(userProjects, p -> p.getName(), p -> String.join(" ", nullToEmpty(p.getName()), nullToEmpty(p.getDescription()), nullToEmpty(p.getTechnicalStack()), nullToEmpty(p.getResponsibilities()), nullToEmpty(p.getOutcomes())), "PROJECT", evidenceBySkill);
        addTextEvidence(certifications, c -> c.getName(), c -> String.join(" ", nullToEmpty(c.getName()), nullToEmpty(c.getDescription()), nullToEmpty(c.getIssuer())), "CERTIFICATION", evidenceBySkill);
        addTextEvidence(achievements, a -> a.getTitle(), a -> String.join(" ", nullToEmpty(a.getTitle()), nullToEmpty(a.getDescription()), nullToEmpty(a.getIssuer())), "ACHIEVEMENT", evidenceBySkill);
        candidateSkillCanonicalNames.addAll(evidenceBySkill.keySet());

        MatchingResult res = new MatchingResult();
        res.responsibilities = parsed.getResponsibilities();
        res.unclassifiedRequirements = parsed.getExtractedRequirements().stream()
                .filter(line -> skillDictionary.extractSkillsFromText(line).isEmpty()
                        && !line.toLowerCase(Locale.ROOT).matches(".*\\b\\d+\\s*(?:\\+|plus)?\\s*(?:years?|yrs?).*"))
                .distinct().toList();

        // 2. Evaluate Required Skills (50% of weight)
        Set<SkillDictionary.SkillMeta> allRequired = new LinkedHashSet<>(parsed.getRequiredSkills());
        if (allRequired.isEmpty() && !parsed.getPreferredSkills().isEmpty()) {
            allRequired.addAll(parsed.getPreferredSkills());
        }

        int totalReqSkills = allRequired.size();
        int matchedReqCount = 0;

        for (SkillDictionary.SkillMeta req : allRequired) {
            List<EvidenceSourceDto> sources = evidenceBySkill.getOrDefault(req.getCanonicalName().toLowerCase(), List.of());
            boolean matched = !sources.isEmpty();
            if (matched) {
                matchedReqCount++;
                res.matchedSkills.add(req.getDisplayName());
            } else {
                res.missingSkills.add(req.getDisplayName());
                res.recommendations.add(createRecommendation(req, "HIGH (Required Skill)"));
            }

            JobRequirement entity = new JobRequirement();
            entity.setRequirementText("Proficiency in " + req.getDisplayName());
            entity.setRequirementType("SKILL");
            entity.setImportance("REQUIRED");
            entity.setMatched(matched);
            try { entity.setEvidenceJson(SNAPSHOT_MAPPER.writeValueAsString(sources)); }
            catch (com.fasterxml.jackson.core.JsonProcessingException ignored) { entity.setEvidenceJson("[]"); }
            res.requirementsToPersist.add(entity);

            JobRequirementDto dto = new JobRequirementDto();
            dto.setRequirementText(entity.getRequirementText());
            dto.setCanonicalSkillName(req.getDisplayName());
            dto.setRequirementType(entity.getRequirementType());
            dto.setImportance(entity.getImportance());
            dto.setMatched(matched);
            dto.setEvidence(entity.getEvidenceJson());
            dto.setMatchStatus(matched ? "MATCHED" : "GAP");
            dto.setEvidenceSources(sources);
            res.requirementDtos.add(dto);
        }

        for (SkillDictionary.SkillMeta pref : parsed.getPreferredSkills()) {
            boolean matched = candidateSkillCanonicalNames.contains(pref.getCanonicalName().toLowerCase());
            List<EvidenceSourceDto> sources = evidenceBySkill.getOrDefault(pref.getCanonicalName().toLowerCase(), List.of());
            addRequirement(res, "Proficiency in " + pref.getDisplayName(), "SKILL", "PREFERRED",
                    matched ? "MATCHED" : "GAP", sources);
            if (!matched && !res.missingSkills.contains(pref.getDisplayName())) {
                res.missingPreferredSkills.add(pref.getDisplayName());
                res.recommendations.add(createRecommendation(pref, "MEDIUM (Preferred Skill)"));
            }
        }

        double skillScore = totalReqSkills > 0 ? ((double) matchedReqCount / totalReqSkills) * 50.0 : 0.0;

        // 3. Evaluate Experience (25% of weight)
        int requiredYears = parsed.getMinExperienceYears();
        int candidateYears = calculateCandidateExperienceYears(userExperiences);
        double experienceScore;
        if (requiredYears <= 0) {
            experienceScore = 0.0;
            res.experienceAssessment = "The posting did not state a minimum years-of-experience requirement.";
        } else if (candidateYears >= requiredYears) {
            experienceScore = 25.0;
            res.experienceAssessment = "Meets or exceeds requirement: " + candidateYears + " year(s) of experience (required: " + requiredYears + "+ years).";
        } else {
            experienceScore = Math.max(5.0, ((double) candidateYears / requiredYears) * 25.0);
            res.experienceAssessment = "Experience gap: " + candidateYears + " year(s) documented vs " + requiredYears + "+ years required.";
        }
        if (requiredYears > 0) {
            List<EvidenceSourceDto> sources = userExperiences.stream().map(e -> new EvidenceSourceDto(
                    "EXPERIENCE", e.getId(), e.getJobTitle(), excerpt(String.join(" ", nullToEmpty(e.getEmployer()), nullToEmpty(e.getJobTitle()), nullToEmpty(e.getDescription()), nullToEmpty(e.getTechnologies())))))
                    .toList();
            addRequirement(res, requiredYears + "+ years of relevant experience", "EXPERIENCE",
                    candidateYears >= requiredYears ? "MATCHED" : "GAP", sources);
        }

        // 4. Evaluate Education (15% of weight)
        int requiredDegreeLevel = degreeLevel(parsed.getDegreeRequirement());
        int candidateDegreeLevel = userEducations.stream()
                .map(Education::getDegree)
                .mapToInt(this::degreeLevel)
                .max()
                .orElse(0);
        double educationScore;
        if (requiredDegreeLevel == 0) {
            educationScore = 0.0;
            res.educationAssessment = "The posting did not state a degree requirement.";
        } else if (candidateDegreeLevel >= requiredDegreeLevel) {
            educationScore = 15.0;
            res.educationAssessment = "Documented education meets the detected " + parsed.getDegreeRequirement() + " requirement.";
        } else if (candidateDegreeLevel > 0) {
            educationScore = 5.0;
            res.educationAssessment = "Documented education is below the detected " + parsed.getDegreeRequirement() + " requirement.";
        } else {
            educationScore = 0.0;
            res.educationAssessment = "No education record matching the detected " + parsed.getDegreeRequirement() + " requirement was found.";
        }
        if (requiredDegreeLevel > 0) {
            List<EvidenceSourceDto> sources = userEducations.stream().map(e -> new EvidenceSourceDto(
                    "EDUCATION", e.getId(), e.getDegree(), excerpt(String.join(" ", nullToEmpty(e.getDegree()), nullToEmpty(e.getFieldOfStudy()), nullToEmpty(e.getInstitution())))))
                    .toList();
            addRequirement(res, parsed.getDegreeRequirement(), "EDUCATION",
                    candidateDegreeLevel >= requiredDegreeLevel ? "MATCHED" : "GAP", sources);
        }

        for (String unsupported : parsed.getExtractedRequirements()) {
            if (res.unclassifiedRequirements.contains(unsupported)) {
                addRequirement(res, unsupported, "OTHER", "NOT_EVALUATED", List.of());
            }
        }

        // 5. Keywords & Project Relevance (10% of weight)
        Set<String> targetProjectSkills = skillDictionary.extractSkillsFromText(job.getJobDescription()).stream()
                .map(meta -> meta.getCanonicalName().toLowerCase())
                .collect(java.util.stream.Collectors.toSet());
        Set<String> documentedProjectSkills = new HashSet<>();
        for (Project project : userProjects) {
            String projectText = String.join(" ",
                    nullToEmpty(project.getName()), nullToEmpty(project.getDescription()),
                    nullToEmpty(project.getProblemStatement()), nullToEmpty(project.getTechnicalStack()),
                    nullToEmpty(project.getResponsibilities()), nullToEmpty(project.getOutcomes()));
            skillDictionary.extractSkillsFromText(projectText).stream()
                    .map(meta -> meta.getCanonicalName().toLowerCase())
                    .forEach(documentedProjectSkills::add);
        }
        long matchedProjectSkills = targetProjectSkills.stream().filter(documentedProjectSkills::contains).count();
        double keywordScore = targetProjectSkills.isEmpty() ? 0.0
                : ((double) matchedProjectSkills / targetProjectSkills.size()) * 10.0;

        Map<String, Double> breakdown = new LinkedHashMap<>();
        double earned = 0.0;
        double applicableWeight = 0.0;
        if (totalReqSkills > 0) { breakdown.put("skills", round(skillScore)); earned += skillScore; applicableWeight += 50.0; }
        if (requiredYears > 0) { breakdown.put("experience", round(experienceScore)); earned += experienceScore; applicableWeight += 25.0; }
        if (requiredDegreeLevel > 0) { breakdown.put("education", round(educationScore)); earned += educationScore; applicableWeight += 15.0; }
        if (!targetProjectSkills.isEmpty()) { breakdown.put("projectsKeywords", round(keywordScore)); earned += keywordScore; applicableWeight += 10.0; }
        res.overallScore = applicableWeight == 0.0 ? null : round(earned * 100.0 / applicableWeight);
        res.coverage.put("recognizedRequirements", totalReqSkills + parsed.getPreferredSkills().size()
                + (requiredYears > 0 ? 1 : 0) + (requiredDegreeLevel > 0 ? 1 : 0));
        res.coverage.put("unclassifiedRequirements", res.unclassifiedRequirements.size());
        res.coverage.put("applicableScoreDimensions", breakdown.size());
        res.breakdown = breakdown;

        return res;
    }

    private int calculateCandidateExperienceYears(List<Experience> experiences) {
        if (experiences.isEmpty()) return 0;

        Set<java.time.YearMonth> coveredMonths = new TreeSet<>();
        for (Experience exp : experiences) {
            java.time.YearMonth start = parseYearMonth(exp.getStartDate());
            java.time.YearMonth end = (exp.isCurrentRole() || isPresent(exp.getEndDate()))
                    ? java.time.YearMonth.now()
                    : parseYearMonth(exp.getEndDate());

            if (start != null && end != null && !end.isBefore(start)) {
                for (java.time.YearMonth month = start; !month.isAfter(end); month = month.plusMonths(1)) {
                    coveredMonths.add(month);
                }
            }
        }

        return coveredMonths.size() / 12;
    }

    private void addEvidence(Map<String, List<EvidenceSourceDto>> evidence, String canonical, EvidenceSourceDto source) {
        List<EvidenceSourceDto> sources = evidence.computeIfAbsent(canonical.toLowerCase(Locale.ROOT), ignored -> new ArrayList<>());
        boolean duplicate = sources.stream().anyMatch(existing -> Objects.equals(existing.getRecordId(), source.getRecordId())
                && Objects.equals(existing.getRecordType(), source.getRecordType())
                && Objects.equals(existing.getLabel(), source.getLabel()));
        if (!duplicate) sources.add(source);
    }

    private <T> void addTextEvidence(List<T> records, java.util.function.Function<T, String> label,
                                     java.util.function.Function<T, String> text, String recordType,
                                     Map<String, List<EvidenceSourceDto>> evidence) {
        for (T record : records) {
            String excerpt = text.apply(record).trim();
            for (SkillDictionary.SkillMeta skill : skillDictionary.extractSkillsFromText(excerpt)) {
                java.util.UUID id = record instanceof Experience e ? e.getId()
                        : record instanceof Project p ? p.getId()
                        : record instanceof Certification c ? c.getId()
                        : record instanceof Achievement a ? a.getId() : null;
                addEvidence(evidence, skill.getCanonicalName(), new EvidenceSourceDto(recordType, id,
                        label.apply(record), excerpt.length() > 280 ? excerpt.substring(0, 277) + "..." : excerpt));
            }
        }
    }

    private double round(double value) { return Math.round(value * 10.0) / 10.0; }

    private void addRequirement(MatchingResult result, String text, String type, String status,
                                List<EvidenceSourceDto> sources) {
        addRequirement(result, text, type, "REQUIRED", status, sources);
    }

    private void addRequirement(MatchingResult result, String text, String type, String importance,
                                String status, List<EvidenceSourceDto> sources) {
        JobRequirement entity = new JobRequirement();
        entity.setRequirementText(text);
        entity.setRequirementType(type);
        entity.setImportance(importance);
        entity.setMatched("MATCHED".equals(status));
        try { entity.setEvidenceJson(SNAPSHOT_MAPPER.writeValueAsString(sources)); }
        catch (com.fasterxml.jackson.core.JsonProcessingException ignored) { entity.setEvidenceJson("[]"); }
        result.requirementsToPersist.add(entity);

        JobRequirementDto dto = new JobRequirementDto();
        dto.setRequirementText(text);
        dto.setRequirementType(type);
        dto.setImportance(importance);
        dto.setMatched(entity.isMatched());
        dto.setMatchStatus(status);
        dto.setEvidence(entity.getEvidenceJson());
        dto.setEvidenceSources(sources);
        result.requirementDtos.add(dto);
    }

    private String excerpt(String text) { return text.length() <= 280 ? text : text.substring(0, 277) + "..."; }

    private int degreeLevel(String degree) {
        if (degree == null) return 0;
        String normalized = degree.toLowerCase(Locale.ROOT);
        if (normalized.contains("phd") || normalized.contains("ph.d") || normalized.contains("doctor")) return 4;
        if (normalized.contains("master") || normalized.contains("mba") || normalized.matches(".*\\bm\\.?s\\.?\\b.*")) return 3;
        if (normalized.contains("bachelor") || normalized.contains("b.tech") || normalized.contains("btech")
                || normalized.contains("b.e.") || normalized.matches(".*\\bb\\.?s\\.?\\b.*")) return 2;
        if (normalized.contains("associate") || normalized.contains("diploma")) return 1;
        return 0;
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private boolean isPresent(String dateStr) {
        return dateStr != null && (dateStr.equalsIgnoreCase("present")
                || dateStr.equalsIgnoreCase("current")
                || dateStr.equalsIgnoreCase("now"));
    }

    private java.time.YearMonth parseYearMonth(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) return null;
        String cleaned = dateStr.trim();
        try {
            if (cleaned.length() >= 7 && cleaned.charAt(4) == '-') {
                int year = Integer.parseInt(cleaned.substring(0, 4));
                int month = Integer.parseInt(cleaned.substring(5, 7));
                if (month >= 1 && month <= 12) return java.time.YearMonth.of(year, month);
            } else if (cleaned.length() == 4) {
                int year = Integer.parseInt(cleaned);
                return java.time.YearMonth.of(year, 1);
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private LearningRecommendationDto createRecommendation(SkillDictionary.SkillMeta meta, String importance) {
        return new LearningRecommendationDto(
                meta.getDisplayName(),
                meta.getCategory(),
                importance,
                meta.getEstimatedLearnTime(),
                meta.getKeyConcepts(),
                meta.getDocumentationUrl(),
                meta.getProjectIdeas()
        );
    }
}
