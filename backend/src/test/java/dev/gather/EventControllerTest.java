package dev.gather;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${TEST_DB_URL:jdbc:h2:mem:test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE}",
        "spring.datasource.username=${TEST_DB_USER:sa}",
        "spring.datasource.password=${TEST_DB_PASSWORD:}",
        "app.ui-origin=http://localhost:5173"
})
class EventControllerTest {
    @LocalServerPort int port;
    @Autowired JdbcClient db;
    private final HttpClient http = HttpClient.newHttpClient();
    private final JsonMapper json = new JsonMapper();

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/events/" + path));
    }

    private HttpResponse<String> register(long id, String body) throws Exception {
        return http.send(request(id + "/registrations")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void servesTheSeededEventAndAllowsTheUiOrigin() throws Exception {
        var response = http.send(request("1").header("Origin", "http://localhost:5173").build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:5173");
        assertThat(response.body()).contains("Pacific Dev Summit", "America/Vancouver", "startsAt");
    }

    @Test
    void listsPublicDetailsAndReusesTheUserAcrossEvents() throws Exception {
        db.sql("""
                INSERT INTO events (name, starts_at, time_zone, venue)
                SELECT 'Workshop', starts_at, time_zone, venue FROM events WHERE id = 1
                """).update();
        long workshop = db.sql("SELECT id FROM events WHERE name = 'Workshop'").query(Long.class).single();
        String entry = """
                {"fullName":"  Alex Rivera ", "email":" ALEX@example.org ", "company":" Studio "}
                """;
        String second = """
                {"fullName":"Alex R.", "email":"alex@example.org"}
                """;
        assertThat(register(1, entry).statusCode()).isEqualTo(201);
        assertThat(register(1, second).statusCode()).isEqualTo(409);
        assertThat(register(workshop, second).statusCode()).isEqualTo(201);
        assertThat(db.sql("SELECT COUNT(*) FROM users WHERE email = 'alex@example.org'")
                .query(Integer.class).single()).isEqualTo(1);
        var response = http.send(request("1/registrations").build(), HttpResponse.BodyHandlers.ofString());
        assertThat(json.readTree(response.body())).isEqualTo(json.readTree("""
                [{"fullName":"Alex Rivera","company":"Studio"}]
                """));
    }

    @Test
    void rejectsInvalidRegistrationAndUnknownEvents() throws Exception {
        assertThat(register(1, """
                {"fullName":"   ","email":"valid@example.com"}
                """).statusCode()).isEqualTo(400);
        assertThat(register(1, """
                {"fullName":"Lee","email":"bad-email"}
                """).statusCode()).isEqualTo(400);
        assertThat(register(999, """
                {"fullName":"Lee","email":"lee@example.com"}
                """).statusCode()).isEqualTo(404);
    }
}
