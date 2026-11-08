package com.jobfitresume.job.parser;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class JobDescriptionParserCoverageTest {
    private final JobDescriptionParser parser = new JobDescriptionParser(new SkillDictionary());

    @Test
    void recognizesSkillsAcrossProfessionalRoleFamilies() {
        SkillDictionary dictionary = new SkillDictionary();
        assertTrue(dictionary.extractSkillsFromText("Build reports in Power BI and Excel").stream().anyMatch(s -> s.getCanonicalName().equals("power_bi")));
        assertTrue(dictionary.extractSkillsFromText("Own SEO and digital marketing campaigns").stream().anyMatch(s -> s.getCanonicalName().equals("seo")));
        assertTrue(dictionary.extractSkillsFromText("Recruiting and talent acquisition").stream().anyMatch(s -> s.getCanonicalName().equals("recruitment")));
        assertTrue(dictionary.extractSkillsFromText("Manage project planning and CRM").stream().anyMatch(s -> s.getCanonicalName().equals("project_management")));
        assertTrue(dictionary.extractSkillsFromText("Financial analysis with Excel").stream().anyMatch(s -> s.getCanonicalName().equals("financial_analysis")));
        assertTrue(dictionary.extractSkillsFromText("B2B sales and customer success").stream().anyMatch(s -> s.getCanonicalName().equals("customer_success")));
        assertTrue(dictionary.extractSkillsFromText("Product design with Figma and user research").stream().anyMatch(s -> s.getCanonicalName().equals("figma")));
        assertTrue(dictionary.extractSkillsFromText("Supply chain management and logistics").stream().anyMatch(s -> s.getCanonicalName().equals("supply_chain")));
        assertTrue(dictionary.extractSkillsFromText("Customer service and public speaking").stream().anyMatch(s -> s.getCanonicalName().equals("customer_service")));
    }

    @Test
    void doesNotInferDegreeFromFieldOfStudyMention() {
        assertEquals("Not Specified", parser.parse("Build software for computer science and engineering teams.").getDegreeRequirement());
    }

    @Test
    void detectsExplicitDegreeRequirement() {
        assertEquals("Bachelor's Degree", parser.parse("A bachelor's degree is required.").getDegreeRequirement());
    }

    @Test
    void surfacesUnsupportedRequirementsFromUnbulletedDescriptions() {
        var parsed = parser.parse("Candidates must negotiate vendor agreements. Experience with procurement systems is required.");
        assertTrue(parsed.getExtractedRequirements().stream().anyMatch(text -> text.contains("negotiate vendor agreements")));
        assertTrue(parsed.getExtractedRequirements().stream().anyMatch(text -> text.contains("procurement systems")));
    }
}
