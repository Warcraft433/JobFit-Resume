package com.jobfitresume.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI customOpenAPI() {
        final String securitySchemeName = "sessionCookie";
        return new OpenAPI()
                .info(new Info()
                        .title("JobFit Resume API")
                        .version("1.0.0")
                        .description("Production-ready REST API for JobFit Resume: Career Profile, Rule-Based Matching, ATS Resume Generation, and Application Tracker.")
                        .contact(new Contact().name("JobFit Resume Engineering").email("support@jobfitresume.com"))
                        .license(new License().name("MIT License")))
                .addSecurityItem(new SecurityRequirement().addList(securitySchemeName))
                .components(new Components()
                        .addSecuritySchemes(securitySchemeName,
                                new SecurityScheme()
                                        .name("jobfit_token")
                                        .type(SecurityScheme.Type.APIKEY)
                                        .in(SecurityScheme.In.COOKIE)
                                        .description("HttpOnly session cookie set by the login or registration endpoint. Obtain it by signing in in a browser.")));
    }
}
