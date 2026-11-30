package alex_backend.controller;

import alex_backend.dto.ClassResponse;
import alex_backend.dto.CreateClassRequest;
import alex_backend.service.ClassService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/teacher/classes")
@RequiredArgsConstructor
public class ClassController {

    private final ClassService classService;

    @PostMapping
    public ResponseEntity<ClassResponse> createClass(
            @Valid @RequestBody CreateClassRequest request,
            Authentication authentication) {
        ClassResponse created = classService.createClass(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<ClassResponse>> getTeacherClasses(Authentication authentication) {
        return ResponseEntity.ok(classService.getTeacherClasses(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ClassResponse> getClassById(
            @PathVariable Long id,
            Authentication authentication) {
        return ResponseEntity.ok(classService.getClassById(id, authentication.getName()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ClassResponse> updateClass(
            @PathVariable Long id,
            @Valid @RequestBody CreateClassRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(classService.updateClass(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteClass(
            @PathVariable Long id,
            Authentication authentication) {
        classService.deleteClass(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }
}
