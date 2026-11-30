package alex_backend.service;

import alex_backend.dto.ClassResponse;
import alex_backend.dto.CreateClassRequest;
import alex_backend.entity.Classroom;
import alex_backend.entity.User;
import alex_backend.exception.ResourceNotFoundException;
import alex_backend.repository.ClassRepository;
import alex_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ClassService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final ClassRepository classRepository;
    private final UserRepository userRepository;
    private final alex_backend.repository.EnrollmentRepository enrollmentRepository;

    @Transactional
    public ClassResponse createClass(CreateClassRequest request, String teacherEmail) {
        User teacher = getTeacherByEmail(teacherEmail);

        Classroom classroom = Classroom.builder()
                .className(request.name().trim())
                .description(request.description() != null ? request.description().trim() : "")
                .classCode(generateUniqueClassCode())
                .teacherId(teacher.getId())
                .build();

        return toResponse(classRepository.save(classroom));
    }

    @Transactional(readOnly = true)
    public List<ClassResponse> getTeacherClasses(String teacherEmail) {
        User teacher = getTeacherByEmail(teacherEmail);
        return classRepository.findByTeacherIdAndActiveTrueOrderByCreatedAtDesc(teacher.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClassResponse getClassById(Long id, String teacherEmail) {
        User teacher = getTeacherByEmail(teacherEmail);
        Classroom classroom = getOwnedClass(id, teacher.getId());
        return toResponse(classroom);
    }

    @Transactional
    public ClassResponse updateClass(Long id, CreateClassRequest request, String teacherEmail) {
        User teacher = getTeacherByEmail(teacherEmail);
        Classroom classroom = getOwnedClass(id, teacher.getId());
        classroom.setClassName(request.name().trim());
        classroom.setDescription(request.description() != null ? request.description().trim() : "");
        return toResponse(classRepository.save(classroom));
    }

    @Transactional
    public void deleteClass(Long id, String teacherEmail) {
        User teacher = getTeacherByEmail(teacherEmail);
        Classroom classroom = getOwnedClass(id, teacher.getId());
        classroom.setActive(false);
        classRepository.save(classroom);
    }

    private User getTeacherByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated teacher not found"));
    }

    private Classroom getOwnedClass(Long classId, Long teacherId) {
        Classroom classroom = classRepository.findByIdAndActiveTrue(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacherId)) {
            throw new AccessDeniedException("You do not have permission to access this class");
        }
        return classroom;
    }

    private String generateUniqueClassCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder("ALEX-");
            for (int i = 0; i < 6; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            code = sb.toString();
        } while (classRepository.existsByClassCode(code));
        return code;
    }

    private ClassResponse toResponse(Classroom c) {
        return new ClassResponse(
                c.getId(),
                c.getClassName(),
                c.getDescription(),
                c.getClassCode(),
                c.getTeacherId(),
                c.isActive(),
                enrollmentRepository.countByClassId(c.getId()),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }
}
