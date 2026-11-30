package alex_backend.repository;

import alex_backend.entity.LearningMaterial;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningMaterialRepository extends JpaRepository<LearningMaterial, Long> {
    List<LearningMaterial> findByClassIdOrderByCreatedAtDesc(Long classId);
}
