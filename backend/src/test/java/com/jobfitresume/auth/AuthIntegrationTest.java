package com.jobfitresume.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobfitresume.auth.dto.LoginRequest;
import com.jobfitresume.auth.dto.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void testRegisterAndLoginAndGetMe() throws Exception {
        MvcResult csrfResult = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isOk())
                .andReturn();
        String csrfToken = objectMapper.readTree(csrfResult.getResponse().getContentAsString()).path("data").asText();
        jakarta.servlet.http.Cookie csrfCookie = csrfResult.getResponse().getCookie("XSRF-TOKEN");
        RegisterRequest registerReq = new RegisterRequest("Alice Smith", "alice@example.com", "Password123!");

        // 1. Register User
        MvcResult registerResult = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .cookie(csrfCookie)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.user.email").value("alice@example.com"))
                .andExpect(jsonPath("$.data.token").doesNotExist())
                .andExpect(header().exists("Set-Cookie"))
                .andReturn();

        // 2. Reject duplicate email
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .cookie(csrfCookie)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // 3. Login User
        LoginRequest loginReq = new LoginRequest("alice@example.com", "Password123!");
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .cookie(csrfCookie)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").doesNotExist())
                .andReturn();

        // 4. Access /auth/me with the HttpOnly session cookie
        mockMvc.perform(get("/api/v1/auth/me")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("alice@example.com"))
                .andExpect(jsonPath("$.data.fullName").value("Alice Smith"));

        // 5. Access without token should be rejected (403/401)
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isForbidden());

        // A bearer header cannot replace the HttpOnly cookie.
        String rejectedBearer = loginResult.getResponse().getCookie("jobfit_token").getValue();
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + rejectedBearer))
                .andExpect(status().isForbidden());

        // State-changing requests require a valid CSRF token.
        mockMvc.perform(post("/api/v1/auth/logout").cookie(loginResult.getResponse().getCookie("jobfit_token")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token"), csrfCookie)
                        .header("X-XSRF-TOKEN", "invalid"))
                .andExpect(status().isForbidden());

        // Password changes revalidate the current password and preserve cookie auth.
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token"), csrfCookie)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"wrong-password\",\"newPassword\":\"Password456!\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token"), csrfCookie)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Password123!\",\"newPassword\":\"Password456!\"}"))
                .andExpect(status().isOk()).andReturn();

        // Account deletion requires the current password, then clears the session cookie.
        mockMvc.perform(delete("/api/v1/auth/account")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token"), csrfCookie)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Password123!\"}"))
                .andExpect(status().isBadRequest());
        MvcResult deleted = mockMvc.perform(delete("/api/v1/auth/account")
                        .cookie(loginResult.getResponse().getCookie("jobfit_token"), csrfCookie)
                        .header("X-XSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Password456!\"}"))
                .andExpect(status().isOk()).andReturn();
        org.junit.jupiter.api.Assertions.assertTrue(deleted.getResponse().getHeaders("Set-Cookie").stream()
                .anyMatch(value -> value.startsWith("jobfit_token=;")));
    }
}
