package alex_backend.dto;

import java.time.Instant;

public record ClassResponse(
        Long id,
        String name,
        String description,
        String code,
        Long teacherId,
        boolean active,
        long studentCount,
        Instant createdAt,
        Instant updatedAt
) {
}
