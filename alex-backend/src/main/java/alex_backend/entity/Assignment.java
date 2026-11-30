package alex_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "assignments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Assignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long classId;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(length = 2000)
    private String instructions;

    @Column(nullable = false, length = 40)
    private String dueDate;

    private Instant dueAt;

    private Instant publishAt;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "PUBLISHED";

    @Column(nullable = false)
    @Builder.Default
    private boolean allowLateSubmissions = true;

    @Column(nullable = false)
    @Builder.Default
    private Integer maxMarks = 100;

    @Column(nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
