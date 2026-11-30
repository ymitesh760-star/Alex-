package alex_backend;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminAuthorizationTest {

    @Autowired private MockMvc mockMvc;

    @Test
    @WithMockUser(username = "student@alex.edu", roles = {"STUDENT"})
    void studentCannotAccessAdminOverview() throws Exception {
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "teacher@alex.edu", roles = {"TEACHER"})
    void teacherCannotAccessAdminOverview() throws Exception {
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "admin@alex.edu", roles = {"ADMIN"})
    void adminCanAccessAdminOverview() throws Exception {
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isOk());
    }
}
