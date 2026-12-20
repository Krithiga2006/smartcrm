package crm;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class ScoringTest {
  final LocalDate now = LocalDate.of(2026, 5, 1);
  Item rules = Item.of("scoring-rules", "Config", 1, null);
  Item x = Item.of("leads", "Ada Kent", 1, null);

  ScoringTest() {
    rules.data.putAll(Scoring.defaults);
    x.email = "ada@gmail.com";
    x.created = now;
  }

  Scoring.Result run() {
    return Scoring.evaluate(x, rules, now);
  }

  @Test
  void boundaries() {
    x.data.put("engagement", "High");
    x.data.put("source", "Referral");
    assertEquals(40, run().score());
    assertEquals("WARM", run().temperature());
    rules.data.put("High", "24");
    assertEquals("COLD", run().temperature());
    x.data.put("title", "Co-Founder");
    x.email = "ada@company.test";
    assertEquals(69, run().score());
    assertEquals("WARM", run().temperature());
    rules.data.put("High", "25");
    assertEquals("HOT", run().temperature());
    assertEquals(70, run().score());
    x.data.put("activity", now.minusDays(7).toString());
    x.data.put("phone", "123");
    x.company = 1L;
    assertEquals(100, run().score());
    assertEquals(7, run().contributions().size());
    rules.data.put("High", "60");
    assertEquals(100, run().score());
  }

  @Test
  void inactivity() {
    x.created = now.minusDays(31);
    assertEquals(0, run().score());
    assertEquals(-15, run().contributions().get("Inactive"));
    x.data.put("activity", now.minusDays(30).toString());
    assertTrue(run().contributions().isEmpty());
    x.data.put("activity", now.minusDays(8).toString());
    assertEquals(0, run().score());
  }

  @Test
  void config() {
    rules.data.put("Hot threshold", "30");
    assertThrows(App.Bad.class, this::run);
  }
}
