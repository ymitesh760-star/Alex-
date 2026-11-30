package alex_backend.controller;

import alex_backend.entity.Role;
import alex_backend.entity.User;
import alex_backend.exception.ResourceNotFoundException;
import alex_backend.repository.ClassRepository;
import alex_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserRepository userRepository;
    private final ClassRepository classRepository;

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Long>> getOverview() {
        return ResponseEntity.ok(Map.of(
                "totalStudents", userRepository.countByRole(Role.STUDENT),
                "totalTeachers", userRepository.countByRole(Role.TEACHER),
                "activeClasses", classRepository.countByActiveTrue()
        ));
    }

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getUsers() {
        List<Map<String, Object>> users = userRepository.findAll().stream()
                .map(u -> Map.<String, Object>of(
                        "id", u.getId(),
                        "fullName", u.getFullName(),
                        "email", u.getEmail(),
                        "role", u.getRole().name(),
                        "enabled", u.isEnabled()
                ))
                .toList();
        return ResponseEntity.ok(users);
    }

    @PatchMapping("/users/{id}/status")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            @PathVariable Long id,
            org.springframework.security.core.Authentication auth) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (auth != null && user.getEmail().equalsIgnoreCase(auth.getName())) {
            throw new alex_backend.exception.BadRequestException("You cannot deactivate your own account");
        }
        if (user.getRole() == Role.ADMIN && user.isEnabled() && userRepository.countByRole(Role.ADMIN) <= 1) {
            throw new alex_backend.exception.BadRequestException("Cannot deactivate the last admin");
        }
        user.setEnabled(!user.isEnabled());
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "id", user.getId(),
                "enabled", user.isEnabled()
        ));
    }

    @PatchMapping("/users/{id}/role")
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            org.springframework.security.core.Authentication auth) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Role newRole = Role.valueOf(body.getOrDefault("role", "").trim().toUpperCase());
        if (auth != null && user.getEmail().equalsIgnoreCase(auth.getName()) && newRole != Role.ADMIN) {
            throw new alex_backend.exception.BadRequestException("You cannot demote yourself");
        }
        if (user.getRole() == Role.ADMIN && newRole != Role.ADMIN && userRepository.countByRole(Role.ADMIN) <= 1) {
            throw new alex_backend.exception.BadRequestException("Cannot demote the last admin");
        }
        user.setRole(newRole);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "id", user.getId(),
                "role", user.getRole().name()
        ));
    }
}
