package alex_backend;

import alex_backend.entity.*;
import alex_backend.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class FacultyEnrollmentTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ClassRepository classRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;

    @Test
    @WithMockUser(username = "enroll-teacher@alex.edu", roles = {"TEACHER"})
    void teacherSeesAccurateStudentCountAndRoster() throws Exception {
        User teacher = userRepository.save(User.builder()
                .fullName("Enroll Teacher").email("enroll-teacher@alex.edu").password("hashed").role(Role.TEACHER).build());
        User student = userRepository.save(User.builder()
                .fullName("Enroll Student").email("enroll-student@alex.edu").password("hashed").role(Role.STUDENT).build());
        Classroom c = classRepository.save(Classroom.builder()
                .className("Databases").classCode("DB-101").teacherId(teacher.getId()).build());
        enrollmentRepository.save(Enrollment.builder().classId(c.getId()).studentId(student.getId()).build());

        mockMvc.perform(get("/api/v1/teacher/classes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentCount").value(1));

        mockMvc.perform(get("/api/v1/teacher/classes/" + c.getId() + "/students"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fullName").value("Enroll Student"))
                .andExpect(jsonPath("$[0].email").value("enroll-student@alex.edu"));
    }
}
