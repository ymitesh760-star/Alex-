package alex_backend.repository;

import alex_backend.entity.Enrollment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    List<Enrollment> findByStudentId(Long studentId);
    List<Enrollment> findByClassId(Long classId);
    long countByClassId(Long classId);
    boolean existsByClassIdAndStudentId(Long classId, Long studentId);
}
