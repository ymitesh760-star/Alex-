package alex_backend.dto;

import alex_backend.entity.Role;

public record AuthResponse(
        String token,
        String email,
        String fullName,
        Role role
) {
}
