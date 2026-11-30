package alex_backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AlexBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(AlexBackendApplication.class, args);
	}

	@org.springframework.context.annotation.Bean
	public java.time.Clock clock() {
		return java.time.Clock.systemUTC();
	}

}
