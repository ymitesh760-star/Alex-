package alex_backend.dto;

public record AiChatResponse(
        String reply,
        String conversationId,
        String model
) {
}
