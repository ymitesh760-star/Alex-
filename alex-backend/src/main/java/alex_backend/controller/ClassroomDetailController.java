package alex_backend.controller;

import alex_backend.entity.*;
import alex_backend.exception.BadRequestException;
import alex_backend.exception.ResourceNotFoundException;
import alex_backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/classes/{classId}")
@RequiredArgsConstructor
public class ClassroomDetailController {

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "doc", "docx", "ppt", "pptx", "png", "jpg", "jpeg");
    private static final Path UPLOAD_DIR = Paths.get("uploads").toAbsolutePath().normalize();

    private final UserRepository userRepository;
    private final ClassRepository classRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AnnouncementRepository announcementRepository;
    private final AssignmentRepository assignmentRepository;
    private final LearningMaterialRepository materialRepository;

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> getOverview(
            @PathVariable Long classId,
            Authentication auth) {
        User user = getUser(auth.getName());
        Classroom classroom = getAuthorizedClass(classId, user);

        String teacherName = userRepository.findById(classroom.getTeacherId())
                .map(User::getFullName)
                .orElse("Faculty");

        List<Map<String, Object>> announcements = announcementRepository
                .findByClassIdInOrderByCreatedAtDesc(List.of(classId)).stream()
                .map(a -> Map.<String, Object>of(
                        "id", a.getId(),
                        "title", a.getTitle(),
                        "content", a.getContent(),
                        "createdAt", a.getCreatedAt().toString()
                ))
                .toList();

        List<Map<String, Object>> assignments = assignmentRepository
                .findByClassIdInOrderByCreatedAtDesc(List.of(classId)).stream()
                .map(a -> Map.<String, Object>of(
                        "id", a.getId(),
                        "title", a.getTitle(),
                        "dueDate", a.getDueDate(),
                        "maxMarks", a.getMaxMarks()
                ))
                .toList();

        List<Map<String, Object>> materials = materialRepository
                .findByClassIdOrderByCreatedAtDesc(classId).stream()
                .map(m -> Map.<String, Object>of(
                        "id", m.getId(),
                        "title", m.getTitle(),
                        "fileName", m.getFileName(),
                        "fileSize", m.getFileSize(),
                        "createdAt", m.getCreatedAt().toString()
                ))
                .toList();

        List<Long> studentIds = enrollmentRepository.findByClassId(classId).stream()
                .map(Enrollment::getStudentId)
                .toList();
        List<Map<String, Object>> students = studentIds.isEmpty()
                ? List.of()
                : userRepository.findAllById(studentIds).stream()
                        .map(s -> Map.<String, Object>of(
                                "id", s.getId(),
                                "fullName", s.getFullName(),
                                "email", s.getEmail()
                        ))
                        .toList();

        return ResponseEntity.ok(Map.of(
                "id", classroom.getId(),
                "name", classroom.getClassName(),
                "description", classroom.getDescription() != null ? classroom.getDescription() : "",
                "code", classroom.getClassCode(),
                "teacherName", teacherName,
                "announcements", announcements,
                "assignments", assignments,
                "materials", materials,
                "students", students
        ));
    }

    @PostMapping("/materials")
    public ResponseEntity<Map<String, Object>> uploadMaterial(
            @PathVariable Long classId,
            @RequestParam("title") String title,
            @RequestParam("file") MultipartFile file,
            Authentication auth) throws IOException {
        User user = getUser(auth.getName());
        Classroom classroom = getAuthorizedClass(classId, user);
        if (!classroom.getTeacherId().equals(user.getId()) && user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only the class teacher can upload materials");
        }
        if (file.isEmpty() || file.getSize() > MAX_FILE_SIZE) {
            throw new BadRequestException("File must be non-empty and under 10MB");
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "file";
        String ext = originalName.contains(".")
                ? originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase()
                : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported file type. Allowed: PDF, DOC, DOCX, PPT, PPTX, PNG, JPG");
        }

        Files.createDirectories(UPLOAD_DIR);
        String storageName = UUID.randomUUID() + "." + ext;
        Files.copy(file.getInputStream(), UPLOAD_DIR.resolve(storageName));

        LearningMaterial saved = materialRepository.save(LearningMaterial.builder()
                .classId(classId)
                .uploadedBy(user.getId())
                .title(title.trim().isEmpty() ? originalName : title.trim())
                .fileName(originalName)
                .contentType(file.getContentType() != null ? file.getContentType() : "application/octet-stream")
                .fileSize(file.getSize())
                .storageName(storageName)
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "fileName", saved.getFileName(),
                "fileSize", saved.getFileSize(),
                "createdAt", saved.getCreatedAt().toString()
        ));
    }

    @GetMapping("/materials/{materialId}/download")
    public ResponseEntity<Resource> downloadMaterial(
            @PathVariable Long classId,
            @PathVariable Long materialId,
            Authentication auth) throws IOException {
        User user = getUser(auth.getName());
        getAuthorizedClass(classId, user);
        LearningMaterial material = materialRepository.findById(materialId)
                .orElseThrow(() -> new ResourceNotFoundException("Material not found"));
        if (!material.getClassId().equals(classId)) {
            throw new AccessDeniedException("Material does not belong to this class");
        }
        Path filePath = UPLOAD_DIR.resolve(material.getStorageName()).normalize();
        Resource resource = new UrlResource(filePath.toUri());
        if (!resource.exists()) {
            throw new ResourceNotFoundException("File not found on server");
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(material.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + material.getFileName() + "\"")
                .body(resource);
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    private Classroom getAuthorizedClass(Long classId, User user) {
        Classroom classroom = classRepository.findByIdAndActiveTrue(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        boolean isTeacher = classroom.getTeacherId().equals(user.getId());
        boolean isStudent = enrollmentRepository.existsByClassIdAndStudentId(classId, user.getId());
        if (!isTeacher && !isStudent && user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("You do not have access to this classroom");
        }
        return classroom;
    }
}
