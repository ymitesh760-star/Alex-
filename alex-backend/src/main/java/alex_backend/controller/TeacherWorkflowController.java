package alex_backend.controller;

import alex_backend.entity.*;
import alex_backend.exception.BadRequestException;
import alex_backend.exception.DuplicateResourceException;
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
@RequestMapping("/api/v1/teacher")
@RequiredArgsConstructor
public class TeacherWorkflowController {

    private final UserRepository userRepository;
    private final ClassRepository classRepository;
    private final AssignmentRepository assignmentRepository;
    private final AnnouncementRepository announcementRepository;
    private final SubmissionRepository submissionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final java.time.Clock clock;

    @GetMapping("/classes/{classId}/students")
    public ResponseEntity<List<Map<String, Object>>> getClassStudents(
            @PathVariable Long classId,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Classroom classroom = classRepository.findByIdAndActiveTrue(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("You can only view students in your own classes");
        }
        List<Map<String, Object>> students = enrollmentRepository.findByClassId(classId).stream()
                .map(e -> {
                    User student = userRepository.findById(e.getStudentId()).orElse(null);
                    return Map.<String, Object>of(
                            "id", e.getStudentId(),
                            "fullName", student != null ? student.getFullName() : "Student #" + e.getStudentId(),
                            "email", student != null ? student.getEmail() : "",
                            "enrolledAt", e.getEnrolledAt() != null ? e.getEnrolledAt().toString() : ""
                    );
                })
                .toList();
        return ResponseEntity.ok(students);
    }

    @GetMapping("/assignments")
    public ResponseEntity<List<Map<String, Object>>> getAssignments(Authentication auth) {
        User teacher = getTeacher(auth.getName());
        List<Long> classIds = classRepository.findByTeacherIdAndActiveTrueOrderByCreatedAtDesc(teacher.getId())
                .stream()
                .map(Classroom::getId)
                .toList();
        if (classIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> result = assignmentRepository.findByClassIdInOrderByCreatedAtDesc(classIds).stream()
                .map(a -> Map.<String, Object>of(
                        "id", a.getId(),
                        "title", a.getTitle(),
                        "className", "Class #" + a.getClassId(),
                        "dueDate", a.getDueDate(),
                        "status", "Published"
                ))
                .toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping("/assignments")
    public ResponseEntity<Map<String, Object>> createAssignment(
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Long classId = Long.valueOf(String.valueOf(body.get("classId")));
        Classroom classroom = classRepository.findByIdAndActiveTrue(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new BadRequestException("You can only create assignments for your own classes");
        }
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        String dueDate = String.valueOf(body.getOrDefault("dueDate", "")).trim();
        String dueTime = String.valueOf(body.getOrDefault("dueTime", "23:59")).trim();
        if (dueTime.isBlank()) dueTime = "23:59";
        if (title.isBlank() || dueDate.isBlank()) {
            throw new BadRequestException("Title and due date are required");
        }
        java.time.Instant dueAt;
        try {
            java.time.LocalDate ld = java.time.LocalDate.parse(dueDate);
            java.time.LocalTime lt = java.time.LocalTime.parse(dueTime);
            dueAt = java.time.ZonedDateTime.of(ld, lt, java.time.ZoneId.of("Asia/Kolkata")).toInstant();
        } catch (java.time.format.DateTimeParseException ex) {
            throw new BadRequestException("Invalid due date or time format");
        }
        if (dueAt.isBefore(java.time.Instant.now(clock))) {
            throw new BadRequestException("Due date/time cannot be in the past");
        }
        if (assignmentRepository.existsByClassIdAndTitleIgnoreCase(classId, title)) {
            throw new DuplicateResourceException("An assignment with this title already exists in this class");
        }
        boolean allowLate = body.get("allowLateSubmissions") == null || Boolean.parseBoolean(String.valueOf(body.get("allowLateSubmissions")));
        String status = body.get("status") != null ? String.valueOf(body.get("status")).toUpperCase() : "PUBLISHED";
        java.time.Instant publishAt = null;
        if (body.get("publishAt") != null && !String.valueOf(body.get("publishAt")).isBlank()) {
            publishAt = java.time.Instant.parse(String.valueOf(body.get("publishAt")));
        }
        Assignment saved = assignmentRepository.save(Assignment.builder()
                .classId(classId)
                .title(title)
                .instructions(String.valueOf(body.getOrDefault("instructions", "")))
                .dueDate(dueDate)
                .dueAt(dueAt)
                .publishAt(publishAt)
                .status(status)
                .allowLateSubmissions(allowLate)
                .maxMarks(body.get("maxMarks") != null ? Integer.valueOf(String.valueOf(body.get("maxMarks"))) : 100)
                .build());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "className", classroom.getClassName(),
                "dueDate", saved.getDueDate(),
                "dueAt", saved.getDueAt() != null ? saved.getDueAt().toString() : "",
                "status", saved.getStatus()
        ));
    }

    @PutMapping("/assignments/{id}")
    public ResponseEntity<Map<String, Object>> updateAssignment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Assignment assignment = assignmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        Classroom classroom = classRepository.findByIdAndActiveTrue(assignment.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("You can only edit assignments in your own classes");
        }
        if (body.get("title") != null) {
            String title = String.valueOf(body.get("title")).trim();
            if (!title.isBlank()) assignment.setTitle(title);
        }
        if (body.get("instructions") != null) {
            assignment.setInstructions(String.valueOf(body.get("instructions")));
        }
        if (body.get("dueDate") != null) {
            String dueDate = String.valueOf(body.get("dueDate")).trim();
            String dueTime = String.valueOf(body.getOrDefault("dueTime", "23:59")).trim();
            if (dueTime.isBlank()) dueTime = "23:59";
            java.time.LocalDate ld = java.time.LocalDate.parse(dueDate);
            java.time.LocalTime lt = java.time.LocalTime.parse(dueTime);
            assignment.setDueDate(dueDate);
            assignment.setDueAt(java.time.ZonedDateTime.of(ld, lt, java.time.ZoneId.of("Asia/Kolkata")).toInstant());
        }
        if (body.get("maxMarks") != null) {
            assignment.setMaxMarks(Integer.valueOf(String.valueOf(body.get("maxMarks"))));
        }
        if (body.get("allowLateSubmissions") != null) {
            assignment.setAllowLateSubmissions(Boolean.parseBoolean(String.valueOf(body.get("allowLateSubmissions"))));
        }
        if (body.get("status") != null) {
            assignment.setStatus(String.valueOf(body.get("status")).toUpperCase());
        }
        Assignment saved = assignmentRepository.save(assignment);
        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "dueDate", saved.getDueDate(),
                "dueAt", saved.getDueAt() != null ? saved.getDueAt().toString() : "",
                "maxMarks", saved.getMaxMarks(),
                "status", saved.getStatus()
        ));
    }

    @GetMapping("/assignments/{assignmentId}/stats")
    public ResponseEntity<Map<String, Object>> getAssignmentStats(
            @PathVariable Long assignmentId,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Assignment assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        Classroom classroom = classRepository.findByIdAndActiveTrue(assignment.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Not authorized");
        }
        List<Submission> subs = submissionRepository.findByAssignmentIdOrderBySubmittedAtDesc(assignmentId);
        long gradedCount = subs.stream().filter(s -> "GRADED".equalsIgnoreCase(s.getStatus())).count();
        return ResponseEntity.ok(Map.of(
                "assignmentId", assignmentId,
                "submittedCount", subs.size(),
                "gradedCount", gradedCount
        ));
    }

    @PostMapping("/announcements")
    public ResponseEntity<Map<String, Object>> createAnnouncement(
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Long classId = Long.valueOf(String.valueOf(body.get("classId")));
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        String content = String.valueOf(body.getOrDefault("content", "")).trim();
        if (title.isBlank() || content.isBlank()) {
            throw new BadRequestException("Title and content are required");
        }
        Announcement saved = announcementRepository.save(Announcement.builder()
                .classId(classId)
                .authorId(teacher.getId())
                .title(title)
                .content(content)
                .build());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "title", saved.getTitle(),
                "content", saved.getContent(),
                "createdAt", saved.getCreatedAt().toString()
        ));
    }

    @GetMapping("/assignments/{assignmentId}/submissions")
    public ResponseEntity<List<Map<String, Object>>> getAssignmentSubmissions(
            @PathVariable Long assignmentId,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Assignment assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        Classroom classroom = classRepository.findByIdAndActiveTrue(assignment.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("You can only view submissions for your own classes");
        }
        Map<Long, Submission> subByStudentId = submissionRepository.findByAssignmentIdOrderBySubmittedAtDesc(assignmentId)
                .stream()
                .collect(java.util.stream.Collectors.toMap(
                        Submission::getStudentId,
                        s -> s,
                        (existing, replacement) -> existing
                ));
        List<Map<String, Object>> result = enrollmentRepository.findByClassId(classroom.getId()).stream()
                .map(e -> {
                    User student = userRepository.findById(e.getStudentId()).orElse(null);
                    Submission s = subByStudentId.get(e.getStudentId());
                    return Map.<String, Object>ofEntries(
                            Map.entry("id", s != null ? s.getId() : 0L),
                            Map.entry("studentId", e.getStudentId()),
                            Map.entry("studentName", student != null ? student.getFullName() : "Student #" + e.getStudentId()),
                            Map.entry("studentEmail", student != null ? student.getEmail() : ""),
                            Map.entry("content", s != null && s.getContent() != null ? s.getContent() : ""),
                            Map.entry("fileName", s != null && s.getFileName() != null ? s.getFileName() : ""),
                            Map.entry("fileSize", s != null && s.getFileSize() != null ? s.getFileSize() : 0L),
                            Map.entry("status", s != null ? s.getStatus() : "Pending"),
                            Map.entry("grade", s != null && s.getGrade() != null ? s.getGrade() : ""),
                            Map.entry("feedback", s != null && s.getFeedback() != null ? s.getFeedback() : ""),
                            Map.entry("maxMarks", assignment.getMaxMarks() != null ? assignment.getMaxMarks() : 100),
                            Map.entry("submittedAt", s != null && s.getSubmittedAt() != null ? s.getSubmittedAt().toString() : "")
                    );
                })
                .toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping("/submissions/{id}/grade")
    public ResponseEntity<Map<String, Object>> gradeSubmission(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User teacher = getTeacher(auth.getName());
        Submission sub = submissionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found"));
        Assignment assignment = assignmentRepository.findById(sub.getAssignmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        Classroom classroom = classRepository.findByIdAndActiveTrue(assignment.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("You can only grade submissions in your own classes");
        }
        int grade = Integer.parseInt(String.valueOf(body.get("grade")));
        int maxMarks = assignment.getMaxMarks() != null ? assignment.getMaxMarks() : 100;
        if (grade < 0 || grade > maxMarks) {
            throw new BadRequestException("Grade must be between 0 and " + maxMarks);
        }
        sub.setGrade(grade);
        sub.setFeedback(String.valueOf(body.getOrDefault("feedback", "")));
        sub.setGradedBy(teacher.getId());
        sub.setGradedAt(java.time.Instant.now(clock));
        sub.setStatus("GRADED");
        submissionRepository.save(sub);
        return ResponseEntity.ok(Map.of("id", sub.getId(), "status", sub.getStatus(), "grade", sub.getGrade()));
    }

    @org.springframework.beans.factory.annotation.Value("${alex.storage.submissions-dir:/tmp/alex-submissions}")
    private String uploadDir;

    @GetMapping("/submissions/{id}/download")
    public ResponseEntity<org.springframework.core.io.Resource> downloadStudentSubmission(
            @PathVariable Long id,
            Authentication auth) throws java.net.MalformedURLException {
        User teacher = getTeacher(auth.getName());
        Submission sub = submissionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Submission not found"));
        Assignment assignment = assignmentRepository.findById(sub.getAssignmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        Classroom classroom = classRepository.findById(assignment.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!classroom.getTeacherId().equals(teacher.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Not authorized to download this submission");
        }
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

    private User getTeacher(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated teacher not found"));
    }
}
