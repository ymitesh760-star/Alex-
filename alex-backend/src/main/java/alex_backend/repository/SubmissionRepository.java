package alex_backend.repository;

import alex_backend.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {
    Optional<Submission> findFirstByAssignmentIdAndStudentIdOrderBySubmittedAtDesc(Long assignmentId, Long studentId);
    List<Submission> findByStudentIdAndAssignmentIdInOrderBySubmittedAtDesc(Long studentId, List<Long> assignmentIds);
    List<Submission> findByAssignmentIdOrderBySubmittedAtDesc(Long assignmentId);
}
