package alex_backend.controller;

import alex_backend.entity.*;
import alex_backend.exception.BadRequestException;
import alex_backend.exception.ResourceNotFoundException;
import alex_backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/student")
@RequiredArgsConstructor
public class StudentController {

    private final UserRepository userRepository;
    private final ClassRepository classRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AssignmentRepository assignmentRepository;
    private final AnnouncementRepository announcementRepository;
    private final SubmissionRepository submissionRepository;
    private final java.time.Clock clock;

    @GetMapping("/classes")
    public ResponseEntity<List<Map<String, Object>>> getEnrolledClasses(Authentication auth) {
        User student = getStudent(auth.getName());
        List<Long> classIds = enrollmentRepository.findByStudentId(student.getId())
                .stream()
                .map(Enrollment::getClassId)
                .toList();
        if (classIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> result = classRepository.findAllById(classIds).stream()
                .filter(Classroom::isActive)
                .map(c -> {
                    String teacherName = userRepository.findById(c.getTeacherId())
                            .map(User::getFullName)
                            .orElse("Faculty");
                    return Map.<String, Object>of(
                            "id", c.getId(),
                            "name", c.getClassName(),
                            "code", c.getClassCode(),
                            "teacherName", teacherName
                    );
                })
                .toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping("/classes/join")
    public ResponseEntity<Map<String, Object>> joinClass(
            @RequestBody Map<String, String> body,
            Authentication auth) {
        String code = body.getOrDefault("code", "").trim().toUpperCase();
        if (code.isBlank()) {
            throw new BadRequestException("Class code is required");
        }
        User student = getStudent(auth.getName());
        Classroom classroom = classRepository.findByClassCodeAndActiveTrue(code)
                .orElseThrow(() -> new ResourceNotFoundException("Invalid class code: " + code));

        if (!enrollmentRepository.existsByClassIdAndStudentId(classroom.getId(), student.getId())) {
            enrollmentRepository.save(Enrollment.builder()
                    .classId(classroom.getId())
                    .studentId(student.getId())
                    .build());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", classroom.getId(),
                "name", classroom.getClassName(),
                "code", classroom.getClassCode()
        ));
    }

    @GetMapping("/assignments")
    public ResponseEntity<List<Map<String, Object>>> getAssignments(Authentication auth) {
        User student = getStudent(auth.getName());
        List<Long> classIds = enrollmentRepository.findByStudentId(student.getId())
                .stream()
                .map(Enrollment::getClassId)
                .toList();
        if (classIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        java.time.Instant now = java.time.Instant.now(clock);
        List<Assignment> assignments = assignmentRepository.findByClassIdInOrderByCreatedAtDesc(classIds).stream()
                .filter(a -> (a.getStatus() == null || a.getStatus().isBlank() || "PUBLISHED".equalsIgnoreCase(a.getStatus()))
                        && (a.getPublishAt() == null || !a.getPublishAt().isAfter(now)))
                .toList();
        if (assignments.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        List<Long> assignmentIds = assignments.stream().map(Assignment::getId).toList();
        Map<Long, Submission> submissionsByAssignmentId = submissionRepository
                .findByStudentIdAndAssignmentIdInOrderBySubmittedAtDesc(student.getId(), assignmentIds)
                .stream()
                .collect(java.util.stream.Collectors.toMap(
                        Submission::getAssignmentId,
                        s -> s,
                        (existing, replacement) -> existing
                ));
        List<Map<String, Object>> result = assignments.stream()
                .map(a -> {
                    Submission sub = submissionsByAssignmentId.get(a.getId());
                    String className = classRepository.findById(a.getClassId())
                            .map(Classroom::getClassName)
                            .orElse("Class #" + a.getClassId());
                    return Map.<String, Object>ofEntries(
                            Map.entry("id", a.getId()),
                            Map.entry("title", a.getTitle()),
                            Map.entry("className", className),
                            Map.entry("dueDate", a.getDueDate()),
                            Map.entry("dueAt", a.getDueAt() != null ? a.getDueAt().toString() : ""),
                            Map.entry("overdue", a.getDueAt() != null && now.isAfter(a.getDueAt())),
                            Map.entry("allowLateSubmissions", a.isAllowLateSubmissions()),
                            Map.entry("maxMarks", a.getMaxMarks()),
                            Map.entry("instructions", a.getInstructions() != null ? a.getInstructions() : ""),
                            Map.entry("status", sub != null ? sub.getStatus() : "Pending"),
                            Map.entry("grade", sub != null && sub.getGrade() != null ? String.valueOf(sub.getGrade()) : ""),
                            Map.entry("feedback", sub != null && sub.getFeedback() != null ? sub.getFeedback() : ""),
                            Map.entry("fileName", sub != null && sub.getFileName() != null ? sub.getFileName() : ""),
                            Map.entry("fileSize", sub != null && sub.getFileSize() != null ? sub.getFileSize() : 0L)
                    );
                })
                .toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping("/announcements")
    public ResponseEntity<List<Map<String, Object>>> getAnnouncements(Authentication auth) {
        User student = getStudent(auth.getName());
        List<Long> classIds = enrollmentRepository.findByStudentId(student.getId())
                .stream()
                .map(Enrollment::getClassId)
                .toList();
        if (classIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> result = announcementRepository.findByClassIdInOrderByCreatedAtDesc(classIds).stream()
                .map(n -> Map.<String, Object>of(
                        "id", n.getId(),
                        "title", n.getTitle(),
                        "content", n.getContent(),
                        "className", "Class #" + n.getClassId(),
                        "createdAt", n.getCreatedAt().toString()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }

    private User getStudent(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated student not found"));
    }

    @PostMapping("/assignments/{assignmentId}/submit")
    public ResponseEntity<Map<String, Object>> submitAssignment(
            @PathVariable Long assignmentId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        User student = getStudent(auth.getName());
        String content = body.getOrDefault("content", "").trim();
        if (content.isBlank()) {
            throw new BadRequestException("Submission content is required");
        }
        Submission sub = submissionRepository
                .findFirstByAssignmentIdAndStudentIdOrderBySubmittedAtDesc(assignmentId, student.getId())
                .map(existing -> {
                    existing.setContent(content);
                    existing.setStatus("SUBMITTED");
                    return existing;
                })
                .orElseGet(() -> Submission.builder()
                        .assignmentId(assignmentId)
                        .studentId(student.getId())
                        .content(content)
                        .status("SUBMITTED")
                        .build());
        sub = submissionRepository.save(sub);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", sub.getId(),
                "status", sub.getStatus()
        ));
    }

    @org.springframework.beans.factory.annotation.Value("${alex.storage.submissions-dir:/tmp/alex-submissions}")
    private String uploadDir;

    private static final java.util.Set<String> ALLOWED_EXTENSIONS = java.util.Set.of(
            "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "csv", "zip",
            "jpg", "jpeg", "png", "py", "java", "c", "cpp", "js", "ts", "ipynb", "md"
    );

    @PostMapping({"/assignments/{assignmentId}/submission", "/assignments/{assignmentId}/submit-file"})
    public ResponseEntity<Map<String, Object>> submitAssignmentWithFile(
            @PathVariable Long assignmentId,
            @RequestParam(value = "content", defaultValue = "") String content,
            @RequestParam(value = "file", required = false) org.springframework.web.multipart.MultipartFile file,
            Authentication auth) throws java.io.IOException {
        User student = getStudent(auth.getName());
        Assignment assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        boolean enrolled = enrollmentRepository.findByStudentId(student.getId()).stream()
                .anyMatch(e -> e.getClassId().equals(assignment.getClassId()));
        if (!enrolled) {
            throw new org.springframework.security.access.AccessDeniedException("You are not enrolled in this class");
        }
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select a file to submit");
        }
        if (file.getSize() > 25L * 1024 * 1024) {
            throw new BadRequestException("File must be under 25MB");
        }
        String rawName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "submission";
        String fileName = java.nio.file.Paths.get(rawName).getFileName().toString().replace("..", "");
        String ext = fileName.contains(".") ? fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase() : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Unsupported file type: ." + ext);
        }

        Submission existing = submissionRepository
                .findFirstByAssignmentIdAndStudentIdOrderBySubmittedAtDesc(assignmentId, student.getId())
                .orElse(null);
        if (existing != null && "GRADED".equalsIgnoreCase(existing.getStatus())) {
            throw new BadRequestException("Cannot replace file after submission has been graded");
        }
        java.time.Instant now = java.time.Instant.now(clock);
        boolean isLate = assignment.getDueAt() != null && now.isAfter(assignment.getDueAt());
        if (isLate && !assignment.isAllowLateSubmissions()) {
            throw new BadRequestException("Late submissions are not allowed for this assignment");
        }
        String submissionStatus = isLate ? "LATE" : "SUBMITTED";

        java.nio.file.Path dir = java.nio.file.Paths.get(uploadDir).toAbsolutePath().normalize();
        java.nio.file.Files.createDirectories(dir);
        String storageName = java.util.UUID.randomUUID() + "." + ext;
        java.nio.file.Path targetPath = dir.resolve(storageName).normalize();
        if (!targetPath.startsWith(dir)) {
            throw new BadRequestException("Invalid storage path");
        }
        java.nio.file.Files.copy(file.getInputStream(), targetPath);

        String oldStorageName = existing != null ? existing.getStorageName() : null;
        String resolvedContent = content.isBlank() ? "File attachment: " + fileName : content.trim();
        long fileSize = file.getSize();
        String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

        Submission toSave = existing != null ? existing : Submission.builder()
                .assignmentId(assignmentId)
                .studentId(student.getId())
                .build();
        toSave.setContent(resolvedContent);
        toSave.setFileName(fileName);
        toSave.setStorageName(storageName);
        toSave.setFileSize(fileSize);
        toSave.setContentType(contentType);
        toSave.setStatus(submissionStatus);

        Submission saved;
        try {
            saved = submissionRepository.save(toSave);
        } catch (RuntimeException ex) {
            java.nio.file.Files.deleteIfExists(targetPath);
            throw ex;
        }

        if (oldStorageName != null && !oldStorageName.isBlank() && !oldStorageName.equals(storageName)) {
            java.nio.file.Files.deleteIfExists(dir.resolve(oldStorageName).normalize());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "status", saved.getStatus(),
                "fileName", fileName,
                "fileSize", fileSize
        ));
    }

    @GetMapping("/assignments/{assignmentId}/submission")
    public ResponseEntity<Map<String, Object>> getOwnSubmission(
            @PathVariable Long assignmentId,
            Authentication auth) {
        User student = getStudent(auth.getName());
        Submission sub = submissionRepository
                .findFirstByAssignmentIdAndStudentIdOrderBySubmittedAtDesc(assignmentId, student.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found"));
        return ResponseEntity.ok(Map.of(
                "id", sub.getId(),
                "fileName", sub.getFileName() != null ? sub.getFileName() : "",
                "fileSize", sub.getFileSize() != null ? sub.getFileSize() : 0L,
                "status", sub.getStatus(),
                "submittedAt", sub.getSubmittedAt() != null ? sub.getSubmittedAt().toString() : "",
                "grade", sub.getGrade() != null ? String.valueOf(sub.getGrade()) : "",
                "feedback", sub.getFeedback() != null ? sub.getFeedback() : ""
        ));
    }

    @GetMapping("/assignments/{assignmentId}/submission/download")
    public ResponseEntity<org.springframework.core.io.Resource> downloadOwnSubmission(
            @PathVariable Long assignmentId,
            Authentication auth) throws java.net.MalformedURLException {
        User student = getStudent(auth.getName());
        Submission sub = submissionRepository
                .findFirstByAssignmentIdAndStudentIdOrderBySubmittedAtDesc(assignmentId, student.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found"));
        if (sub.getStorageName() == null || sub.getStorageName().isBlank()) {
            throw new ResourceNotFoundException("No file attached to this submission");
        }
        java.nio.file.Path dir = java.nio.file.Paths.get(uploadDir).toAbsolutePath().normalize();
        java.nio.file.Path filePath = dir.resolve(sub.getStorageName()).normalize();
        if (!filePath.startsWith(dir)) {
            throw new BadRequestException("Invalid file path");
        }
        org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(filePath.toUri());
        if (!resource.exists()) {
            throw new ResourceNotFoundException("Submitted file not found on server");
        }
        String downloadName = sub.getFileName() != null ? sub.getFileName().replace("\"", "") : "submission";
        String mediaType = sub.getContentType() != null ? sub.getContentType() : "application/octet-stream";
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + downloadName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(org.springframework.http.MediaType.parseMediaType(mediaType))
                .body(resource);
    }
}
