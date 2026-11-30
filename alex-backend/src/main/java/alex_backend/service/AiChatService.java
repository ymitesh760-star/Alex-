package alex_backend.service;

import alex_backend.dto.AiChatRequest;
import alex_backend.dto.AiChatResponse;
import alex_backend.entity.Role;
import alex_backend.entity.User;
import alex_backend.exception.BadRequestException;
import alex_backend.repository.ClassRepository;
import alex_backend.repository.EnrollmentRepository;
import alex_backend.repository.UserRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AiChatService {

    private final UserRepository userRepository;
    private final ClassRepository classRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-2.5-flash}")
    private String geminiModel;

    private final java.util.concurrent.ConcurrentHashMap<String, java.util.Deque<java.time.Instant>> rateLimitMap =
            new java.util.concurrent.ConcurrentHashMap<>();

    public AiChatResponse chat(AiChatRequest request, String userEmail) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "ALEX AI is not configured yet. Set the GEMINI_API_KEY environment variable on the backend.");
        }
        checkRateLimit(userEmail);

        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new BadRequestException("Authenticated user not found"));

        String context = buildAcademicContext(user);
        List<Map<String, Object>> contents = new java.util.ArrayList<>();
        if (request.history() != null) {
            for (AiChatRequest.ChatTurn turn : request.history()) {
                if (turn.text() != null && !turn.text().isBlank()) {
                    String geminiRole = "assistant".equalsIgnoreCase(turn.role()) ? "model" : "user";
                    contents.add(Map.of("role", geminiRole, "parts", List.of(Map.of("text", turn.text()))));
                }
            }
        }
        String prompt = (contents.isEmpty() ? context + "\n\n" : "") + request.message().trim();
        contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", prompt))));

        try {
            String cleanModel = geminiModel.trim().replace("\"", "").replace("'", "");
            String cleanKey = geminiApiKey.trim().replace("\"", "").replace("'", "");
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + cleanModel + ":generateContent?key=" + cleanKey;

            Map<String, Object> payload = Map.of("contents", contents);

            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(30))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 429) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                        "AI rate limit reached. Please try again in a moment.");
            }
            if (response.statusCode() >= 400) {
                String providerMsg = "";
                try {
                    providerMsg = objectMapper.readTree(response.body()).path("error").path("message").asText("");
                } catch (Exception ignored) {}
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                        "AI provider returned status " + response.statusCode()
                                + (providerMsg.isBlank() ? "." : ": " + providerMsg));
            }

            JsonNode root = objectMapper.readTree(response.body());
            String reply = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText();
            if (reply == null || reply.isBlank()) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                        "AI provider returned an empty response.");
            }

            String convId = (request.conversationId() != null && !request.conversationId().isBlank())
                    ? request.conversationId()
                    : UUID.randomUUID().toString();

            return new AiChatResponse(reply, convId, geminiModel);
        } catch (org.springframework.web.server.ResponseStatusException | BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to reach Gemini AI service (" + ex.getClass().getSimpleName() + ").");
        }
    }

    private void checkRateLimit(String userEmail) {
        java.time.Instant now = java.time.Instant.now();
        java.time.Instant cutoff = now.minusSeconds(60);
        java.util.Deque<java.time.Instant> timestamps = rateLimitMap.computeIfAbsent(userEmail, k -> new java.util.ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= 20) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                        "Rate limit exceeded. Please wait a minute before sending more AI requests.");
            }
            timestamps.addLast(now);
        }
    }

    private String buildAcademicContext(User user) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are ALEX AI, an Academic Intelligence Assistant for the ALEX Learning Management System. ");
        sb.append("User: ").append(user.getFullName()).append(" (Role: ").append(user.getRole().name()).append("). ");
        if (user.getRole() == Role.STUDENT) {
            int enrolled = enrollmentRepository.findByStudentId(user.getId()).size();
            sb.append("Enrolled classes count: ").append(enrolled).append(". ");
        } else if (user.getRole() == Role.TEACHER) {
            int teaching = classRepository.findByTeacherIdAndActiveTrueOrderByCreatedAtDesc(user.getId()).size();
            sb.append("Active classes taught: ").append(teaching).append(". ");
        }
        sb.append("Answer clearly with structured steps or code blocks when helpful. Never invent course records or grades.");
        return sb.toString();
    }
}
