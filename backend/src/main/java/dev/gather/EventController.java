package dev.gather;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/events/{eventId}")
@CrossOrigin(origins = "${app.ui-origin}")
public class EventController {
    private final JdbcClient db;

    public EventController(JdbcClient db) {
        this.db = db;
    }

    record Event(long id, String name, OffsetDateTime startsAt, String timeZone, String venue) {}
    record Attendee(String fullName, String company) {}

    // Keep rejected field values out of the default validation warning log.
    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    void invalidRegistration() {}

    record Registration(
            @NotBlank @Size(max = 100) String fullName,
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 100) String company) {
        Registration {
            fullName = fullName == null ? null : fullName.strip();
            email = email == null ? null : email.strip().toLowerCase(Locale.ROOT);
            company = company == null || company.isBlank() ? null : company.strip();
        }
    }

    @GetMapping
    public Event event(@PathVariable long eventId) {
        return db.sql("SELECT id, name, starts_at, time_zone, venue FROM events WHERE id = ?")
                .param(eventId)
                .query(Event.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/registrations")
    public List<Attendee> attendees(@PathVariable long eventId) {
        event(eventId);
        return db.sql("""
                SELECT full_name, company FROM registrations
                WHERE event_id = ? ORDER BY registered_at DESC, user_id DESC
                """)
                .param(eventId)
                .query(Attendee.class)
                .list();
    }

    @PostMapping("/registrations")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Attendee register(@PathVariable long eventId, @Valid @RequestBody Registration input) {
        event(eventId);
        // Let the unique constraints arbitrate simultaneous requests.
        db.sql("INSERT INTO users (email) VALUES (?) ON CONFLICT DO NOTHING")
                .param(input.email())
                .update();

        int inserted = db.sql("""
                INSERT INTO registrations (event_id, user_id, full_name, company)
                SELECT ?, id, ?, ? FROM users WHERE email = ?
                ON CONFLICT DO NOTHING
                """)
                .param(eventId)
                .param(input.fullName())
                .param(input.company())
                .param(input.email())
                .update();
        if (inserted == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return new Attendee(input.fullName(), input.company());
    }
}
