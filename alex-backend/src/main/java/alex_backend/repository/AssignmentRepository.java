package alex_backend.repository;

import alex_backend.entity.Assignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {
    List<Assignment> findByClassIdInOrderByCreatedAtDesc(List<Long> classIds);
    boolean existsByClassIdAndTitleIgnoreCase(Long classId, String title);
}
