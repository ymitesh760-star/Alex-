package alex_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "submissions",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_submissions_assignment_student",
                columnNames = {"assignment_id", "student_id"}
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Submission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long assignmentId;

    @Column(nullable = false)
    private Long studentId;

    @Column(nullable = false, length = 3000)
    private String content;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "SUBMITTED";

    private Integer grade;

    @Column(length = 1000)
    private String feedback;

    private Long gradedBy;

    private Instant gradedAt;

    @Column(length = 255)
    private String fileName;

    @Column(length = 255)
    private String storageName;

    private Long fileSize;

    @Column(length = 120)
    private String contentType;

    @Column(nullable = false, updatable = false)
    @Builder.Default
    private Instant submittedAt = Instant.now();
}
