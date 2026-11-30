package alex_backend;

import alex_backend.entity.*;
import alex_backend.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AssignmentDeadlineTimezoneTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ClassRepository classRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private AssignmentRepository assignmentRepository;

    @Test
    @WithMockUser(username = "tz-student@alex.edu", roles = {"STUDENT"})
    void scheduledVisibilityAndLateSubmissionRulesWork() throws Exception {
        User teacher = userRepository.save(User.builder()
                .fullName("TZ Teacher").email("tz-teacher@alex.edu").password("hashed").role(Role.TEACHER).build());
        User student = userRepository.save(User.builder()
                .fullName("TZ Student").email("tz-student@alex.edu").password("hashed").role(Role.STUDENT).build());
        Classroom c = classRepository.save(Classroom.builder()
                .className("OS").classCode("OS-TZ1").teacherId(teacher.getId()).build());
        enrollmentRepository.save(Enrollment.builder().classId(c.getId()).studentId(student.getId()).build());

        // Future scheduled assignment: must NOT be visible
        assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("Future Assignment").dueDate("2026-12-10")
                .dueAt(Instant.now().plus(10, ChronoUnit.DAYS))
                .publishAt(Instant.now().plus(2, ChronoUnit.DAYS))
                .status("PUBLISHED").build());

        // Past due, late allowed
        Assignment lateAllowed = assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("Late Allowed").dueDate("2026-11-28")
                .dueAt(Instant.now().minus(1, ChronoUnit.HOURS))
                .status("PUBLISHED").allowLateSubmissions(true).build());

        // Past due, late blocked
        Assignment lateBlocked = assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("Late Blocked").dueDate("2026-11-28")
                .dueAt(Instant.now().minus(1, ChronoUnit.HOURS))
                .status("PUBLISHED").allowLateSubmissions(false).build());

        mockMvc.perform(get("/api/v1/student/assignments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        MockMultipartFile pdf = new MockMultipartFile("file", "work.pdf", "application/pdf", "PDF".getBytes());

        mockMvc.perform(multipart("/api/v1/student/assignments/" + lateAllowed.getId() + "/submission").file(pdf))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("LATE"));

        mockMvc.perform(multipart("/api/v1/student/assignments/" + lateBlocked.getId() + "/submission").file(pdf))
                .andExpect(status().isBadRequest());
    }
}
