package alex_backend;

import alex_backend.entity.*;
import alex_backend.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StudentAssignmentsRegressionTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ClassRepository classRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private AssignmentRepository assignmentRepository;

    @Autowired
    private SubmissionRepository submissionRepository;

    @Test
    @WithMockUser(username = "regression-student@alex.edu", roles = {"STUDENT"})
    void studentAssignmentsReturns200AndResubmitUpsertsWithoutDuplicates() throws Exception {
        User teacher = userRepository.save(User.builder()
                .fullName("Test Teacher")
                .email("regression-teacher@alex.edu")
                .password("hashed")
                .role(Role.TEACHER)
                .build());

        User student = userRepository.save(User.builder()
                .fullName("Test Student")
                .email("regression-student@alex.edu")
                .password("hashed")
                .role(Role.STUDENT)
                .build());

        Classroom classroom = classRepository.save(Classroom.builder()
                .className("CS101")
                .classCode("CS101-REG")
                .teacherId(teacher.getId())
                .build());

        enrollmentRepository.save(Enrollment.builder()
                .classId(classroom.getId())
                .studentId(student.getId())
                .build());

        Assignment assignment = assignmentRepository.save(Assignment.builder()
                .classId(classroom.getId())
                .title("Lab 1 Binary Search")
                .dueDate("2026-11-29")
                .maxMarks(100)
                .instructions("Implement binary search")
                .build());

        // Submit twice: must upsert, not create duplicate rows
        mockMvc.perform(post("/api/v1/student/assignments/" + assignment.getId() + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"First attempt\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/student/assignments/" + assignment.getId() + "/submit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Second attempt\"}"))
                .andExpect(status().isCreated());

        assertEquals(1, submissionRepository
                .findByStudentIdAndAssignmentIdInOrderBySubmittedAtDesc(student.getId(), java.util.List.of(assignment.getId()))
                .size());

        mockMvc.perform(get("/api/v1/student/assignments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Lab 1 Binary Search"))
                .andExpect(jsonPath("$[0].status").value("SUBMITTED"));

        // Direct duplicate insert must be rejected by the unique constraint
        assertThrows(DataIntegrityViolationException.class, () -> {
            submissionRepository.saveAndFlush(Submission.builder()
                    .assignmentId(assignment.getId())
                    .studentId(student.getId())
                    .content("Duplicate attempt")
                    .status("SUBMITTED")
                    .build());
        });
    }
}
