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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StudentSubmissionFileTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private ClassRepository classRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private AssignmentRepository assignmentRepository;
    @Autowired private SubmissionRepository submissionRepository;

    private Assignment setupEnrolledAssignment(String teacherEmail, String studentEmail) {
        User teacher = userRepository.save(User.builder()
                .fullName("Upload Teacher")
                .email(teacherEmail)
                .password("hashed")
                .role(Role.TEACHER)
                .build());
        User student = userRepository.save(User.builder()
                .fullName("Upload Student")
                .email(studentEmail)
                .password("hashed")
                .role(Role.STUDENT)
                .build());
        Classroom classroom = classRepository.save(Classroom.builder()
                .className("Algorithms")
                .classCode("ALG-" + (System.nanoTime() % 100000))
                .teacherId(teacher.getId())
                .build());
        enrollmentRepository.save(Enrollment.builder()
                .classId(classroom.getId())
                .studentId(student.getId())
                .build());
        return assignmentRepository.save(Assignment.builder()
                .classId(classroom.getId())
                .title("Lab 1")
                .dueDate("2026-11-29")
                .maxMarks(100)
                .instructions("Upload PDF")
                .build());
    }

    @Test
    @WithMockUser(username = "upload-student1@alex.edu", roles = {"STUDENT"})
    void rejectsEmptyOrMissingFile() throws Exception {
        Assignment a = setupEnrolledAssignment("upload-teacher1@alex.edu", "upload-student1@alex.edu");
        mockMvc.perform(multipart("/api/v1/student/assignments/" + a.getId() + "/submit-file"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "upload-student2@alex.edu", roles = {"STUDENT"})
    void rejectsInvalidFileExtension() throws Exception {
        Assignment a = setupEnrolledAssignment("upload-teacher2@alex.edu", "upload-student2@alex.edu");
        MockMultipartFile badFile = new MockMultipartFile("file", "malware.exe", "application/octet-stream", "bad".getBytes());
        mockMvc.perform(multipart("/api/v1/student/assignments/" + a.getId() + "/submit-file").file(badFile))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "upload-student3@alex.edu", roles = {"STUDENT"})
    void rejectsOversizedFile() throws Exception {
        Assignment a = setupEnrolledAssignment("upload-teacher3@alex.edu", "upload-student3@alex.edu");
        byte[] large = new byte[25 * 1024 * 1024 + 10];
        MockMultipartFile bigFile = new MockMultipartFile("file", "huge.pdf", "application/pdf", large);
        mockMvc.perform(multipart("/api/v1/student/assignments/" + a.getId() + "/submission").file(bigFile))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "outsider-student@alex.edu", roles = {"STUDENT"})
    void rejectsNotEnrolledStudentWith403() throws Exception {
        Assignment a = setupEnrolledAssignment("upload-teacher6@alex.edu", "upload-student6@alex.edu");
        userRepository.save(User.builder()
                .fullName("Outsider").email("outsider-student@alex.edu").password("hashed").role(Role.STUDENT).build());
        MockMultipartFile pdf = new MockMultipartFile("file", "solution.pdf", "application/pdf", "PDF".getBytes());
        mockMvc.perform(multipart("/api/v1/student/assignments/" + a.getId() + "/submission").file(pdf))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "upload-student4@alex.edu", roles = {"STUDENT"})
    void validUploadAndStudentDownloadSucceeds() throws Exception {
        Assignment a = setupEnrolledAssignment("upload-teacher4@alex.edu", "upload-student4@alex.edu");
        MockMultipartFile pdf = new MockMultipartFile("file", "solution.pdf", "application/pdf", "PDF-CONTENT".getBytes());
        mockMvc.perform(multipart("/api/v1/student/assignments/" + a.getId() + "/submit-file").file(pdf))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.fileName").value("solution.pdf"));

        mockMvc.perform(get("/api/v1/student/assignments/" + a.getId() + "/submission/download"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"solution.pdf\""))
                .andExpect(content().bytes("PDF-CONTENT".getBytes()));
    }

    @Test
    @WithMockUser(username = "upload-teacher5@alex.edu", roles = {"TEACHER"})
    void teacherCanDownloadStudentSubmission() throws Exception {
        User teacher = userRepository.save(User.builder()
                .fullName("Teacher 5").email("upload-teacher5@alex.edu").password("hashed").role(Role.TEACHER).build());
        User student = userRepository.save(User.builder()
                .fullName("Student 5").email("upload-student5@alex.edu").password("hashed").role(Role.STUDENT).build());
        Classroom c = classRepository.save(Classroom.builder()
                .className("CS").classCode("CS-T5").teacherId(teacher.getId()).build());
        Assignment a = assignmentRepository.save(Assignment.builder()
                .classId(c.getId()).title("HW").dueDate("2026-11-29").maxMarks(100).instructions("Do it").build());
        java.nio.file.Path dir = java.nio.file.Paths.get("/tmp/alex-submissions").toAbsolutePath().normalize();
        java.nio.file.Files.createDirectories(dir);
        String storageName = java.util.UUID.randomUUID() + ".txt";
        java.nio.file.Files.writeString(dir.resolve(storageName), "hello teacher");
        Submission sub = submissionRepository.save(Submission.builder()
                .assignmentId(a.getId()).studentId(student.getId()).content("attached")
                .fileName("notes.txt").storageName(storageName).fileSize(13L).contentType("text/plain")
                .status("SUBMITTED").build());

        mockMvc.perform(get("/api/v1/teacher/submissions/" + sub.getId() + "/download"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"notes.txt\""))
                .andExpect(content().string("hello teacher"));
    }
}
