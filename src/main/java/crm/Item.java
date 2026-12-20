package crm;

import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.jpa.repository.JpaRepository;

@Entity
@Table(name = "items")
public class Item {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  @Version public long version;
  public String kind, name, status, email, temperature;
  public Long parent, company, campaign;
  public Integer score, owner;
  public LocalDate created = LocalDate.now(), due;
  public Instant updated = Instant.now();

  @JdbcTypeCode(SqlTypes.JSON)
  public Map<String, String> data = new LinkedHashMap<>();

  String get(String k) {
    return data.getOrDefault(k, "");
  }

  static Item of(String kind, String name, int owner, Long parent) {
    var x = new Item();
    x.kind = kind;
    x.name = name;
    x.owner = owner;
    x.parent = parent;
    return x;
  }
}

interface Items extends JpaRepository<Item, Long> {
  List<Item> findByKind(String kind);

  List<Item> findByKindAndOwner(String kind, int owner);

  List<Item> findByParent(Long id);
}
