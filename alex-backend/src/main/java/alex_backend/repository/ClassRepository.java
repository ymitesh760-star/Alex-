package alex_backend.repository;

import alex_backend.entity.Classroom;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ClassRepository extends JpaRepository<Classroom, Long> {
    List<Classroom> findByTeacherIdAndActiveTrueOrderByCreatedAtDesc(Long teacherId);
    Optional<Classroom> findByIdAndActiveTrue(Long id);
    Optional<Classroom> findByClassCodeAndActiveTrue(String classCode);
    boolean existsByClassCode(String classCode);
    long countByActiveTrue();
}
