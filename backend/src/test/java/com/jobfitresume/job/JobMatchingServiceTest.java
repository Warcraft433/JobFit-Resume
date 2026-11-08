package com.jobfitresume.job;

import com.jobfitresume.education.Education;
import com.jobfitresume.education.EducationRepository;
import com.jobfitresume.experience.ExperienceRepository;
import com.jobfitresume.job.parser.JobDescriptionParser;
import com.jobfitresume.job.parser.SkillDictionary;
import com.jobfitresume.project.Project;
import com.jobfitresume.project.ProjectRepository;
import com.jobfitresume.skill.SkillRepository;
import com.jobfitresume.skill.UserSkillRepository;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.util.Map;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class JobMatchingServiceTest {

    private final UUID userId = UUID.randomUUID();
    @Test
    void projectScoreReflectsActualSkillOverlap() {
        Project project = new Project();
        project.setName("Java service");
        project.setTechnicalStack("Java");
        JobMatchingService service = createService(List.of(), List.of(), List.of(project));

        Job job = new Job();
        job.setJobDescription("Requirements:\nJava and Spring Boot experience required.");

        JobMatchingService.MatchingResult result = service.evaluate(userId, job);

        assertEquals(5.0, result.breakdown.get("projectsKeywords"));
    }

    @Test
    void unparseableExperienceDatesDoNotReceiveAnEstimatedDuration() {
        com.jobfitresume.experience.Experience experience = new com.jobfitresume.experience.Experience();
        experience.setStartDate("unknown");
        experience.setEndDate("not a date");
        JobMatchingService service = createService(List.of(experience), List.of(), List.of());

        Job job = new Job();
        job.setJobDescription("Requirements:\n3+ years of experience with Java.");

        JobMatchingService.MatchingResult result = service.evaluate(userId, job);

        assertEquals(5.0, result.breakdown.get("experience"));
        assertEquals("Experience gap: 0 year(s) documented vs 3+ years required.", result.experienceAssessment);
    }

    @Test
    void overlappingRolesAreCountedOnlyOnceForExperienceCoverage() {
        com.jobfitresume.experience.Experience first = new com.jobfitresume.experience.Experience();
        first.setStartDate("2020-01"); first.setEndDate("2021-12");
        com.jobfitresume.experience.Experience second = new com.jobfitresume.experience.Experience();
        second.setStartDate("2021-01"); second.setEndDate("2022-12");
        JobMatchingService service = createService(List.of(first, second), List.of(), List.of());
        Job job = new Job();
        job.setJobDescription("Requirements:\n4 years of experience required.");
        JobMatchingService.MatchingResult result = service.evaluate(userId, job);
        assertEquals("Experience gap: 3 year(s) documented vs 4+ years required.", result.experienceAssessment);
    }

    @Test
    void educationScoreChecksDegreeLevelInsteadOfRecordExistence() {
        Education education = new Education();
        education.setDegree("Bachelor of Science");
        JobMatchingService service = createService(List.of(), List.of(education), List.of());

        Job job = new Job();
        job.setJobDescription("Requirements:\nMaster's degree required.");

        JobMatchingService.MatchingResult result = service.evaluate(userId, job);

        assertEquals(5.0, result.breakdown.get("education"));
    }

    @Test
    void doesNotInventScoreWhenPostingHasNoRecognizedCriteria() {
        JobMatchingService service = createService(List.of(), List.of(), List.of());
        Job job = new Job();
        job.setJobDescription("We value curiosity and a positive attitude.");
        JobMatchingService.MatchingResult result = service.evaluate(userId, job);
        assertNull(result.overallScore);
    }

    @SuppressWarnings("unchecked")
    private JobMatchingService createService(List<com.jobfitresume.experience.Experience> experiences,
                                             List<Education> educations,
                                             List<Project> projects) {
        SkillDictionary dictionary = new SkillDictionary();
        UserSkillRepository userSkills = repository(UserSkillRepository.class,
                Map.of("findByUserIdOrderByCreatedAtDesc", List.of()));
        ExperienceRepository experienceRepository = repository(ExperienceRepository.class,
                Map.of("findByUserIdOrderByDisplayOrderAscCreatedAtDesc", experiences));
        EducationRepository educationRepository = repository(EducationRepository.class,
                Map.of("findByUserIdOrderByDisplayOrderAscCreatedAtDesc", educations));
        ProjectRepository projectRepository = repository(ProjectRepository.class,
                Map.of("findByUserIdOrderByDisplayOrderAscCreatedAtDesc", projects));
        SkillRepository skillRepository = repository(SkillRepository.class, Map.of());
        return new JobMatchingService(new JobDescriptionParser(dictionary), dictionary, userSkills,
                experienceRepository, educationRepository, projectRepository, skillRepository,
                repository(com.jobfitresume.certification.CertificationRepository.class, Map.of()),
                repository(com.jobfitresume.achievement.AchievementRepository.class, Map.of()));
    }

    @SuppressWarnings("unchecked")
    private <T> T repository(Class<T> repositoryType, Map<String, Object> results) {
        return (T) Proxy.newProxyInstance(repositoryType.getClassLoader(), new Class<?>[]{repositoryType},
                (proxy, method, args) -> {
                    Object configured = results.get(method.getName());
                    if (configured != null) return configured;
                    if (Optional.class.isAssignableFrom(method.getReturnType())) return Optional.empty();
                    if (List.class.isAssignableFrom(method.getReturnType())) return List.of();
                    if (method.getReturnType().equals(boolean.class)) return false;
                    if (method.getReturnType().equals(int.class)) return 0;
                    return null;
                });
    }
}
