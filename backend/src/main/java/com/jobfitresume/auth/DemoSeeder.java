package com.jobfitresume.auth;

import com.jobfitresume.profile.UserProfile;
import com.jobfitresume.profile.UserProfileRepository;
import com.jobfitresume.project.Project;
import com.jobfitresume.project.ProjectRepository;
import com.jobfitresume.user.User;
import com.jobfitresume.user.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public record DemoSeeder(UserRepository users, PasswordEncoder encoder,
                         UserProfileRepository profiles, ProjectRepository projects) implements CommandLineRunner {
    @Override
    public void run(String... args) {
        User demo = users.findByEmail(User.DEMO_EMAIL).orElseGet(() ->
                users.save(new User("Alex Morgan", User.DEMO_EMAIL, encoder.encode("admin123"))));

        if (profiles.findByUserId(demo.getId()).isEmpty()) {
            UserProfile profile = new UserProfile(demo.getId());
            profile.setContactEmail(User.DEMO_EMAIL);
            profile.setProfessionalHeadline("Java Developer");
            profile.setProfessionalSummary("I build Spring Boot APIs and React dashboards for small teams.");
            profiles.save(profile);
        }
        String name = "Team Task Board";
        if (projects.findByUserIdOrderByDisplayOrderAscCreatedAtDesc(demo.getId()).stream()
                .noneMatch(project -> name.equals(project.getName()))) {
            Project project = new Project();
            project.setUserId(demo.getId());
            project.setName(name);
            project.setDescription("Built a shared board for assigning tasks and tracking deadlines.");
            project.setTechnicalStack("Java, Spring Boot, React, PostgreSQL");
            project.setFeatured(true);
            projects.save(project);
        }
    }
}
