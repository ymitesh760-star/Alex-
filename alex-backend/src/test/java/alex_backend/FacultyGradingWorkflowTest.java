package alex_backend;

import alex_backend.entity.*;
import alex_backend.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class FacultyGradingWorkflowTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ClassRepository classRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private AssignmentRepository assignmentRepository;
    @Autowired private SubmissionRepository submissionRepository;

    @Test
    @WithMockUser(username = "faculty-owner@alex.edu", roles = {"TEACHER"})
    void teacherSeesEnrolledSubmittedAndPendingAndCanGrade() throws Exception {
        User teacher = userRepository.save(User.builder()
                .fullName("Faculty Owner").email("faculty-owner@alex.edu").password("hashed").role(Role.TEACHER).build());
        User s1 = userRepository.save(User.builder()
                .fullName("Submitted Student").email("sub1@alex.edu").password("hashed").role(Role.STUDENT).build());
        User s2 = userRepository.save(User.builder()
                .fullName("Pending Student").email("pen2@alex.edu").password("hashed").role(Role.STUDENT).build());
        Classroom c = classRepository.save(Classroom.builder()
                .className("Compilers").classCode("CMP-101").teacherId(teacher.getId()).build());
        enrollmentRepository.save(Enrollment.builder().classId(c.getId()).studentId(s1.getId()).build());
        enrollmentRepository.save(Enrollment.builder().classId(c.getId()).studentId(s2.getId()).build());

        Assignment a = assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("Lexer Lab").dueDate("2026-12-01").maxMarks(100).status("PUBLISHED").build());
        Submission sub = submissionRepository.save(Submission.builder()
                .assignmentId(a.getId()).studentId(s1.getId()).content("attached")
                .fileName("lexer.pdf").storageName("uuid.pdf").fileSize(100L).status("SUBMITTED").build());

        mockMvc.perform(get("/api/v1/teacher/assignments/" + a.getId() + "/submissions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(post("/api/v1/teacher/submissions/" + sub.getId() + "/grade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"grade\":95,\"feedback\":\"Well structured\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("GRADED"))
                .andExpect(jsonPath("$.grade").value(95));

        mockMvc.perform(post("/api/v1/teacher/submissions/" + sub.getId() + "/grade")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"grade\":150,\"feedback\":\"Too high\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "other-teacher@alex.edu", roles = {"TEACHER"})
    void unauthorizedTeacherGets403OnForeignClassSubmissions() throws Exception {
        User owner = userRepository.save(User.builder()
                .fullName("Owner").email("owner-t@alex.edu").password("hashed").role(Role.TEACHER).build());
        userRepository.save(User.builder()
                .fullName("Other").email("other-teacher@alex.edu").password("hashed").role(Role.TEACHER).build());
        Classroom c = classRepository.save(Classroom.builder()
                .className("Networks").classCode("NET-101").teacherId(owner.getId()).build());
        Assignment a = assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("TCP Lab").dueDate("2026-12-01").maxMarks(100).status("PUBLISHED").build());

        mockMvc.perform(get("/api/v1/teacher/assignments/" + a.getId() + "/submissions"))
                .andExpect(status().isForbidden());
    }
}
