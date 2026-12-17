package com.jobfitresume;

import com.jobfitresume.auth.DemoSeeder;
import com.jobfitresume.user.User;
import com.jobfitresume.common.BadRequestException;
import org.springframework.beans.factory.annotation.Autowired;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("dev")
class JobfitResumeApplicationTests {
    @Test
    void restoresDemoProject(@Autowired DemoSeeder seed) {
        var admin = seed.users().findByEmail(User.DEMO_EMAIL).orElseThrow();
        assertTrue(seed.encoder().matches("admin123", admin.getPasswordHash()));
        assertThrows(BadRequestException.class, () -> admin.setRole("ROLE_ADMIN"));
        seed.projects().delete(seed.projects().findByUserIdOrderByDisplayOrderAscCreatedAtDesc(admin.getId()).getFirst());
        seed.run();
        seed.run();
        assertEquals(1, seed.projects().findByUserIdOrderByDisplayOrderAscCreatedAtDesc(admin.getId()).size());
        assertEquals(admin.getPasswordHash(), seed.users().findByEmail(User.DEMO_EMAIL).orElseThrow().getPasswordHash());
    }


    @Test
    void contextLoadsAndFlywayExecutes() {
        // Verifies Spring context, Flyway migration execution, and schema creation
    }
}
